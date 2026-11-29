import { NextResponse } from "next/server";
import { adminClient } from "@/app/_lib/supabase";
import { fmtDue, relDue, TZ_LABEL } from "@/app/_lib/due";
import { firstName } from "@/app/_lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const HOUR = 3600 * 1000;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Deadline reminders by email (REMINDERS-2026-11.sql must have been run).
 *
 * Called on a schedule by Vercel Cron (vercel.json), which sends
 * "Authorization: Bearer CRON_SECRET". For every class with reminders
 * switched on, each student who has not recorded an activity is emailed
 * once when its deadline is within 48 hours and once when it is within
 * 24 hours. Every reminder is written to reminders_sent BEFORE the email
 * goes out, so running this twice never emails anyone twice.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }
  const key = process.env.RESEND_API_KEY;
  const from = process.env.REMINDER_FROM;
  if (!key || !from) return NextResponse.json({ ok: true, sent: 0, note: "Email is not set up." });

  const db = adminClient();
  const now = Date.now();
  const site = (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/$/, "");

  const { data: settings, error: e0 } = await db.from("reminder_settings").select("section_id").eq("enabled", true);
  if (e0) return NextResponse.json({ ok: true, sent: 0, note: "Run REMINDERS-2026-11.sql first." });
  const sectionIds = ((settings ?? []) as any[]).map((s) => s.section_id);
  if (!sectionIds.length) return NextResponse.json({ ok: true, sent: 0 });

  const { data: dueRows } = await db
    .from("deadlines")
    .select("section_id, lesson_id, due_at, note, lesson:lessons(title, course_id)")
    .in("section_id", sectionIds)
    .gt("due_at", new Date(now).toISOString())
    .lte("due_at", new Date(now + 48 * HOUR).toISOString());

  let sent = 0;
  let failed = 0;

  for (const d of (dueRows ?? []) as any[]) {
    const kind = new Date(d.due_at).getTime() - now <= 24 * HOUR ? "24h" : "48h";

    const [{ data: enrolled }, { data: done }] = await Promise.all([
      db
        .from("enrolments")
        .select("student:profiles!enrolments_student_id_fkey(id, full_name, email, active)")
        .eq("section_id", d.section_id)
        .eq("status", "active"),
      db.from("submissions").select("student_id").eq("section_id", d.section_id).eq("lesson_id", d.lesson_id),
    ]);
    const submitted = new Set(((done ?? []) as any[]).map((s) => s.student_id));
    const waiting = ((enrolled ?? []) as any[])
      .map((e) => e.student)
      .filter((s) => s && s.active !== false && s.email && !submitted.has(s.id));

    for (const st of waiting) {
      // claim the reminder first; a duplicate key means it has already gone out
      const { error: claim } = await db
        .from("reminders_sent")
        .insert({ section_id: d.section_id, lesson_id: d.lesson_id, student_id: st.id, kind });
      if (claim) continue;

      const title = d.lesson?.title ?? "Your speaking activity";
      const link = d.lesson?.course_id ? `${site}/learn/${d.lesson.course_id}/${d.lesson_id}` : site;
      const when = `${fmtDue(d.due_at)} (${TZ_LABEL})`;
      const subject = `${kind === "24h" ? "Final reminder" : "Reminder"}: ${title} is due ${relDue(d.due_at, now)}`;
      const text =
        `Hello ${firstName(st.full_name)},\n\n` +
        `You have not recorded "${title}" yet. It is due ${when}.\n` +
        (d.note ? `\nNote from your teacher: ${d.note}\n` : "") +
        `\nRecord it here: ${link}\n\nFoundations of Academic Presentations`;
      const html =
        `<p>Hello ${esc(firstName(st.full_name))},</p>` +
        `<p>You have not recorded <b>${esc(title)}</b> yet. It is due <b>${esc(when)}</b>.</p>` +
        (d.note ? `<p>Note from your teacher: ${esc(d.note)}</p>` : "") +
        `<p><a href="${esc(link)}">Record it now</a></p><p>Foundations of Academic Presentations</p>`;

      let ok = false;
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from, to: [st.email], subject, text, html }),
          cache: "no-store",
        });
        ok = res.ok;
        if (!ok) console.error("reminder email refused", res.status, await res.text());
      } catch (e) {
        console.error("reminder email failed", e);
      }

      if (ok) sent++;
      else {
        failed++;
        // release the claim so the next run tries again
        await db
          .from("reminders_sent")
          .delete()
          .match({ section_id: d.section_id, lesson_id: d.lesson_id, student_id: st.id, kind });
      }
    }
  }

  return NextResponse.json({ ok: true, sent, failed });
}

import { NextResponse } from "next/server";
import { adminClient } from "@/app/_lib/supabase";
import { issueResetToken, lastResetAt, EMAIL_HOURS } from "@/app/_lib/reset-link";

/**
 * "Forgot your password?" — emails a one-time reset link.
 *
 * The answer is the same whether or not the email has an account, so the form
 * cannot be used to find out who is registered. A new link is not sent more
 * than once every two minutes for the same account. Email goes through Resend,
 * as the deadline reminders do (RESEND_API_KEY and REMINDER_FROM); without
 * them the page tells the student to ask their teacher for a reset link.
 */

const COOLDOWN_MS = 2 * 60 * 1000;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "That does not look like an email address." }, { status: 400 });
  }

  const key = process.env.RESEND_API_KEY;
  const from = process.env.REMINDER_FROM;
  if (!key || !from) return NextResponse.json({ ok: true, emailOff: true });

  let admin;
  try {
    admin = adminClient();
  } catch {
    return NextResponse.json({ ok: true, emailOff: true });
  }

  const sent = NextResponse.json({ ok: true });

  const { data: profile } = await admin
    .from("profiles")
    .select("id, full_name, active")
    .eq("email", email)
    .maybeSingle();
  if (!profile || profile.active === false) return sent;

  const { data: u } = await admin.auth.admin.getUserById(profile.id);
  if (!u?.user) return sent;
  if (Date.now() - lastResetAt(u.user.app_metadata) < COOLDOWN_MS) return sent;

  let token: string;
  try {
    token = await issueResetToken(profile.id, EMAIL_HOURS);
  } catch (e) {
    console.error("forgot: issue token", e);
    return NextResponse.json({ error: "Something went wrong. Please try again in a moment." }, { status: 500 });
  }

  const link = `${new URL(request.url).origin}/reset/${token}`;
  const first = String(profile.full_name ?? "").split(/\s+/)[0] || "there";
  const subject = "Reset your password · Academic Presentations";
  const text =
    `Hello ${first},\n\n` +
    `Someone asked to reset the password for your account. To choose a new password, open this link:\n\n` +
    `${link}\n\n` +
    `The link works once and expires in ${EMAIL_HOURS} hours. If you did not ask for this, ignore this email; ` +
    `your password has not changed.\n`;
  const html =
    `<p>Hello ${first.replace(/[<>&]/g, "")},</p>` +
    `<p>Someone asked to reset the password for your account. To choose a new password, open this link:</p>` +
    `<p><a href="${link}">Choose a new password</a></p>` +
    `<p>The link works once and expires in ${EMAIL_HOURS} hours. If you did not ask for this, ignore this email; your password has not changed.</p>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [email], subject, text, html }),
      cache: "no-store",
    });
    if (!res.ok) console.error("forgot: email refused", res.status, await res.text());
  } catch (e) {
    console.error("forgot: email failed", e);
  }

  return sent;
}

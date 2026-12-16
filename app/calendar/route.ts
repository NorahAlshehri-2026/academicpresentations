import { NextResponse } from "next/server";
import { currentProfile, serverClient } from "@/app/_lib/supabase";
import { buildIcs, fmtDue, loadDeadlines, type CalEvent } from "@/app/_lib/due";
import { loadIeltsTasks, taskHref } from "@/app/_lib/ielts-tasks";
import { MODE_LABEL } from "@/app/_lib/ielts";

export const dynamic = "force-dynamic";

/**
 * Deadlines as a calendar file (.ics) that opens in Apple Calendar, Google
 * Calendar, Outlook or any other calendar app.
 *
 *   /calendar?section=<id>               every deadline of one class
 *   /calendar?section=<id>&lesson=<id>   one deadline
 *   /calendar?task=<id>                  one IELTS mock task
 *   /calendar                            all deadlines of the classes I am in
 *
 * IELTS Speaking mock tasks (IELTS-TASKS-2026-12.sql) are included with the
 * activity deadlines of the same classes.
 *
 * What a person can download is decided by the database policies: a class's
 * teacher, administrators and the class's own students.
 */
export async function GET(request: Request) {
  const profile = await currentProfile();
  if (!profile) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const url = new URL(request.url);
  const sectionParam = url.searchParams.get("section");
  const lessonParam = url.searchParams.get("lesson");
  const taskParam = url.searchParams.get("task");
  const supabase = serverClient();

  let sectionIds: string[];
  if (taskParam) {
    const { data: t } = await supabase.from("ielts_tasks").select("section_id").eq("id", taskParam).maybeSingle();
    sectionIds = t ? [(t as any).section_id] : [];
  } else if (sectionParam) {
    sectionIds = [sectionParam];
  } else {
    const { data: enr } = await supabase
      .from("enrolments")
      .select("section_id")
      .eq("student_id", profile.id)
      .eq("status", "active");
    sectionIds = ((enr ?? []) as any[]).map((e) => e.section_id);
  }

  const [{ rows, missing }, tasks] = await Promise.all([
    loadDeadlines(supabase, sectionIds),
    loadIeltsTasks(supabase, sectionIds),
  ]);
  if (missing && tasks.missing) return NextResponse.json({ error: "Deadlines are not switched on yet." }, { status: 503 });
  // one IELTS task, one activity, or everything
  const wanted = taskParam ? [] : rows.filter((r) => !lessonParam || r.lesson_id === lessonParam);
  const wantedTasks = lessonParam ? [] : tasks.rows.filter((t) => !taskParam || t.id === taskParam);

  const [{ data: sections }, { data: lessons }] = await Promise.all([
    sectionIds.length
      ? supabase.from("sections").select("id, number, course_id, courses(title)").in("id", sectionIds)
      : Promise.resolve({ data: [] as any[] }),
    wanted.length
      ? supabase.from("lessons").select("id, title, unit, course_id").in("id", Array.from(new Set(wanted.map((r) => r.lesson_id))))
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const origin = url.origin;
  const events: CalEvent[] = wanted
    .map((r) => {
      const sec = ((sections ?? []) as any[]).find((s) => s.id === r.section_id);
      const les = ((lessons ?? []) as any[]).find((l) => l.id === r.lesson_id);
      if (!les) return null;
      const course = sec?.courses?.title ?? "Academic Presentations";
      const link = `${origin}/learn/${les.course_id}/${les.id}`;
      return {
        uid: `${r.section_id}-${r.lesson_id}@academicpresentations`,
        due: new Date(r.due_at),
        title: `Due: ${les.title}`,
        description:
          `${course}${sec ? ` · Section ${sec.number}` : ""}\n` +
          `Unit ${les.unit} speaking activity: ${les.title}\n` +
          `Deadline: ${fmtDue(r.due_at)} (Riyadh time)\n` +
          (r.note ? `Note from your teacher: ${r.note}\n` : "") +
          `Open the activity: ${link}`,
        url: link,
      } as CalEvent;
    })
    .filter(Boolean) as CalEvent[];

  for (const t of wantedTasks) {
    const sec = ((sections ?? []) as any[]).find((s) => s.id === t.section_id);
    const link = `${origin}${taskHref(t)}`;
    events.push({
      uid: `ielts-task-${t.id}@academicpresentations`,
      due: new Date(t.due_at),
      title: `Due: ${t.title}`,
      description:
        `${sec?.courses?.title ?? "IELTS Speaking Practice"}${sec ? ` · Section ${sec.number}` : ""}\n` +
        `IELTS Speaking task: ${MODE_LABEL[t.mode]}\n` +
        `Deadline: ${fmtDue(t.due_at)} (Riyadh time)\n` +
        (t.note ? `Note from your teacher: ${t.note}\n` : "") +
        `Start the task: ${link}`,
      url: link,
    });
  }

  events.sort((a, b) => a.due.getTime() - b.due.getTime());

  const one = ((sections ?? []) as any[]).length === 1 ? (sections as any[])[0] : null;
  const calName = one
    ? `${one.courses?.title ?? "Academic Presentations"} · Section ${one.number} deadlines`
    : "Academic Presentations deadlines";
  const filename = ((lessonParam || taskParam) && events[0] ? events[0].title.replace(/^Due: /, "Deadline - ") : calName)
    .replace(/[^\w\- ]+/g, "")
    .trim()
    .replace(/\s+/g, " ");

  return new NextResponse(buildIcs(events, calName), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}

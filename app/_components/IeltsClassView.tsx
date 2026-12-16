import Link from "next/link";
import { serverClient } from "@/app/_lib/supabase";
import { MODE_LABEL, attemptBands, fmtBand, overallBand, type Mode } from "@/app/_lib/ielts";
import { fmtDate, mmss } from "@/app/_lib/format";
import ClassLink from "./ClassLink";
import AddStudent from "./AddStudent";
import RemoveStudent from "./RemoveStudent";
import DeleteSection from "./DeleteSection";
import IeltsTasksPanel, { type TaskRow } from "./IeltsTasksPanel";
import { loadIeltsTasks, taskStatus } from "@/app/_lib/ielts-tasks";

/**
 * The class page for an IELTS Speaking class. Practice here is not marked
 * into the presentations gradebook: the teacher sees who is practising, the
 * coach's band estimates, and which attempts still need a pronunciation band.
 */
export default async function IeltsClassView({
  sec,
  own,
  isAdmin,
  viewerName,
}: {
  sec: any;
  own: boolean;
  isAdmin: boolean;
  viewerName: string;
}) {
  const supabase = serverClient();
  const [{ data: enrolled }, { data: atts, error }] = await Promise.all([
    supabase
      .from("enrolments")
      .select("student_id, joined_at, status, student:profiles!enrolments_student_id_fkey(id, full_name, email)")
      .eq("section_id", sec.id)
      .eq("status", "active"),
    supabase
      .from("ielts_attempts")
      .select("id, student_id, mode, topic, duration_seconds, feedback, teacher_pron, created_at")
      .eq("section_id", sec.id)
      .order("created_at", { ascending: false }),
  ]);

  const missing = !!error && /ielts_attempts|relation|schema cache/i.test(error.message);
  const attempts = (atts ?? []) as any[];
  const students = ((enrolled ?? []) as any[])
    .filter((e) => e.student)
    .map((e) => ({ ...e.student, joined_at: e.joined_at }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));

  const rows = students.map((st) => {
    const mine = attempts.filter((a) => a.student_id === st.id);
    const coached = mine.filter((a) => a.feedback);
    const latest = coached[0] ?? null;
    const lb = latest ? attemptBands(latest) : null;
    // average of each student's last three coached attempts, so one bad day does not decide it
    const recent = coached.slice(0, 3).map((a) => attemptBands(a).overall);
    return {
      st,
      count: mine.length,
      mocks: mine.filter((a) => a.mode === "mock").length,
      minutes: Math.round(mine.reduce((s, a) => s + (a.duration_seconds ?? 0), 0) / 60),
      latest: lb,
      trend: overallBand(recent),
      needsPron: mine.filter((a) => a.feedback && !a.teacher_pron).length,
      last: mine[0]?.created_at ?? null,
    };
  });
  // assigned mock tasks with deadlines (IELTS-TASKS-2026-12.sql)
  const { rows: tasks, missing: tasksMissing } = await loadIeltsTasks(supabase, [sec.id]);
  const { data: taskAtts } = tasks.length
    ? await supabase
        .from("ielts_attempts")
        .select("id, student_id, task_id, feedback, teacher_pron, teacher_comment, created_at")
        .in("task_id", tasks.map((t) => t.id))
        .order("created_at", { ascending: true })
    : { data: [] as any[] };
  const taskRows: Record<string, TaskRow[]> = {};
  for (const t of tasks) {
    taskRows[t.id] = students.map((st) => {
      const mine = ((taskAtts ?? []) as any[]).filter((a) => a.task_id === t.id && a.student_id === st.id);
      const first = mine[0] ?? null;
      const latest = mine[mine.length - 1] ?? null;
      return {
        studentId: st.id,
        name: st.full_name,
        status: taskStatus(t.due_at, first?.created_at ?? null),
        attemptId: latest?.id ?? null,
        attempts: mine.length,
        reviewed: !!latest && (latest.teacher_pron != null || !!latest.teacher_comment),
        band: latest?.feedback ? fmtBand(attemptBands(latest).overall) : null,
      };
    });
  }

  const needsPron = rows.reduce((s, r) => s + r.needsPron, 0);
  const week = Date.now() - 7 * 24 * 3600 * 1000;
  const activeThisWeek = new Set(attempts.filter((a) => new Date(a.created_at).getTime() >= week).map((a) => a.student_id)).size;

  return (
    <>
      <div className="card">
        <Link className="btn ghost sm" href={own ? "/teach" : isAdmin ? `/teach?teacher=${sec.teacher_id}` : "/admin"}>
          ← {own ? "My classes" : isAdmin ? `${sec.teacher?.full_name ?? "Teacher"}'s classes` : "Academy"}
        </Link>
        <div className="spread" style={{ marginTop: 12 }}>
          <h3 style={{ fontSize: 18 }}>{sec.courses?.title} · Section {sec.number}</h3>
          <span className="pill">{students.length} student{students.length === 1 ? "" : "s"}</span>
        </div>
        <div className="meta">{sec.term} · Teacher: {sec.teacher?.full_name ?? "—"}</div>
        <div className="row" style={{ marginTop: 10, gap: 8 }}>
          <Link className="btn sm act k-preview" href="/ielts">Student preview</Link>
          <Link className="btn sm act k-gradebook" href={`/ielts/attempts?section=${sec.id}`}>All practice in this class</Link>
        </div>
        {needsPron > 0 && (
          <div className="note" style={{ marginTop: 10 }}>
            <b>{needsPron}</b> coached practice{needsPron === 1 ? " is" : "s are"} waiting for your pronunciation band.
            Open one to listen and add it.
          </div>
        )}
        {(own || isAdmin) && (
          <ClassLink
            sectionId={sec.id}
            code={sec.invite_code}
            open={sec.invites_open}
            courseTitle={sec.courses?.title ?? "IELTS Speaking Practice"}
            sectionNumber={sec.number}
            term={sec.term}
            teacherName={sec.teacher?.full_name ?? viewerName}
          />
        )}
        {(own || isAdmin) && (
          <AddStudent
            sectionId={sec.id}
            courseTitle={sec.courses?.title ?? "IELTS Speaking Practice"}
            sectionNumber={String(sec.number)}
            term={sec.term}
            teacherName={sec.teacher?.full_name ?? viewerName}
          />
        )}
      </div>

      {missing && (
        <div className="err" style={{ marginBottom: 12 }}>
          The IELTS Speaking Studio is not switched on in the database yet. Run IELTS-SPEAKING-2026-12.sql in Supabase.
        </div>
      )}

      <IeltsTasksPanel
        sectionId={sec.id}
        tasks={tasks}
        rows={taskRows}
        canEdit={own || isAdmin}
        missing={tasksMissing}
      />
      {tasks.length > 0 && (
        <p className="tiny" style={{ margin: "-4px 0 12px", textAlign: "right" }}>
          <a className="btn sm act k-calendar" href={`/calendar?section=${sec.id}`} title="Opens in Apple Calendar, Google Calendar, Outlook or any calendar app">
            ⬇ Add all task deadlines to calendar (.ics)
          </a>
        </p>
      )}

      <div className="card">
        <div className="spread">
          <h3>IELTS practice tracker</h3>
          <span className="pill">{activeThisWeek} active this week</span>
        </div>
        <p className="tiny muted" style={{ marginTop: 2 }}>
          Bands are the AI coach&rsquo;s estimates from each script (fluency, vocabulary, grammar) plus your pronunciation
          band where you have given one. <b>Trend</b> averages a student&rsquo;s last three coached practices.
        </p>
        {students.length ? (
          <div className="tablewrap" style={{ marginTop: 10 }}>
            <table style={{ minWidth: 820 }}>
              <thead>
                <tr>
                  <th>Student</th><th>Practices</th><th>Mocks</th><th>Minutes</th>
                  <th title="Latest coached practice">Latest</th><th title="Fluency · Vocabulary · Grammar · Pronunciation">FC · LR · GRA · P</th>
                  <th title="Average of the last three coached practices">Trend</th><th>Needs P</th><th>Last</th><th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.st.id}>
                    <td><Link href={`/ielts/attempts?section=${sec.id}&student=${r.st.id}`}>{r.st.full_name}</Link></td>
                    <td>{r.count || "—"}</td>
                    <td>{r.mocks || "—"}</td>
                    <td>{r.minutes || "—"}</td>
                    <td><b>{fmtBand(r.latest?.overall)}</b></td>
                    <td className="tiny">
                      {r.latest ? `${fmtBand(r.latest.fc)} · ${fmtBand(r.latest.lr)} · ${fmtBand(r.latest.gra)} · ${r.latest.pr ?? "—"}` : "—"}
                    </td>
                    <td>{fmtBand(r.trend)}</td>
                    <td>{r.needsPron || "—"}</td>
                    <td>{fmtDate(r.last)}</td>
                    <td><RemoveStudent sectionId={sec.id} studentId={r.st.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="small muted" style={{ marginTop: 10 }}>Nobody has joined yet. Share the class link or add students by email above.</p>
        )}
      </div>

      {attempts.length > 0 && (
        <div className="card">
          <div className="spread">
            <h3>Latest practice</h3>
            <Link className="small" href={`/ielts/attempts?section=${sec.id}`}>See all →</Link>
          </div>
          <div style={{ marginTop: 6 }}>
            {attempts.slice(0, 10).map((a) => {
              const b = attemptBands(a);
              const name = students.find((s) => s.id === a.student_id)?.full_name ?? "Former student";
              return (
                <Link key={a.id} href={`/ielts/attempts/${a.id}`} className="lrow ielts-row">
                  <span className={`tick ${a.feedback ? (a.teacher_pron ? "done" : "half") : ""}`}>{a.teacher_pron ? "✓" : a.feedback ? "P" : ""}</span>
                  <span className="t">{name} <span className="tiny muted">· {MODE_LABEL[a.mode as Mode]} · {a.topic}</span></span>
                  <span className="pill">{a.feedback ? `Band ${fmtBand(b.overall)}` : "Not coached"}</span>
                  <span className="tiny muted" style={{ whiteSpace: "nowrap" }}>{mmss(a.duration_seconds)} · {fmtDate(a.created_at)}</span>
                </Link>
              );
            })}
          </div>
          <p className="tiny muted" style={{ marginTop: 8 }}>
            ✓ pronunciation band given · P coached, waiting for your pronunciation band · empty: the student has not asked the coach yet.
          </p>
        </div>
      )}

      {(own || isAdmin) && (
        <DeleteSection
          sectionId={sec.id}
          sectionNumber={String(sec.number)}
          students={students.length}
          attempts={attempts.length}
          marks={0}
          canDelete={true}
          after={own ? "/teach" : "/admin"}
        />
      )}
    </>
  );
}

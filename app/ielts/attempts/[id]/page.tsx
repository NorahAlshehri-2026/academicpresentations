import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProfile, serverClient } from "@/app/_lib/supabase";
import { MODE_LABEL, paceOf, wordCount, type CoachFeedback, type Item, type Mode } from "@/app/_lib/ielts";
import { fmtDate, mmss } from "@/app/_lib/format";
import MediaPlayer from "@/app/_components/MediaPlayer";
import IeltsCoach from "@/app/_components/IeltsCoach";
import IeltsFeedbackView, { BandRow } from "@/app/_components/IeltsFeedbackView";
import IeltsTeacherReview from "@/app/_components/IeltsTeacherReview";
import IeltsDelete from "@/app/_components/IeltsDelete";
import { fmtDue } from "@/app/_lib/due";

export const metadata = { title: "IELTS Speaking feedback" };

export default async function IeltsAttempt({ params, searchParams }: { params: { id: string }; searchParams: { audio?: string } }) {
  const profile = await currentProfile();
  if (!profile) redirect(`/login?next=/ielts/attempts/${params.id}`);
  const supabase = serverClient();

  const { data } = await supabase
    .from("ielts_attempts")
    .select(
      "id, student_id, section_id, mode, topic, items, notes, duration_seconds, file_path, feedback, feedback_way, feedback_at, " +
        "teacher_pron, teacher_comment, teacher_at, created_at, " +
        "owner:profiles!ielts_attempts_student_id_fkey(full_name), section:sections(number, term)"
    )
    .eq("id", params.id)
    .maybeSingle();

  if (!data) {
    return (
      <div className="card">
        <h3>Practice not available</h3>
        <p className="small muted">It may have been deleted, or it belongs to someone else.</p>
        <Link className="btn ghost sm" href="/ielts/attempts" style={{ marginTop: 10 }}>Back</Link>
      </div>
    );
  }

  const a = data as any;
  const own = a.student_id === profile.id;
  const staff = profile.role !== "student";
  const items = (Array.isArray(a.items) ? a.items : []) as Item[];
  const fb = (a.feedback ?? null) as CoachFeedback | null;
  const pace = paceOf(items);
  const auto = process.env.AI_FEEDBACK_AUTO === "on" && !!process.env.ANTHROPIC_API_KEY;

  // the teacher's task this practice was for, if any (IELTS-TASKS-2026-12.sql)
  const { data: link } = await supabase.from("ielts_attempts").select("task:ielts_tasks(title, due_at)").eq("id", a.id).maybeSingle();
  const task = (link as any)?.task ?? null;
  const late = task ? new Date(a.created_at).getTime() > new Date(task.due_at).getTime() : false;

  const { data: url } = a.file_path
    ? await supabase.storage.from("recordings").createSignedUrl(a.file_path, 3600)
    : { data: null };

  return (
    <>
      <div className="row" style={{ marginBottom: 12, justifyContent: "space-between" }}>
        <Link className="btn ghost sm" href={staff && !own ? `/ielts/attempts?section=${a.section_id}` : "/ielts/attempts"}>
          ← {staff && !own ? "Class practice" : "My practice"}
        </Link>
        {own && <Link className="btn sm" href={`/ielts/practice?mode=${a.mode}`}>Practise again</Link>}
      </div>

      <div className="card">
        <div className="spread">
          <h3 style={{ fontSize: 19 }}>{MODE_LABEL[a.mode as Mode]}</h3>
          <span className="pill">{fmtDate(a.created_at)}</span>
        </div>
        <div className="meta small muted" style={{ marginTop: 4 }}>
          {!own && <><b>{a.owner?.full_name ?? "Student"}</b> · Section {a.section?.number} · </>}
          {a.topic}
        </div>
        {task && (
          <div className="row" style={{ gap: 6, marginTop: 6 }}>
            <span className="pill">Task: {task.title}</span>
            <span className={`due-pill ${late ? "overdue" : "past"}`}>{late ? "Late" : "On time"} · due {fmtDue(task.due_at)}</span>
          </div>
        )}
        <div className="ielts-stats">
          <div><b>{mmss(pace.secs)}</b><span>speaking time</span></div>
          <div><b>{pace.words}</b><span>words</span></div>
          <div><b>{pace.wpm ?? "—"}</b><span>words per minute</span></div>
          <div><b>{items.length}</b><span>answers</span></div>
        </div>
        {url?.signedUrl ? (
          <div style={{ marginTop: 12 }}><MediaPlayer src={url.signedUrl} /></div>
        ) : (
          <p className="tiny muted" style={{ marginTop: 10 }}>
            {searchParams.audio === "lost" || !a.file_path
              ? "The recording itself was not uploaded, so only the script was saved."
              : "The recording could not be loaded."}
          </p>
        )}
        {fb && <BandRow attempt={a} />}
      </div>

      {!fb && (
        <div style={{ marginBottom: 12 }}><IeltsCoach attemptId={a.id} auto={auto} canAsk={own} /></div>
      )}

      {a.teacher_comment && (
        <div className="card ielts-teacher-note">
          <h3>From your teacher</h3>
          <p style={{ margin: "6px 0 0" }}>{a.teacher_comment}</p>
          {a.teacher_pron && <p className="tiny muted" style={{ marginTop: 6 }}>Pronunciation band: <b>{a.teacher_pron}</b></p>}
        </div>
      )}

      {fb && <IeltsFeedbackView fb={fb} />}

      <div className="card">
        <h3>The script</h3>
        <p className="tiny muted" style={{ marginTop: 2 }}>What the coach read: each question and the answer as it was written from the recording.</p>
        {a.notes && <div className="ielts-notes" style={{ marginTop: 8 }}><b>Part 2 notes:</b> {a.notes}</div>}
        <div className="script">
          {items.map((it, k) => (
            <div className="script-row" key={k}>
              <div className="spread">
                <span className={`pill ielts-p${it.part}`}>Part {it.part}{it.kind === "talk" ? " · long turn" : ""}</span>
                <span className="tiny muted">{mmss(it.seconds)} · {wordCount(it.answer)} words</span>
              </div>
              <p className="ielts-q">{it.prompt}</p>
              {it.card && (
                <p className="tiny muted" style={{ margin: "0 0 6px" }}>You should say: {it.card.points.join("; ")}; {it.card.explain}</p>
              )}
              <p className="script-a">{it.answer.trim() || <span className="muted">(no answer)</span>}</p>
            </div>
          ))}
        </div>
      </div>

      {staff && <IeltsTeacherReview attemptId={a.id} pron={a.teacher_pron} comment={a.teacher_comment} />}

      {own && (
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <IeltsDelete attemptId={a.id} filePath={a.file_path} />
        </div>
      )}
    </>
  );
}

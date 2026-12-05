import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProfile, serverClient } from "@/app/_lib/supabase";
import ProfileCards, { type ProfileSubmission } from "@/app/_components/ProfileCards";
import { CRIT_CLASS, FOCUS, MAX_ATTEMPTS } from "@/app/_lib/activities";
import { courseGrade } from "@/app/_lib/scores";
import { StudentTracker, Legend } from "@/app/_components/ProgressTracker";
import { studentDue } from "@/app/_lib/due";
import { activityStars, earnedBadges, computeXp, type ActivityData, type StudentContext } from "@/app/_lib/gamification";
import Stars from "@/app/_components/Stars";
import BadgeShelf from "@/app/_components/BadgeShelf";
import LevelBar from "@/app/_components/LevelBar";

export default async function ProgressPage() {
  const profile = await currentProfile();
  if (!profile) redirect("/login?next=/progress");

  const supabase = serverClient();

  const { data: subsRaw } = await supabase
    .from("submissions")
    .select("id, lesson_id, attempt_no, duration_seconds, created_at, lesson:lessons!inner(kind, title, activity_key, target_seconds, course_id), feedback(scores, source)")
    .eq("student_id", profile.id)
    .eq("lesson.kind", "practice");

  const subs = (subsRaw ?? []) as any[];
  const ids = subs.map((s) => s.id);
  const { data: marks } = ids.length
    ? await supabase.from("current_grades").select("submission_id, total").in("submission_id", ids)
    : { data: [] as any[] };

  // the practice tasks of the courses this student is in
  const { data: tasks } = await supabase
    .from("lessons")
    .select("id, title, activity_key, course_id, unit, order_no")
    .eq("kind", "practice")
    .order("unit")
    .order("order_no");

  const rows: ProfileSubmission[] = subs.map((s) => ({
    id: s.id,
    created_at: s.created_at,
    duration_seconds: s.duration_seconds,
    lesson_id: s.lesson_id,
    target_seconds: s.lesson?.target_seconds ?? null,
    feedback: s.feedback ?? [],
    mark: (marks ?? []).find((m: any) => m.submission_id === s.id)?.total ?? null,
  }));

  // the digital tracker: 10 points per activity, 100 in all
  const taskList = (tasks ?? []) as any[];
  const { due } = await studentDue(supabase, profile.id);
  const hasDue = Object.keys(due).length > 0;
  const grade = courseGrade(
    profile.id,
    taskList,
    subs.map((s) => ({ id: s.id, student_id: profile.id, lesson_id: s.lesson_id, attempt_no: s.attempt_no, created_at: s.created_at })),
    (marks ?? []) as any[],
    due
  );
  // ── gamification ──────────────────────────────────────────────────────────
  // Did this student give peer feedback to anyone?
  const { count: peerGiven } = await supabase
    .from("feedback")
    .select("id", { count: "exact", head: true })
    .eq("author_id", profile.id)
    .eq("source", "peer");

  const activityData: ActivityData[] = taskList.map((t: any) => {
    const mine = subs
      .filter((s) => s.lesson_id === t.id)
      .sort((a, b) => b.attempt_no - a.attempt_no);
    const latest = mine[0] ?? null;
    const first = mine.length > 1 ? mine[mine.length - 1] : null;
    const latestMark = latest ? (marks ?? []).find((m: any) => m.submission_id === latest.id)?.total ?? null : null;
    const firstMark = first ? (marks ?? []).find((m: any) => m.submission_id === first.id)?.total ?? null : null;
    const fb = latest?.feedback ?? [];
    return {
      taskId: t.id,
      unit: t.unit,
      mark: latestMark !== null ? Number(latestMark) : null,
      submittedAt: latest?.created_at ?? null,
      dueAt: due[t.id] ?? null,
      feedbackSources: fb.map((f: any) => f.source).filter(Boolean),
      attemptCount: mine.length,
      firstAttemptMark: firstMark !== null ? Number(firstMark) : null,
    };
  });

  const ctx: StudentContext = {
    activities: activityData,
    gavePeerFeedback: (peerGiven ?? 0) > 0,
    bestGameScore: null, // Symbol Sprint scores are not stored in DB
  };

  const badges = earnedBadges(ctx);
  const totalStars = activityData.reduce((sum, a) => {
    const s = activityStars(a.mark, a.submittedAt, a.dueAt, a.feedbackSources);
    return sum + (s ?? 0);
  }, 0);
  const xp = computeXp(grade.total, totalStars, badges.length);

  const tracker = taskList.length > 0 && (
    <div className="card">
      <div className="spread">
        <h3>Your points</h3>
        <div className="row" style={{ gap: 8 }}>
          <span className="pill">10 activities × 10 points = 100</span>
          {hasDue && (
            <a className="btn sm act k-calendar" href="/calendar" title="Opens in Apple Calendar, Google Calendar, Outlook or any calendar app">
              ⬇ Add my deadlines to calendar
            </a>
          )}
        </div>
      </div>
      <p className="tiny muted" style={{ marginTop: 4 }}>
        Each activity is worth 10 points, worked out from your teacher&apos;s official mark out of 20 (16/20 = 8
        points). Tap an activity to open it.
      </p>
      <Legend />
      <div style={{ marginTop: 12 }}>
        <StudentTracker
          tasks={taskList}
          grade={grade}
          hrefFor={(a) => {
            const t = taskList.find((x) => x.id === a.taskId);
            return t ? `/learn/${t.course_id}/${t.id}` : null;
          }}
        />
      </div>
    </div>
  );

  // Stars per activity for the tracker
  const starsMap = Object.fromEntries(
    activityData.map((a) => [a.taskId, activityStars(a.mark, a.submittedAt, a.dueAt, a.feedbackSources)])
  );

  if (!rows.length) {
    return (
      <>
        <div className="card">
          <LevelBar xp={xp} />
        </div>
        {tracker}
        <div className="card">
          <h3>Your badges</h3>
          <BadgeShelf earned={badges} showAll />
        </div>
        <div className="card">
          <h3>Your presentation profile</h3>
          <p className="small muted">
            Nothing recorded yet. Finish one speaking task and this page fills with your scores by criterion, your
            timing, and how you move over the term.
          </p>
          <Link className="btn gold block" style={{ marginTop: 12 }} href="/activities">Choose an activity</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="card">
        <LevelBar xp={xp} />
        <div className="row" style={{ marginTop: 12, gap: 16 }}>
          <span className="pill">⭐ {totalStars} stars</span>
          <span className="pill">🏅 {badges.length} badge{badges.length === 1 ? "" : "s"}</span>
        </div>
      </div>
      {tracker}

      <div className="card">
        <h3>Stars earned</h3>
        <p className="tiny muted" style={{ marginTop: 4 }}>
          Stars are based on your mark, how early you submit, and the feedback you receive. Earn up to 3 stars per activity.
        </p>
        <div className="stars-grid" style={{ marginTop: 10 }}>
          {taskList.map((t: any) => {
            const s = starsMap[t.id];
            return (
              <div key={t.id} className="stars-row">
                <span className="small">{t.title}</span>
                <Stars count={s} />
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h3>Your badges</h3>
        <BadgeShelf earned={badges} showAll />
      </div>

      <ProfileCards title="Your presentation profile" subs={rows} taskCount={tasks?.length ?? 10} />
      <div className="card">
        <h3>Task coverage</h3>
        <div className="row" style={{ marginTop: 10, gap: 6 }}>
          {(tasks ?? []).map((t: any) => {
            const n = subs.filter((s) => s.lesson_id === t.id).length;
            const cls = n ? CRIT_CLASS[(FOCUS[t.activity_key] ?? ["intro"])[0]] : "c0";
            return (
              <Link key={t.id} href={`/learn/${t.course_id}/${t.id}`} className={`pill ${cls}`} style={{ textDecoration: "none" }}>
                {t.title}{n ? ` · ${Math.min(n, MAX_ATTEMPTS)}/${MAX_ATTEMPTS}` : ""}
              </Link>
            );
          })}
        </div>
        <p className="tiny muted" style={{ marginTop: 10 }}>
          Your teacher sees your recordings and scores in their gradebook. There is nothing to send.
        </p>
      </div>
    </>
  );
}

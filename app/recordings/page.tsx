import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProfile, serverClient } from "@/app/_lib/supabase";
import { MAX_ATTEMPTS, ACTIVITY_INFO } from "@/app/_lib/activities";
import { mmss, fmtDate } from "@/app/_lib/format";
import { activityStars, earnedBadges, computeXp, type ActivityData, type StudentContext } from "@/app/_lib/gamification";
import { courseGrade } from "@/app/_lib/scores";
import { studentDue } from "@/app/_lib/due";
import Stars from "@/app/_components/Stars";
import LevelBar from "@/app/_components/LevelBar";
import { recordingsGreeting } from "@/app/_lib/motivational";

export default async function MyRecordings() {
  const profile = await currentProfile();
  if (!profile) redirect("/login?next=/recordings");

  const supabase = serverClient();
  const { data } = await supabase
    .from("submissions")
    .select(
      "id, lesson_id, attempt_no, duration_seconds, created_at, " +
        "lesson:lessons!inner(id, course_id, title, kind, activity_key, target_seconds, unit, order_no), " +
        "feedback(source), submission_shares(shared_with)"
    )
    .eq("student_id", profile.id)
    .eq("lesson.kind", "practice");

  const subs = (data ?? []) as any[];
  const ids = subs.map((s) => s.id);
  const { data: marks } = ids.length
    ? await supabase.from("current_grades").select("submission_id, total").in("submission_id", ids)
    : { data: [] as any[] };
  const markOf = (id: string) => (marks ?? []).find((m: any) => m.submission_id === id)?.total ?? null;

  // ── gamification data ──────────────────────────────────────────────────────
  const { data: tasks } = await supabase
    .from("lessons")
    .select("id, title, activity_key, course_id, unit, order_no")
    .eq("kind", "practice")
    .order("unit")
    .order("order_no");

  const taskList = (tasks ?? []) as any[];
  const { due } = await studentDue(supabase, profile.id);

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
    bestGameScore: null,
  };

  const badges = earnedBadges(ctx);
  const totalStars = activityData.reduce((sum, a) => {
    const s = activityStars(a.mark, a.submittedAt, a.dueAt, a.feedbackSources);
    return sum + (s ?? 0);
  }, 0);

  const grade = courseGrade(
    profile.id,
    taskList,
    subs.map((s) => ({ id: s.id, student_id: profile.id, lesson_id: s.lesson_id, attempt_no: s.attempt_no, created_at: s.created_at })),
    (marks ?? []) as any[],
    due
  );
  const xp = computeXp(grade.total, totalStars, badges.length);

  // stars lookup by lesson id
  const starsOf = (lessonId: string) => {
    const a = activityData.find((d) => d.taskId === lessonId);
    if (!a) return null;
    return activityStars(a.mark, a.submittedAt, a.dueAt, a.feedbackSources);
  };

  // one card per activity, in course order
  const byLesson = new Map<string, any[]>();
  subs.forEach((s) => byLesson.set(s.lesson_id, [...(byLesson.get(s.lesson_id) ?? []), s]));
  const groups = Array.from(byLesson.values()).sort(
    (a, b) => a[0].lesson.unit - b[0].lesson.unit || a[0].lesson.order_no - b[0].lesson.order_no
  );

  const activitiesWithSubs = new Set(subs.map((s) => s.lesson_id)).size;
  const greeting = recordingsGreeting(subs.length, activitiesWithSubs);

  return (
    <>
      {/* Level & motivation */}
      <div className="card">
        <LevelBar xp={xp} />
        <div className="row" style={{ marginTop: 10, gap: 8 }}>
          <span className="pill">⭐ {totalStars} stars</span>
          <span className="pill">🏅 {badges.length} badge{badges.length === 1 ? "" : "s"}</span>
        </div>
      </div>

      <div className="card">
        <div className="spread">
          <h3>My recordings</h3>
          <span className="tiny muted">{subs.length} saved</span>
        </div>
        <p className="small" style={{ marginTop: 6, color: "var(--accent)" }}>
          {greeting}
        </p>
        <p className="tiny muted" style={{ marginTop: 4 }}>
          Two attempts per activity. Attempt 1 can be deleted; attempt 2 is final and stays. Open an attempt to share
          it with a classmate.
        </p>
      </div>

      {groups.length ? (
        groups.map((at) => {
          const l = at[0].lesson;
          const done = at.some((s: any) => s.attempt_no >= MAX_ATTEMPTS);
          const stars = starsOf(l.id);
          return (
            <div className="card" key={l.id}>
              <div className="spread">
                <h3>{l.title}</h3>
                <div className="row" style={{ gap: 6 }}>
                  {stars !== null && <Stars count={stars} />}
                  <span className={`pill ${done ? "c2" : "c5"}`}>
                    {done ? `${MAX_ATTEMPTS} of ${MAX_ATTEMPTS} · done` : `1 of ${MAX_ATTEMPTS} used`}
                  </span>
                </div>
              </div>
              <div className="meta">{ACTIVITY_INFO[l.activity_key]?.source ?? `Unit ${l.unit}`}</div>
              <div style={{ marginTop: 6 }}>
                {at
                  .sort((a: any, b: any) => a.attempt_no - b.attempt_no)
                  .map((s: any) => {
                    const mark = markOf(s.id);
                    const fb = (s.feedback ?? []).length;
                    const ai = (s.feedback ?? []).some((f: any) => f.source === "ai");
                    const sh = (s.submission_shares ?? []).length;
                    return (
                      <Link key={s.id} className="attrow" href={`/learn/${l.course_id}/${l.id}#attempt-${s.attempt_no}`}>
                        <span className={`pill ${s.attempt_no >= MAX_ATTEMPTS ? "c3" : "c5"}`}>
                          {s.attempt_no >= MAX_ATTEMPTS ? "Attempt 2 · final" : "Attempt 1"}
                        </span>
                        <div className="grow">
                          <div className="tiny muted">
                            {mmss(s.duration_seconds)} of {mmss(l.target_seconds)} · {fmtDate(s.created_at)} · {fb} feedback
                            {sh ? ` · shared with ${sh}` : ""}
                            {ai ? " · AI" : ""}
                          </div>
                        </div>
                        {mark != null && <span className="pill c2">{mark}/20</span>}
                        <span className="muted">›</span>
                      </Link>
                    );
                  })}
              </div>
              {!done && (
                <Link className="btn ghost sm" style={{ marginTop: 10 }} href={`/learn/${l.course_id}/${l.id}`}>
                  Record attempt 2
                </Link>
              )}
            </div>
          );
        })
      ) : (
        <div className="card">
          <p className="small muted">Nothing yet. Pick an activity and record your first attempt.</p>
          <Link className="btn gold block" href="/activities" style={{ marginTop: 10 }}>Choose an activity</Link>
        </div>
      )}
    </>
  );
}

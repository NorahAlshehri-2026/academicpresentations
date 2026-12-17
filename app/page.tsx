import Link from "next/link";
import { currentProfile, serverClient, adminClient } from "@/app/_lib/supabase";
import { loadCourse } from "@/app/_lib/course";
import { firstName, mmss } from "@/app/_lib/format";
import Icon from "@/app/_components/Icon";
import { PreviewBanner } from "@/app/_components/StudentPreview";
import DueNotice, { type DueItem } from "@/app/_components/DueNotice";
import { studentDue, riyadhParts, fromRiyadh } from "@/app/_lib/due";
import { activityStars, earnedBadges, computeXp, currentLevel, ALL_BADGES, type ActivityData, type StudentContext } from "@/app/_lib/gamification";
import { courseGrade } from "@/app/_lib/scores";
import LevelBar from "@/app/_components/LevelBar";
import ClassLeaderboard, { type LeaderEntry } from "@/app/_components/ClassLeaderboard";
import { redirect } from "next/navigation";
import { courseMix } from "@/app/_lib/ielts-server";

type Tile = { href: string; icon: string; colour: string; title: string; text: string };

function Tiles({ items }: { items: Tile[] }) {
  return (
    <div className="tiles">
      {items.map((t) => (
        <Link key={t.title} href={t.href} className="tile" style={{ ["--ic" as any]: t.colour }}>
          <Icon name={t.icon} />
          <h3>{t.title}</h3>
          <p>{t.text}</p>
        </Link>
      ))}
    </div>
  );
}

function NextStep({ title = "Your next step", text, href, label, icon }: { title?: string; text: React.ReactNode; href: string; label: string; icon: string }) {
  return (
    <div className="nextstep">
      <h3>{title}</h3>
      <p>{text}</p>
      <Link className="btn big block" href={href}>
        <Icon name={icon} size={20} /> {label}
      </Link>
    </div>
  );
}

const STUDENT_TILES: Tile[] = [
  { href: "/units", icon: "book", colour: "var(--u1)", title: "Learn", text: "Review presentation skills" },
  { href: "/activities", icon: "video", colour: "var(--u2)", title: "Practise", text: "Record and upload" },
  { href: "/recordings", icon: "message", colour: "var(--u3)", title: "Feedback", text: "Review your performance" },
  { href: "/progress", icon: "chart", colour: "var(--u4)", title: "Progress", text: "Track your improvement" },
];

export default async function Home({ searchParams }: { searchParams?: { preview?: string } }) {
  let profile = null;
  try {
    profile = await currentProfile();
  } catch {}

  // ---------------------------------------------------------------- visitors
  if (!profile) {
    return (
      <>
        <div className="pagehead">
          <h1>Foundations of Academic Presentations</h1>
          <p className="lead">Plan, structure and deliver an academic presentation, with timed practice and feedback.</p>
        </div>
        <Tiles
          items={[
            { href: "/courses", icon: "book", colour: "var(--u1)", title: "Learn", text: "Review presentation skills" },
            { href: "/login", icon: "video", colour: "var(--u2)", title: "Practise", text: "Record and upload" },
            { href: "/rubric", icon: "message", colour: "var(--u3)", title: "Feedback", text: "From classmates, AI and your teacher" },
            { href: "/guide", icon: "chart", colour: "var(--u4)", title: "Progress", text: "Track your improvement" },
          ]}
        />
        <div className="nextstep">
          <h3>Joining your class</h3>
          <p>
            Joining is by link only. Open the class link your teacher shared in the announcement or WhatsApp group, then
            add your name, email and a password. Already joined? Sign in.
          </p>
          <Link className="btn big block" href="/login">
            <Icon name="login" size={20} /> Sign in
          </Link>
        </div>
      </>
    );
  }

  // ---------------------------------------------------------------- staff
  if (profile.role !== "student" && searchParams?.preview === "student") {
    // the student Home, with sample details, for teachers and administrators
    const { course, lessons } = await loadCourse();
    const first = lessons.find((l) => l.kind === "practice") ?? null;
    // a sample deadline three days from now, 11:59 pm Riyadh time
    const t = riyadhParts(new Date());
    const sampleDue: DueItem[] =
      course && first
        ? [
            {
              lessonId: first.id,
              title: first.title,
              href: `/learn/${course.id}/${first.id}`,
              dueAt: fromRiyadh(t.y, t.m, t.d + 3, 23, 59).toISOString(),
              note: null,
              calHref: null,
            },
          ]
        : [];
    // sample gamification data for the preview
    const sampleXp = 85;
    const sampleLevel = currentLevel(sampleXp);
    const sampleBadges = ALL_BADGES.filter((b) => ["first_recording", "early_bird", "feedback_giver"].includes(b.id));
    const sampleLeaderboard: LeaderEntry[] = [
      { id: "s1", name: "Seba Mohannad Najjar", xp: 110, stars: 6, badges: 4, isYou: false },
      { id: "s2", name: "Sara", xp: 85, stars: 4, badges: 3, isYou: true },
      { id: "s3", name: "Ahmed Alsayagh", xp: 75, stars: 3, badges: 2, isYou: false },
      { id: "s4", name: "Raghad Albandar", xp: 60, stars: 2, badges: 2, isYou: false },
      { id: "s5", name: "Faisal Alshammari", xp: 45, stars: 2, badges: 1, isYou: false },
      { id: "s6", name: "Yousif Alghamdi", xp: 40, stars: 1, badges: 1, isYou: false },
    ];

    return (
      <>
        <PreviewBanner />
        <div className="pagehead">
          <h1>Welcome back, Sara</h1>
          <p className="lead">
            Section 101 · Semester 1, 2026-27 <span className="tiny">(sample details)</span>
            <span className="level-badge" title={`${sampleXp} XP`}>{sampleLevel.icon} {sampleLevel.name}</span>
          </p>
        </div>
        <DueNotice upcoming={sampleDue} overdue={[]} sample />

        {/* Gamification dashboard */}
        <div className="card">
          <LevelBar xp={sampleXp} />
          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            <span className="pill">⭐ 4 stars</span>
            <span className="pill">🏅 3 badges</span>
            <span className="pill">4/10 activities</span>
          </div>
          <div className="home-badges">
            {sampleBadges.map((b) => (
              <span key={b.id} className="home-badge" title={b.description}>
                <span className="badge-icon">{b.icon}</span> {b.name}
              </span>
            ))}
          </div>
        </div>

        {/* Class leaderboard */}
        <ClassLeaderboard entries={sampleLeaderboard} myId="s2" />

        <Tiles items={STUDENT_TILES} />
        {course && first ? (
          <NextStep
            text={
              <>
                <b>{first.title}</b>: prepare for {mmss(first.prep_seconds ?? 0)}, then speak for {mmss(first.target_seconds ?? 0)}.
              </>
            }
            href={`/learn/${course.id}/${first.id}`}
            label="Record your next activity"
            icon="mic"
          />
        ) : (
          <NextStep text="Record your academic presentation and submit it for feedback." href="/activities" label="Upload Presentation" icon="mic" />
        )}
      </>
    );
  }

  if (profile.role !== "student") {
    return (
      <>
        <div className="pagehead">
          <h1>Welcome back, {firstName(profile.full_name)}</h1>
          <p className="lead">{profile.role === "admin" ? "Administrator" : "Teacher"} · Foundations of Academic Presentations</p>
        </div>
        <Tiles
          items={[
            { href: "/teach", icon: "users", colour: "var(--u1)", title: "My classes", text: "Join links, students and marking" },
            { href: "/units", icon: "book", colour: "var(--u2)", title: "Units", text: "What your students read" },
            { href: "/activities", icon: "video", colour: "var(--u3)", title: "Activities", text: "The ten speaking tasks" },
            profile.role === "admin"
              ? { href: "/admin", icon: "shield", colour: "var(--u4)", title: "Admin", text: "Classes, people and invitations" }
              : { href: "/rubric", icon: "list", colour: "var(--u4)", title: "Rubric", text: "The five marking criteria" },
          ]}
        />
        <NextStep
          text="Open your classes to share join links, listen to new recordings and give official marks."
          href="/teach"
          label="Open my classes"
          icon="arrow"
        />
        <p className="small center" style={{ marginTop: 14 }}>
          <Link href="/?preview=student">See the student Home page (student preview)</Link>
          {" · "}
          <Link href="/ielts">IELTS Speaking Studio</Link>
        </p>
      </>
    );
  }

  // ---------------------------------------------------------------- students
  // a student whose only class is IELTS Speaking starts in the IELTS studio
  const mix = await courseMix(profile.id);
  if (mix.ieltsOnly) redirect("/ielts");

  const supabase = serverClient();
  const [{ data: subs }, { data: shared }, { data: enrolRow }, { course, lessons }, deadlines] = await Promise.all([
    supabase.from("submissions").select("id, lesson_id").eq("student_id", profile.id),
    supabase
      .from("submission_shares")
      .select("submission_id, submission:submissions!inner(feedback(author_id))")
      .eq("shared_with", profile.id),
    supabase
      .from("enrolments")
      .select("section_id, section:sections(number, term)")
      .eq("student_id", profile.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle(),
    loadCourse(),
    studentDue(supabase, profile.id),
  ]);

  // a student in both courses: this page is about their presentations class, not the IELTS one
  const enrol = mix.other
    ? { section_id: mix.other.section_id, section: { number: mix.other.number, term: mix.other.term } }
    : enrolRow;

  const subsArr = ((subs ?? []) as any[]);
  const attempted = new Set(subsArr.map((s) => s.lesson_id));
  const practice = lessons.filter((l) => l.kind === "practice");
  const next = practice.find((l) => !attempted.has(l.id)) ?? null;
  const waiting = ((shared ?? []) as any[]).filter(
    (x) => !(x.submission?.feedback ?? []).some((f: any) => f.author_id === profile!.id)
  ).length;
  const sec = (enrol as any)?.section;

  // deadlines the teacher set for activities not recorded yet, nearest first
  const now = Date.now();
  const waitingDue: DueItem[] = course
    ? practice
        .filter((l) => deadlines.due[l.id] && !attempted.has(l.id))
        .map((l) => ({
          lessonId: l.id,
          title: l.title,
          href: `/learn/${course.id}/${l.id}`,
          dueAt: deadlines.due[l.id],
          note: deadlines.note[l.id] ?? null,
          calHref: `/calendar?section=${deadlines.section[l.id]}&lesson=${l.id}`,
        }))
        .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    : [];
  const upcoming = waitingDue.filter((d) => new Date(d.dueAt).getTime() >= now);
  const overdue = waitingDue.filter((d) => new Date(d.dueAt).getTime() < now);

  // ── gamification: quick level for the Home page ───────────────────────
  const [{ data: subsFull }, { data: marksHome }, { count: peerGiven }] = await Promise.all([
    supabase
      .from("submissions")
      .select("id, lesson_id, attempt_no, created_at, feedback(source)")
      .eq("student_id", profile.id),
    supabase
      .from("current_grades")
      .select("submission_id, total")
      .in("submission_id", subsArr.map((s) => s.id)),
    supabase.from("feedback").select("id", { count: "exact", head: true }).eq("author_id", profile.id).eq("source", "peer"),
  ]);
  const allSubsHome = (subsFull ?? []) as any[];
  const allMarksHome = (marksHome ?? []) as any[];
  const gradeHome = courseGrade(
    profile.id,
    practice.map((l) => ({ id: l.id, unit: (l as any).unit ?? 1 })),
    allSubsHome.map((s: any) => ({ id: s.id, student_id: profile.id, lesson_id: s.lesson_id, attempt_no: s.attempt_no, created_at: s.created_at })),
    allMarksHome,
    deadlines.due
  );
  const homeActData: ActivityData[] = practice.map((t: any) => {
    const mine = allSubsHome.filter((s: any) => s.lesson_id === t.id).sort((a: any, b: any) => b.attempt_no - a.attempt_no);
    const latest = mine[0] ?? null;
    const latestMark = latest ? allMarksHome.find((m: any) => m.submission_id === latest.id)?.total ?? null : null;
    return {
      taskId: t.id, unit: t.unit ?? 1,
      mark: latestMark !== null ? Number(latestMark) : null,
      submittedAt: latest?.created_at ?? null,
      dueAt: deadlines.due[t.id] ?? null,
      feedbackSources: (latest?.feedback ?? []).map((f: any) => f.source).filter(Boolean),
      attemptCount: mine.length,
      firstAttemptMark: null,
    };
  });
  const homeCtx: StudentContext = { activities: homeActData, gavePeerFeedback: (peerGiven ?? 0) > 0, bestGameScore: null };
  const homeBadges = earnedBadges(homeCtx);
  const homeTotalStars = homeActData.reduce((s, a) => s + (activityStars(a.mark, a.submittedAt, a.dueAt, a.feedbackSources) ?? 0), 0);
  const homeXp = computeXp(gradeHome.total, homeTotalStars, homeBadges.length);
  const homeLevel = currentLevel(homeXp);

  // ── leaderboard: compute XP for all classmates in the same section ──
  let leaderboard: LeaderEntry[] = [];
  const myEnrolment = (enrol as any);
  const mySectionId = myEnrolment?.section_id ?? null;
  if (mySectionId) {
    // Students may only read their own rows, so the class board is built on the
    // server with the service key. mySectionId comes from the student's own
    // enrolment, and only names, XP, stars and badge counts reach the page.
    const db = adminClient();
    // get all students in the same section
    const { data: sectionStudents } = await db
      .from("enrolments")
      .select("student_id, student:profiles!enrolments_student_id_fkey(id, full_name)")
      .eq("section_id", mySectionId)
      .eq("status", "active");

    const students = (sectionStudents ?? []) as any[];
    if (students.length > 1) {
      // fetch all submissions + marks for the section
      const studentIds = students.map((s: any) => s.student_id);
      const { data: sectionSubs } = await db
        .from("submissions")
        .select("id, student_id, lesson_id, attempt_no, created_at, feedback(source)")
        .in("student_id", studentIds);
      const allSectionSubs = (sectionSubs ?? []) as any[];
      const sectionSubIds = allSectionSubs.map((s: any) => s.id);
      const { data: sectionMarks } = sectionSubIds.length
        ? await db.from("current_grades").select("submission_id, total").in("submission_id", sectionSubIds)
        : { data: [] as any[] };
      const allSectionMarks = (sectionMarks ?? []) as any[];

      // compute XP for each student
      const { data: peerFeedbacks } = await db
        .from("feedback")
        .select("author_id")
        .eq("source", "peer")
        .in("author_id", studentIds);
      const peerGivenSet = new Set((peerFeedbacks ?? []).map((f: any) => f.author_id));

      leaderboard = students.map((s: any) => {
        const sid = s.student_id;
        const studentSubs = allSectionSubs.filter((sub: any) => sub.student_id === sid);
        const actData: ActivityData[] = practice.map((t: any) => {
          const mine = studentSubs
            .filter((sub: any) => sub.lesson_id === t.id)
            .sort((a: any, b: any) => b.attempt_no - a.attempt_no);
          const latest = mine[0] ?? null;
          const latestMark = latest ? allSectionMarks.find((m: any) => m.submission_id === latest.id)?.total ?? null : null;
          return {
            taskId: t.id,
            unit: t.unit ?? 1,
            mark: latestMark !== null ? Number(latestMark) : null,
            submittedAt: latest?.created_at ?? null,
            dueAt: deadlines.due[t.id] ?? null,
            feedbackSources: (latest?.feedback ?? []).map((f: any) => f.source).filter(Boolean),
            attemptCount: mine.length,
            firstAttemptMark: null,
          };
        });
        const ctx: StudentContext = {
          activities: actData,
          gavePeerFeedback: peerGivenSet.has(sid),
          bestGameScore: null,
        };
        const badges = earnedBadges(ctx);
        const totalStars = actData.reduce((sum, a) => sum + (activityStars(a.mark, a.submittedAt, a.dueAt, a.feedbackSources) ?? 0), 0);
        const grade = courseGrade(
          sid,
          practice.map((l) => ({ id: l.id, unit: (l as any).unit ?? 1 })),
          studentSubs.map((sub: any) => ({ id: sub.id, student_id: sid, lesson_id: sub.lesson_id, attempt_no: sub.attempt_no, created_at: sub.created_at })),
          allSectionMarks,
          deadlines.due
        );
        const xp = computeXp(grade.total, totalStars, badges.length);
        return {
          id: sid,
          name: s.student?.full_name ?? "Student",
          xp,
          stars: totalStars,
          badges: badges.length,
          isYou: sid === profile!.id,
        };
      });
    }
  }

  // badges earned by this student, with details
  const myBadgeDetails = ALL_BADGES.filter((b) => homeBadges.includes(b.id));

  return (
    <>
      <div className="pagehead">
        <h1>Welcome back, {firstName(profile.full_name)}</h1>
        <p className="lead">
          {sec ? `Section ${sec.number} · ${sec.term}` : "Open your class link to join your class."}
          <span className="level-badge" title={`${homeXp} XP`}>{homeLevel.icon} {homeLevel.name}</span>
        </p>
      </div>

      <DueNotice upcoming={upcoming} overdue={overdue} />

      {/* ── Gamification dashboard ── */}
      <div className="card">
        <LevelBar xp={homeXp} />
        <div className="row" style={{ marginTop: 10, gap: 8 }}>
          <span className="pill">⭐ {homeTotalStars} stars</span>
          <span className="pill">🏅 {homeBadges.length} badge{homeBadges.length === 1 ? "" : "s"}</span>
          <span className="pill">{attempted.size}/{practice.length} activities</span>
        </div>
        {myBadgeDetails.length > 0 && (
          <div className="home-badges">
            {myBadgeDetails.map((b) => (
              <span key={b.id} className="home-badge" title={b.description}>
                <span className="badge-icon">{b.icon}</span> {b.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {leaderboard.length > 1 && (
        <ClassLeaderboard entries={leaderboard} myId={profile.id} />
      )}

      <Tiles items={STUDENT_TILES} />

      {waiting > 0 && (
        <Link className="nextstep notice" href="/shared">
          <h3>Classmates are waiting for your feedback</h3>
          <p>
            {waiting} recording{waiting === 1 ? " is" : "s are"} shared with you. Open Shared with me to listen and score.
          </p>
        </Link>
      )}

      {course && next ? (
        <NextStep
          text={
            <>
              <b>{next.title}</b>: prepare for {mmss(next.prep_seconds ?? 0)}, then speak for {mmss(next.target_seconds ?? 0)}.
            </>
          }
          href={`/learn/${course.id}/${next.id}`}
          label={attempted.size ? "Record your next activity" : "Record your first activity"}
          icon="mic"
        />
      ) : (
        <NextStep
          text="You have recorded every activity. See how your marks are moving across the five criteria."
          href="/progress"
          label="View my progress"
          icon="chart"
        />
      )}

      {mix.hasIelts && (
        <Link className="nextstep notice" href="/ielts">
          <h3>IELTS Speaking Studio</h3>
          <p>Timed IELTS practice with an AI coach aimed at band 8 and 9. A quick drill takes three minutes.</p>
        </Link>
      )}
    </>
  );
}

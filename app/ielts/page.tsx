import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProfile, serverClient } from "@/app/_lib/supabase";
import { courseMix } from "@/app/_lib/ielts-server";
import { BAND_LADDER, CRITERIA, CUE_CARDS, MODE_LABEL, MODE_TIME, attemptBands, fmtBand, type Mode } from "@/app/_lib/ielts";
import { fmtDate, mmss, firstName } from "@/app/_lib/format";
import { BandRow } from "@/app/_components/IeltsFeedbackView";
import { PreviewBanner } from "@/app/_components/StudentPreview";
import { STATUS_LABEL, loadIeltsTasks, taskHref, taskStatus } from "@/app/_lib/ielts-tasks";
import { dueState, fmtDue, relDue } from "@/app/_lib/due";

export const metadata = { title: "IELTS Speaking Studio" };

const TIPS = [
  ["Extend every answer", "Answer, give a reason, add an example or a contrast. Two sentences is band 5 territory."],
  ["Paraphrase the question", "Start your answer in your own words, not the examiner's: it shows lexical range at once."],
  ["Mix your tenses", "Past, present perfect, conditionals and the passive all belong in a band-8 answer."],
  ["Idioms only when natural", "One accurate, natural expression beats five memorised ones. Examiners notice the difference."],
  ["Correct yourself smoothly", "A quick “or rather…” is fine. Long stops to hunt for a word cost fluency."],
  ["No memorised answers", "Examiners are trained to spot them, and they lower your score. Practise ideas, not scripts."],
];

export default async function IeltsHome() {
  const profile = await currentProfile();
  if (!profile) redirect("/login?next=/ielts");

  const mix = await courseMix(profile.id);
  const supabase = serverClient();
  const staff = profile.role !== "student";

  const { data: mine } = await supabase
    .from("ielts_attempts")
    .select("id, mode, topic, duration_seconds, feedback, teacher_pron, created_at")
    .eq("student_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const attempts = (mine ?? []) as any[];
  const coached = attempts.filter((a) => a.feedback);
  const latest = coached[0] ?? null;
  const minutes = Math.round(attempts.reduce((s, a) => s + (a.duration_seconds ?? 0), 0) / 60);

  // mock tasks set by the teacher for this student's IELTS class
  const { rows: tasks } = mix.ielts ? await loadIeltsTasks(supabase, [mix.ielts.section_id]) : { rows: [] };
  const { data: doneRows } = tasks.length
    ? await supabase
        .from("ielts_attempts")
        .select("id, task_id, created_at")
        .eq("student_id", profile.id)
        .in("task_id", tasks.map((t) => t.id))
        .order("created_at", { ascending: true })
    : { data: [] as any[] };
  const taskList = tasks.map((t) => {
    const mine = ((doneRows ?? []) as any[]).filter((a) => a.task_id === t.id);
    return { t, status: taskStatus(t.due_at, mine[0]?.created_at ?? null), latest: mine[mine.length - 1]?.id ?? null };
  });
  // still to do first (soonest deadline first), then done
  taskList.sort((a, b) => Number(!!a.latest) - Number(!!b.latest) || a.t.due_at.localeCompare(b.t.due_at));

  const startHref = (mode: Mode) => `/ielts/practice?mode=${mode}`;

  return (
    <>
      {staff && !mix.hasIelts && <PreviewBanner />}

      <div className="ielts-hero">
        <div>
          <span className="ielts-kicker">IELTS Speaking Studio</span>
          <h1>{staff ? "Timed IELTS Speaking practice" : `Ready to speak, ${firstName(profile.full_name)}?`}</h1>
          <p>
            Answer real-format questions against the clock. Your answers become a script, and the AI coach shows you
            exactly what it takes to reach <b>band 8 and 9</b>: language, idioms, grammar and fluency.
          </p>
        </div>
        <div className="ielts-hero-stats">
          <div><b>{attempts.length}</b><span>practices</span></div>
          <div><b>{minutes}</b><span>minutes spoken</span></div>
          <div><b>{latest ? fmtBand(attemptBands(latest).overall) : "—"}</b><span>latest band</span></div>
        </div>
      </div>

      {!staff && !mix.hasIelts && (
        <div className="note" style={{ marginBottom: 12 }}>
          You are not in an IELTS class yet, so you can try everything but nothing is saved. Ask your teacher for the
          IELTS class link.
        </div>
      )}

      {taskList.length > 0 && (
        <div className="card">
          <div className="spread">
            <h3>Tasks from your teacher</h3>
            <a className="btn sm act k-calendar" href={`/calendar?section=${mix.ielts!.section_id}`}>⬇ Add all to my calendar</a>
          </div>
          <p className="tiny muted" style={{ marginTop: 2 }}>
            Timed like the real test. Do each one in one go before its deadline; after it, it still counts but is marked Late.
          </p>
          {taskList.map(({ t, status, latest }) => {
            const state = dueState(t.due_at);
            return (
              <div className="itask-student" key={t.id}>
                <span className="t">
                  <b>{t.title}</b> <span className="tiny muted">· {MODE_LABEL[t.mode]} · {MODE_TIME[t.mode]}</span>
                  {t.note && <><br /><span className="small">{t.note}</span></>}
                </span>
                <span className={`due-pill ${latest ? "past" : state === "past" ? "overdue" : state}`}>
                  {latest ? STATUS_LABEL[status] : `Due ${fmtDue(t.due_at)} · ${relDue(t.due_at)}`}
                </span>
                {latest ? (
                  <Link className="btn sm ghost" href={`/ielts/attempts/${latest}`}>See feedback</Link>
                ) : (
                  <Link className="btn sm" href={taskHref(t)}>Start</Link>
                )}
                <a className="tiny" href={`/calendar?task=${t.id}`} title="Add to my calendar">📅</a>
              </div>
            );
          })}
        </div>
      )}

      <div className="ielts-modes">
        <div className="ielts-mode m-drill">
          <span className="ielts-mode-time">2–3 min</span>
          <h3>Quick daily drill</h3>
          <p>One question, one answer, coaching straight after. The habit that builds fluency.</p>
          <Link className="btn block" href={startHref("drill")}>Start a drill</Link>
        </div>

        <div className="ielts-mode m-part">
          <span className="ielts-mode-time">3–5 min each</span>
          <h3>Practice by part</h3>
          <p>Work on one part at a time, timed like the real test.</p>
          <div className="ielts-part-btns">
            <Link className="btn ghost" href={startHref("part1")}><b>Part 1</b><span>Interview · 4–5 min</span></Link>
            <Link className="btn ghost" href={startHref("part2")}><b>Part 2</b><span>Long turn · 1 min prep + 2 min</span></Link>
            <Link className="btn ghost" href={startHref("part3")}><b>Part 3</b><span>Discussion · 4–5 min</span></Link>
          </div>
          <form action="/ielts/practice" method="get" className="ielts-topic-form">
            <label className="tiny muted" htmlFor="card">Or choose one of the {CUE_CARDS.length} topics for Part 2 or 3</label>
            <select id="card" name="card" defaultValue="">
              <option value="">Any topic</option>
              {CUE_CARDS.map((c) => <option key={c.id} value={c.id}>{c.theme}</option>)}
            </select>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm ghost" type="submit" name="mode" value="part2">Part 2</button>
              <button className="btn sm ghost" type="submit" name="mode" value="part3">Part 3</button>
            </div>
          </form>
        </div>

        <div className="ielts-mode m-mock">
          <span className="ielts-mode-time">11–14 min</span>
          <h3>Full mock test</h3>
          <p>All three parts back to back, with the examiner&rsquo;s voice and the real timings. Do one a week.</p>
          <Link className="btn block" href={startHref("mock")}>Start a mock test</Link>
        </div>
      </div>

      {latest && (
        <div className="card">
          <div className="spread">
            <h3>Your latest bands</h3>
            <Link className="small" href={`/ielts/attempts/${latest.id}`}>Open the feedback →</Link>
          </div>
          <p className="tiny muted" style={{ marginTop: 2 }}>{MODE_LABEL[latest.mode as Mode]} · {fmtDate(latest.created_at)}</p>
          <BandRow attempt={latest} />
        </div>
      )}

      {attempts.length > 0 && (
        <div className="card">
          <div className="spread">
            <h3>Recent practice</h3>
            <Link className="small" href="/ielts/attempts">All my practice →</Link>
          </div>
          <div style={{ marginTop: 6 }}>
            {attempts.slice(0, 5).map((a) => {
              const b = attemptBands(a);
              return (
                <Link key={a.id} href={`/ielts/attempts/${a.id}`} className="lrow ielts-row">
                  <span className={`tick ${a.feedback ? "done" : "half"}`}>{a.feedback ? "✓" : "…"}</span>
                  <span className="t">{MODE_LABEL[a.mode as Mode]} <span className="tiny muted">· {a.topic}</span></span>
                  <span className="pill">{a.feedback ? `Band ${fmtBand(b.overall)}` : "Needs coaching"}</span>
                  <span className="tiny muted" style={{ whiteSpace: "nowrap" }}>{mmss(a.duration_seconds)} · {fmtDate(a.created_at)}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="card">
        <h3>The test at a glance</h3>
        <div className="tablewrap" style={{ marginTop: 8 }}>
          <table>
            <thead><tr><th>Part</th><th>Time</th><th>What happens</th></tr></thead>
            <tbody>
              <tr><td><b>1</b> Interview</td><td>4–5 min</td><td>Short questions about you, your studies and everyday topics.</td></tr>
              <tr><td><b>2</b> Long turn</td><td>3–4 min</td><td>A cue card, 1 minute to make notes, then up to 2 minutes of talking, and one or two follow-up questions.</td></tr>
              <tr><td><b>3</b> Discussion</td><td>4–5 min</td><td>Discussion topics linked to Part 2, each with three to five questions: give opinions, compare, speculate and justify.</td></tr>
            </tbody>
          </table>
        </div>
        <p className="tiny muted" style={{ marginTop: 8 }}>
          11–14 minutes in all. You are marked on four equal criteria; your overall band is their average, rounded to the nearest half band.
        </p>
      </div>

      <div className="card">
        <h3>What band 7, 8 and 9 sound like</h3>
        <p className="tiny muted" style={{ marginTop: 2 }}>
          In plain words, from the public band descriptors (the official wording is on ielts.org).
        </p>
        <div className="ladder-grid">
          {CRITERIA.map((c) => (
            <div className="ladder-crit" key={c.id} style={{ ["--lc" as any]: c.colour }}>
              <h4>{c.name}</h4>
              <div className="ladder-step b7"><span>7</span><p>{BAND_LADDER[c.id].b7}</p></div>
              <div className="ladder-step b8"><span>8</span><p>{BAND_LADDER[c.id].b8}</p></div>
              <div className="ladder-step b9"><span>9</span><p>{BAND_LADDER[c.id].b9}</p></div>
            </div>
          ))}
        </div>
        <p className="tiny muted" style={{ marginTop: 10 }}>
          The coach estimates fluency, vocabulary and grammar from your script. Pronunciation needs ears, so your teacher
          adds it after listening.
        </p>
      </div>

      <div className="card">
        <h3>Six habits of band-8 speakers</h3>
        <div className="ielts-tips">
          {TIPS.map(([t, d]) => (
            <div key={t}><b>{t}</b><p>{d}</p></div>
          ))}
        </div>
      </div>
    </>
  );
}

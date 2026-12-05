import Link from "next/link";

/**
 * The class at a glance, assignment by assignment: who submitted, which
 * classmate gives the feedback, whether that feedback is pending or
 * completed, whether the work came in late, and the teacher's mark.
 * Every assignment that has work (or a deadline) is open, with every
 * student listed, so the whole class is on screen at once.
 */

export type BoardReviewer = { name: string; done: boolean };
export type BoardRow = {
  studentId: string;
  name: string;
  /** the recording to open, or null when nothing was submitted */
  href: string | null;
  submitted: boolean;
  late: boolean;
  /** nothing recorded and the deadline has passed */
  overdue: boolean;
  reviewers: BoardReviewer[];
  mark: number | null;
  /** ISO date-time of the latest submission */
  submittedAt: string | null;
  /** duration of the recording in seconds */
  duration: number | null;
  /** target duration in seconds */
  target: number | null;
  /** number of attempts */
  attempts: number;
  /** whether AI feedback exists */
  hasAi: boolean;
};
export type BoardTask = { id: string; title: string; unit: number; rows: BoardRow[] };

type Status = "completed" | "pending" | "unshared" | "missing" | "none";

const statusOf = (r: BoardRow): Status =>
  !r.submitted
    ? r.overdue ? "missing" : "none"
    : !r.reviewers.length ? "unshared" : r.reviewers.every((v) => v.done) ? "completed" : "pending";

const LABEL: Record<Status, string> = {
  completed: "Completed",
  pending: "Pending",
  unshared: "Not shared",
  missing: "Not submitted",
  none: "Not submitted",
};

const initials = (name: string) => {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "–";
};
/** a steady colour per person, so the same student looks the same everywhere */
const hue = (key: string) => {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
};

function Avatar({ name }: { name: string }) {
  return (
    <span className="fb-av" style={{ ["--h" as any]: hue(name) }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

function StatusIcon({ s }: { s: Status }) {
  const common = { width: 15, height: 15, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 2.3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (s === "completed") return <svg {...common}><path d="M3 8.5l3.2 3L13 4.5" /></svg>;
  if (s === "pending") return <svg {...common}><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.4" /></svg>;
  if (s === "missing") return <svg {...common}><path d="M8 3.5v5.5M8 12.2v.3" /></svg>;
  return <svg {...common}><path d="M4 8h8" /></svg>;
}

const mmss = (s: number | null) => {
  if (s == null) return "—";
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
};

const fmtDateTime = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Riyadh" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Riyadh" });
  return `${day}, ${time}`;
};

function Row({ r }: { r: BoardRow }) {
  const s = statusOf(r);

  const inner = (
    <div className="fb-card-row">
      {/* Student info */}
      <div className="fb-student">
        <Avatar name={r.name} />
        <div className="fb-student-info">
          <span className="fb-name">{r.name}</span>
          {r.submitted ? (
            <span className="fb-meta">
              {fmtDateTime(r.submittedAt)} · {mmss(r.duration)}{r.target ? ` of ${mmss(r.target)}` : ""}
              {r.attempts > 1 && ` · attempt ${r.attempts}`}
            </span>
          ) : (
            <span className="fb-meta">{r.overdue ? "Overdue — deadline passed" : "Not submitted"}</span>
          )}
        </div>
        {r.late && <span className="fb-late">Late</span>}
      </div>

      {/* Peer reviewers */}
      <div className="fb-peers">
        <span className="fb-lbl">Peer feedback</span>
        {r.reviewers.length ? (
          <div className="fb-rev-list">
            {r.reviewers.map((v, i) => (
              <span key={i} className={`fb-rev ${v.done ? "done" : "wait"}`} title={v.done ? "Feedback given" : "Waiting for feedback"}>
                <StatusIcon s={v.done ? "completed" : "pending"} />
                {v.name}
              </span>
            ))}
          </div>
        ) : (
          <span className="fb-rev-none">{r.submitted ? "Not shared" : "—"}</span>
        )}
        {r.hasAi && <span className="fb-ai-tag">🎯 AI Coach</span>}
      </div>

      {/* Grade */}
      <div className="fb-grade-col">
        <span className="fb-lbl">Grade</span>
        <span className={`fb-grade ${r.mark !== null ? "marked" : r.submitted ? "todo" : "blank"}`}>
          {r.mark !== null ? `${r.mark}/20` : r.submitted ? "To mark" : "—"}
        </span>
      </div>

      {/* Play icon */}
      {r.submitted && (
        <span className="fb-play" title="Listen and mark">▶</span>
      )}
    </div>
  );

  return r.href ? (
    <Link className="fb-row-link" href={r.href}>
      {inner}
    </Link>
  ) : (
    <div className="fb-row-link off">
      {inner}
    </div>
  );
}

export default function FeedbackBoard({ tasks }: { tasks: BoardTask[] }) {
  return (
    <div className="fb-board">
      {tasks.map((t, i) => {
        const st = t.rows.map(statusOf);
        const n = (k: Status) => st.filter((x) => x === k).length;
        const submitted = t.rows.filter((r) => r.submitted).length;
        const late = t.rows.filter((r) => r.late).length;
        const active = submitted > 0 || t.rows.some((r) => r.overdue);
        return (
          <details key={t.id} className="fb-task" open={active}>
            <summary>
              <span className="fb-num">{i + 1}</span>
              <span className="fb-title">
                {t.title}
                <span className="fb-sub">Unit {t.unit} · {submitted} of {t.rows.length} submitted</span>
              </span>
              <span className="fb-counts">
                {n("completed") > 0 && <span className="fb-cnt completed">{n("completed")} completed</span>}
                {n("pending") > 0 && <span className="fb-cnt pending">{n("pending")} pending</span>}
                {late > 0 && <span className="fb-cnt missing">{late} late</span>}
              </span>
              <svg className="fb-chev" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M5 8l5 5 5-5" /></svg>
            </summary>
            {t.rows.map((r) => <Row key={r.studentId} r={r} />)}
          </details>
        );
      })}
    </div>
  );
}

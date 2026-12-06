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

/** `activity` is set in the per-student view, where each row is one activity rather than one student */
function Row({ r, activity }: { r: BoardRow; activity?: { num: number; title: string; unit: number } }) {
  const s = statusOf(r);
  const inner = (
    <>
      <span className="fb-who">
        {activity ? <span className="fb-num sm" aria-hidden="true">{activity.num}</span> : <Avatar name={r.name} />}
        <span>
          <span className="fb-lbl">{activity ? `Unit ${activity.unit} · Activity ${activity.num}` : "Submitted by"}</span>
          <span className="fb-name">{activity ? activity.title : r.name}</span>
          {r.late && <span className="fb-late">Late</span>}
        </span>
      </span>
      <span className="fb-who">
        {r.reviewers.length ? (
          <span>
            <span className="fb-lbl">{r.reviewers.length > 1 ? "Peer reviewers" : "Peer reviewer"}</span>
            {r.reviewers.map((v, i) => (
              <span key={i} className={`fb-rev ${v.done ? "done" : "wait"}`} title={v.done ? "Feedback given" : "Feedback not given yet"}>
                <StatusIcon s={v.done ? "completed" : "pending"} />
                {v.name}
              </span>
            ))}
          </span>
        ) : (
          <span className="fb-nobody">
            <span className="fb-lbl">Peer reviewer</span>
            {r.submitted ? "Not shared yet" : "—"}
          </span>
        )}
      </span>
      <span className={`fb-status ${s}`}>
        <StatusIcon s={s} />
        {LABEL[s]}
      </span>
      <span className={`fb-mark ${r.mark !== null ? "marked" : r.submitted ? "todo" : "blank"}`}>
        {r.mark !== null ? `${r.mark}/20` : r.submitted ? "To mark" : "—"}
      </span>
    </>
  );
  return r.href ? (
    <Link className="fb-row" href={r.href} title="Open this recording to listen and mark">
      {inner}
    </Link>
  ) : (
    <div className="fb-row off">{inner}</div>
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

/**
 * The same rows turned round: student by student, with every activity
 * listed under each student. Closed by default so the whole class fits on
 * screen; the summary line carries each student's counts.
 */
export function StudentBoard({ tasks }: { tasks: BoardTask[] }) {
  const students = tasks[0]?.rows.map((r) => ({ id: r.studentId, name: r.name })) ?? [];
  return (
    <div className="fb-board">
      {students.map((st) => {
        const mine = tasks
          .map((t, i) => ({ t, num: i + 1, r: t.rows.find((r) => r.studentId === st.id) }))
          .filter((x): x is { t: BoardTask; num: number; r: BoardRow } => !!x.r);
        const submitted = mine.filter((x) => x.r.submitted).length;
        const late = mine.filter((x) => x.r.late).length;
        const missing = mine.filter((x) => !x.r.submitted && x.r.overdue).length;
        const toMark = mine.filter((x) => x.r.submitted && x.r.mark === null).length;
        return (
          <details key={st.id} className="fb-task">
            <summary>
              <Avatar name={st.name} />
              <span className="fb-title">
                {st.name}
                <span className="fb-sub">{submitted} of {mine.length} activities submitted</span>
              </span>
              <span className="fb-counts">
                {toMark > 0 && <span className="fb-cnt pending">{toMark} to mark</span>}
                {late > 0 && <span className="fb-cnt missing">{late} late</span>}
                {missing > 0 && <span className="fb-cnt missing">{missing} not submitted</span>}
              </span>
              <svg className="fb-chev" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M5 8l5 5 5-5" /></svg>
            </summary>
            {mine.map((x) => (
              <Row key={x.t.id} r={x.r} activity={{ num: x.num, title: x.t.title, unit: x.t.unit }} />
            ))}
          </details>
        );
      })}
    </div>
  );
}

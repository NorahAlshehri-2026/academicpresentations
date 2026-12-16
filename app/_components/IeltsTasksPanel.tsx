"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/app/_lib/supabase-browser";
import { CUE_CARDS, MODE_LABEL } from "@/app/_lib/ielts";
import { STATUS_LABEL, TASK_MODES, type IeltsTask, type TaskMode, type TaskStatus } from "@/app/_lib/ielts-tasks";
import { TZ_LABEL, dueState, fmtDue, fromRiyadh, relDue, riyadhParts } from "@/app/_lib/due";

/**
 * Timed mock tasks for one IELTS class. The teacher (or an administrator)
 * sets a practice with a deadline; students see it on their IELTS page and
 * start it from there. Each task lists every student: submitted on time,
 * late, missing or not yet, and whether feedback has been given. Tap a
 * student to listen and give feedback.
 */

export type TaskRow = {
  studentId: string;
  name: string;
  status: TaskStatus;
  attemptId: string | null;
  attempts: number;
  reviewed: boolean;
  band: string | null;
};

const STATUS_COLOUR: Record<TaskStatus, string> = {
  "on-time": "#1d7a45",
  late: "#b7700d",
  missing: "#b3261e",
  open: "#6b7280",
};

// 30-minute steps from 6:00 am, and 11:59 pm last
const TIMES = (() => {
  const out: { v: string; label: string }[] = [];
  for (let h = 6; h <= 23; h++)
    for (const m of [0, 30]) {
      const hh = h % 12 === 0 ? 12 : h % 12;
      out.push({ v: `${h}:${m}`, label: `${hh}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}` });
    }
  out.push({ v: "23:59", label: "11:59 pm (end of day)" });
  return out;
})();

function toInstant(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  return fromRiyadh(y, m - 1, d, h, min).toISOString();
}
function dateOf(iso: string) {
  const p = riyadhParts(new Date(iso));
  return `${p.y}-${String(p.m + 1).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}
function timeOf(iso: string) {
  const p = riyadhParts(new Date(iso));
  const v = `${p.h}:${p.min}`;
  return TIMES.some((t) => t.v === v) ? v : "23:59";
}
function todayStr() {
  return dateOf(new Date().toISOString());
}

function autoTitle(mode: TaskMode, cardId: string) {
  const card = CUE_CARDS.find((c) => c.id === cardId);
  const base = mode === "mock" ? "Mock test" : MODE_LABEL[mode];
  return card && mode !== "part1" ? `${base}: ${card.theme}` : base;
}

function TaskForm({
  sectionId,
  task,
  onDone,
}: {
  sectionId: string;
  task?: IeltsTask;
  onDone: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<TaskMode>(task?.mode ?? "mock");
  const [card, setCard] = useState(task?.card_id ?? "");
  const [title, setTitle] = useState(task?.title ?? "");
  const [note, setNote] = useState(task?.note ?? "");
  const [date, setDate] = useState(task ? dateOf(task.due_at) : "");
  const [time, setTime] = useState(task ? timeOf(task.due_at) : "23:59");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!date) { setError("Choose the deadline date."); return; }
    setBusy(true);
    setError(null);
    const row = {
      section_id: sectionId,
      mode,
      card_id: mode === "part1" ? null : card || null,
      title: (title.trim() || autoTitle(mode, card)).slice(0, 120),
      note: note.trim().slice(0, 300) || null,
      due_at: toInstant(date, time),
    };
    const supabase = browserClient();
    const { error: e } = task
      ? await supabase.from("ielts_tasks").update(row).eq("id", task.id)
      : await supabase.from("ielts_tasks").insert(row);
    setBusy(false);
    if (e) { setError(e.message); return; }
    onDone();
    router.refresh();
  }

  return (
    <div className="itask-form">
      <div className="itask-grid">
        <label className="fld">
          Practice
          <select value={mode} onChange={(e) => setMode(e.target.value as TaskMode)}>
            {TASK_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        {mode !== "part1" && (
          <label className="fld">
            Part 2 / 3 topic
            <select value={card} onChange={(e) => setCard(e.target.value)}>
              <option value="">Not chosen yet (each student gets a random topic)</option>
              {CUE_CARDS.map((c) => <option key={c.id} value={c.id}>{c.theme}</option>)}
            </select>
          </label>
        )}
        <label className="fld">
          Deadline date
          <input type="date" value={date} min={task ? undefined : todayStr()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="fld">
          Time
          <select value={time} onChange={(e) => setTime(e.target.value)}>
            {TIMES.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
          </select>
        </label>
      </div>
      <label className="fld">
        Title (optional)
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={autoTitle(mode, card)} maxLength={120} />
      </label>
      <label className="fld">
        Note for students (optional)
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300}
          placeholder="e.g. Do it in a quiet room, in one go, without notes." />
      </label>
      <p className="tiny muted" style={{ margin: "4px 0 8px" }}>
        {TZ_LABEL}. Students can still record after the deadline; it is shown as <b>Late</b>. You can choose or change
        the topic later with <b>Change</b>, until students start the task.
      </p>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn" onClick={save} disabled={busy}>{busy ? "Saving…" : task ? "Save changes" : "Set this task"}</button>
        <button className="btn ghost" onClick={onDone} disabled={busy}>Cancel</button>
      </div>
      {error && <div className="err" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  );
}

function TaskCard({ task, rows, canEdit }: { task: IeltsTask; rows: TaskRow[]; canEdit: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const count = (s: TaskStatus) => rows.filter((r) => r.status === s).length;
  const toReview = rows.filter((r) => r.attemptId && !r.reviewed).length;
  const state = dueState(task.due_at);

  async function remove() {
    if (!confirm(`Remove "${task.title}"? Practices already saved for it are kept.`)) return;
    setBusy(true);
    await browserClient().from("ielts_tasks").delete().eq("id", task.id);
    setBusy(false);
    router.refresh();
  }

  return (
    <details className="itask" open={state !== "past" || toReview > 0}>
      <summary>
        <span className="itask-title">
          <b>{task.title}</b>
          <span className="tiny muted"> · {MODE_LABEL[task.mode]}</span>
        </span>
        <span className={`due-pill ${state}`}>
          {state === "past" ? "Closed" : "Due"} {fmtDue(task.due_at)} · {relDue(task.due_at)}
        </span>
      </summary>
      {task.note && <p className="small" style={{ margin: "6px 0" }}>{task.note}</p>}
      <div className="row" style={{ gap: 6, margin: "8px 0" }}>
        <span className="pill">{count("on-time")} on time</span>
        <span className="pill">{count("late")} late</span>
        <span className="pill">{count(state === "past" ? "missing" : "open")} {state === "past" ? "missing" : "not yet"}</span>
        {toReview > 0 && <span className="pill">{toReview} waiting for feedback</span>}
        {canEdit && !editing && (
          <span className="row" style={{ gap: 6, marginLeft: "auto" }}>
            <button className="btn sm ghost" onClick={() => setEditing(true)}>Change</button>
            <button className="btn sm ghost" onClick={remove} disabled={busy}>Remove</button>
          </span>
        )}
      </div>
      {editing && <TaskForm sectionId={task.section_id} task={task} onDone={() => setEditing(false)} />}
      <div className="itask-rows">
        {rows.map((r) => {
          const inner = (
            <>
              <span className="itask-dot" style={{ background: STATUS_COLOUR[r.status] }} />
              <span className="t">{r.name}</span>
              <span className="pill" style={{ color: STATUS_COLOUR[r.status] }}>{STATUS_LABEL[r.status]}</span>
              <span className="tiny muted">
                {r.attemptId ? (r.reviewed ? "✓ Feedback given" : "Needs your feedback") : ""}
                {r.band ? ` · Band ${r.band}` : ""}
                {r.attempts > 1 ? ` · ${r.attempts} tries` : ""}
              </span>
            </>
          );
          return r.attemptId ? (
            <Link key={r.studentId} href={`/ielts/attempts/${r.attemptId}`} className="lrow itask-row">{inner}</Link>
          ) : (
            <div key={r.studentId} className="lrow itask-row off">{inner}</div>
          );
        })}
        {!rows.length && <p className="tiny muted">No students in this class yet.</p>}
      </div>
    </details>
  );
}

export default function IeltsTasksPanel({
  sectionId,
  tasks,
  rows,
  canEdit,
  missing,
}: {
  sectionId: string;
  tasks: IeltsTask[];
  rows: Record<string, TaskRow[]>;
  canEdit: boolean;
  missing: boolean;
}) {
  const [adding, setAdding] = useState(false);

  return (
    <div className="card" id="tasks">
      <div className="spread">
        <h3>Mock speaking tasks</h3>
        {canEdit && !adding && !missing && (
          <button className="btn sm gold" onClick={() => setAdding(true)}>+ Set a task</button>
        )}
      </div>
      <p className="tiny muted" style={{ marginTop: 4 }}>
        Set a timed practice with a deadline. Students see it on their IELTS page with a <b>Start</b> button, and it
        runs with the real test timings. Tap a student to listen and give feedback.
      </p>
      {missing ? (
        <div className="err" style={{ marginTop: 10 }}>
          Tasks are not switched on in the database yet. Run IELTS-TASKS-2026-12.sql in Supabase.
        </div>
      ) : (
        <>
          {adding && <TaskForm sectionId={sectionId} onDone={() => setAdding(false)} />}
          {tasks.length ? (
            <div style={{ marginTop: 8 }}>
              {tasks.map((t) => <TaskCard key={t.id} task={t} rows={rows[t.id] ?? []} canEdit={canEdit} />)}
            </div>
          ) : (
            !adding && <p className="small muted" style={{ marginTop: 8 }}>No tasks yet.</p>
          )}
        </>
      )}
    </div>
  );
}

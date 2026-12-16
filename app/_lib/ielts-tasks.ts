/**
 * Assigned IELTS mock tasks: a practice the teacher sets for a class, with a
 * deadline (IELTS-TASKS-2026-12.sql). Shared by server pages and the browser.
 */

import type { Mode } from "./ielts";

export type TaskMode = Exclude<Mode, "drill">;

export type IeltsTask = {
  id: string;
  section_id: string;
  mode: TaskMode;
  card_id: string | null;
  title: string;
  note: string | null;
  due_at: string;
};

export const TASK_MODES: { id: TaskMode; label: string }[] = [
  { id: "mock", label: "Full mock test (11–14 min)" },
  { id: "part1", label: "Part 1 · Interview" },
  { id: "part2", label: "Part 2 · Long turn" },
  { id: "part3", label: "Part 3 · Discussion" },
];

/** The practice page that starts a task. */
export function taskHref(t: Pick<IeltsTask, "id" | "mode" | "card_id">) {
  const q = new URLSearchParams({ mode: t.mode, task: t.id });
  if (t.card_id) q.set("card", t.card_id);
  return `/ielts/practice?${q.toString()}`;
}

/** Tasks of some classes. `missing` is true until IELTS-TASKS-2026-12.sql has been run. */
export async function loadIeltsTasks(supabase: any, sectionIds: string[]): Promise<{ rows: IeltsTask[]; missing: boolean }> {
  if (!sectionIds.length) return { rows: [], missing: false };
  const { data, error } = await supabase
    .from("ielts_tasks")
    .select("id, section_id, mode, card_id, title, note, due_at")
    .in("section_id", sectionIds)
    .order("due_at");
  if (error) return { rows: [], missing: /ielts_tasks|relation|schema cache|does not exist/i.test(error.message ?? "") };
  return { rows: (data ?? []) as IeltsTask[], missing: false };
}

export type TaskStatus = "on-time" | "late" | "missing" | "open";

/** on-time / late by when the first attempt was saved; missing once the deadline has passed with nothing. */
export function taskStatus(dueAt: string, firstAt: string | null, now = Date.now()): TaskStatus {
  if (firstAt) return new Date(firstAt).getTime() <= new Date(dueAt).getTime() ? "on-time" : "late";
  return new Date(dueAt).getTime() < now ? "missing" : "open";
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  "on-time": "Submitted",
  late: "Late",
  missing: "Missing",
  open: "Not yet",
};

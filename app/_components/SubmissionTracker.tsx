"use client";

import { useState } from "react";
import FeedbackBoard, { StudentBoard, type BoardTask } from "@/app/_components/FeedbackBoard";

/**
 * The Submission tracker in the gradebook: the same submissions, peer
 * reviewers, statuses and marks, tracked either activity by activity or
 * student by student. The teacher switches with one tap.
 */
export default function SubmissionTracker({ tasks }: { tasks: BoardTask[] }) {
  const [by, setBy] = useState<"activity" | "student">("activity");
  return (
    <>
      <div className="row" style={{ marginTop: 12, gap: 10, alignItems: "center" }}>
        <b className="small">Track</b>
        <div className="seg wide" role="group" aria-label="Track submissions">
          <button type="button" aria-pressed={by === "activity"} onClick={() => setBy("activity")}>Per activity</button>
          <button type="button" aria-pressed={by === "student"} onClick={() => setBy("student")}>Per student</button>
        </div>
      </div>
      {by === "activity" ? <FeedbackBoard tasks={tasks} /> : <StudentBoard tasks={tasks} />}
    </>
  );
}

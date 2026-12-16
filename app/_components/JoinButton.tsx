"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/app/_lib/supabase-browser";

/**
 * Enrols the signed-in student in one or more sections. Row-level security
 * allows a student to add herself to any section that is open to new students.
 */
export default function JoinButton({
  sectionId,
  sectionIds,
  studentId,
  next = "/activities",
  label = "Join this class",
}: {
  sectionId?: string;
  sectionIds?: string[];
  studentId: string;
  /** kept for older callers; not needed to enrol */
  courseId?: string;
  /** where to go once joined */
  next?: string;
  label?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ids = sectionIds?.length ? sectionIds : sectionId ? [sectionId] : [];

  async function join() {
    setBusy(true);
    setError(null);
    const supabase = browserClient();
    const { error: e } = await supabase
      .from("enrolments")
      .insert(ids.map((id) => ({ section_id: id, student_id: studentId, status: "active" })));

    if (e) {
      setBusy(false);
      setError(
        e.message.includes("row-level security")
          ? "This class is not accepting new students at the moment."
          : /duplicate|unique/i.test(e.message)
          ? "You are already in this class. Reload the page to continue."
          : e.message
      );
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <>
      <button className="btn gold block" style={{ marginTop: 16 }} onClick={join} disabled={busy || !ids.length}>
        {busy ? "Joining…" : label}
      </button>
      {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}
    </>
  );
}

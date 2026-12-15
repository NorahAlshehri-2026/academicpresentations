"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/app/_lib/supabase-browser";

/** Practice is practice: a student may delete one of their own IELTS attempts. */
export default function IeltsDelete({ attemptId, filePath }: { attemptId: string; filePath: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm("Delete this practice, its recording and its coaching? This cannot be undone.")) return;
    setBusy(true);
    setError(null);
    const supabase = browserClient();
    const { error: e } = await supabase.from("ielts_attempts").delete().eq("id", attemptId);
    if (e) { setBusy(false); setError(e.message); return; }
    if (filePath) await supabase.storage.from("recordings").remove([filePath]);
    router.push("/ielts/attempts");
    router.refresh();
  }

  return (
    <>
      <button className="btn ghost sm" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete this practice"}</button>
      {error && <div className="err" style={{ marginTop: 8 }}>{error}</div>}
    </>
  );
}

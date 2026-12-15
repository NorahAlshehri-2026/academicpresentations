"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/app/_lib/supabase-browser";

/**
 * The teacher listens and adds the one band a script cannot show,
 * pronunciation, plus a comment. The database keeps everything else on the
 * attempt exactly as the student saved it.
 */
export default function IeltsTeacherReview({
  attemptId,
  pron,
  comment,
}: {
  attemptId: string;
  pron: number | null;
  comment: string | null;
}) {
  const router = useRouter();
  const [band, setBand] = useState<string>(pron ? String(pron) : "");
  const [text, setText] = useState(comment ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    setMsg(null);
    const { error: e } = await browserClient()
      .from("ielts_attempts")
      .update({ teacher_pron: band ? Number(band) : null, teacher_comment: text.trim().slice(0, 2000) || null })
      .eq("id", attemptId);
    setBusy(false);
    if (e) { setError(e.message); return; }
    setMsg("Saved. The student sees it on this page.");
    router.refresh();
  }

  return (
    <div className="card">
      <div className="spread">
        <h3>Teacher review</h3>
        <span className="pill">Pronunciation</span>
      </div>
      <p className="tiny muted" style={{ marginTop: 2 }}>
        Listen to the recording and give the pronunciation band. It is added to the coach&rsquo;s three bands to make the overall band.
      </p>
      <div className="pron-pick" role="radiogroup" aria-label="Pronunciation band">
        {[4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={band === String(n)}
            className={band === String(n) ? "on" : ""}
            onClick={() => setBand(band === String(n) ? "" : String(n))}
          >
            {n}
          </button>
        ))}
      </div>
      <label className="fld" htmlFor={`tc-${attemptId}`}>Comment for the student (optional)</label>
      <textarea id={`tc-${attemptId}`} value={text} onChange={(e) => setText(e.target.value)} style={{ minHeight: 80 }}
        placeholder="e.g. Clear overall. Work on word stress in longer words: deVELopment, enVIronment." />
      <button className="btn block" style={{ marginTop: 10 }} onClick={save} disabled={busy}>
        {busy ? "Saving…" : "Save review"}
      </button>
      {msg && <div className="note" style={{ marginTop: 10 }}>{msg}</div>}
      {error && <div className="err" style={{ marginTop: 10 }}>{error}</div>}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const ASSISTANTS: [string, string][] = [
  ["Claude", "https://claude.ai/new"],
  ["ChatGPT", "https://chatgpt.com/"],
  ["Gemini", "https://gemini.google.com/app"],
];

/**
 * The IELTS coach panel on a saved practice. Free by default: the site
 * writes the coaching request, the student pastes it into any free AI
 * assistant and pastes the answer back. When the academy has switched on
 * instant coaching, one tap does it all.
 */
export default function IeltsCoach({ attemptId, auto = false, canAsk = true }: { attemptId: string; auto?: boolean; canAsk?: boolean }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function write() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/ielts/feedback?attemptId=${encodeURIComponent(attemptId)}`);
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(body.error ?? "The coach could not prepare your request."); return; }
    setPrompt(body.prompt);
  }

  async function copy() {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Copying was blocked. Select the text in the box and copy it by hand.");
    }
  }

  async function send(extra: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/ielts/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attemptId, ...extra }),
    });
    const out = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(out.error ?? "The coaching could not be saved."); return; }
    router.refresh();
  }

  return (
    <div className="coach-panel">
      <div className="coach-header">
        <span className="coach-icon">🎯</span>
        <div>
          <h3 className="coach-title">IELTS coach · target band 8–9</h3>
          <p className="tiny muted">Band estimates for fluency, vocabulary and grammar, and exactly what to change to reach band 8 and 9.</p>
        </div>
      </div>

      {!canAsk ? (
        <div className="coach-note">Only the student can ask the coach about this practice.</div>
      ) : !prompt ? (
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn coach-btn" onClick={write} disabled={busy} style={{ flex: 1 }}>
            {busy ? "Preparing…" : "🎯 Get coaching (free)"}
          </button>
          {auto && (
            <button className="btn ghost" onClick={() => send({})} disabled={busy}>
              {busy ? "Coaching…" : "⚡ Instant coaching"}
            </button>
          )}
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <div className="coach-steps">
            <div className="coach-step">
              <span className="coach-step-num">1</span>
              <div>
                <b>Copy and ask</b>
                <p className="tiny muted">Copy the request and paste it into any free AI assistant. It already contains your script.</p>
              </div>
            </div>
            <textarea readOnly value={prompt} onFocus={(e) => e.currentTarget.select()} className="coach-prompt" />
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              <button type="button" className="btn sm coach-btn" onClick={copy}>{copied ? "✓ Copied" : "Copy request"}</button>
              {ASSISTANTS.map(([name, url]) => (
                <a key={name} className="btn ghost sm" href={url} target="_blank" rel="noopener noreferrer">{name}</a>
              ))}
            </div>
          </div>
          <div className="coach-steps" style={{ marginTop: 14 }}>
            <div className="coach-step">
              <span className="coach-step-num">2</span>
              <div>
                <b>Paste the answer</b>
                <p className="tiny muted">Paste the assistant&rsquo;s whole answer. The studio turns it into your feedback page.</p>
              </div>
            </div>
            <textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Paste the AI answer here — it starts with { …" className="coach-reply" />
            <button className="btn coach-btn block" onClick={() => send({ reply })} disabled={busy || !reply.trim()}>
              {busy ? "Saving…" : "💾 Save my coaching"}
            </button>
          </div>
        </div>
      )}

      {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}
    </div>
  );
}

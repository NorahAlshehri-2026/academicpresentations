"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const ASSISTANTS: [string, string][] = [
  ["Claude", "https://claude.ai/new"],
  ["ChatGPT", "https://chatgpt.com/"],
  ["Gemini", "https://gemini.google.com/app"],
];

/**
 * AI Coach panel: available right after a recording is made (no longer gated
 * behind peer feedback). Styled as a coaching conversation rather than a
 * mechanical step.
 *
 * The free way (default): the site writes a coaching request, the student
 * pastes it into any free AI assistant, then pastes the reply back.
 *
 * The automatic way (optional): one tap when AI_FEEDBACK_AUTO=on and an API
 * key is set.
 */
export default function AiFeedbackButton({
  submissionId,
  hasPeer,
  hasAi,
  hasTranscript,
  auto = false,
}: {
  submissionId: string;
  hasPeer: boolean;
  hasAi: boolean;
  hasTranscript: boolean;
  auto?: boolean;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (hasAi) return null;

  // Coach is available as soon as there is a transcript — no peer gate
  const ready = hasTranscript;

  async function write() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/ai-feedback?submissionId=${encodeURIComponent(submissionId)}`);
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(body.error ?? "The coach could not prepare your feedback.");
      return;
    }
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

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/ai-feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId, ...body }),
    });
    const out = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(out.error ?? "The coaching feedback could not be saved.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="coach-panel">
      <div className="coach-header">
        <span className="coach-icon">🎯</span>
        <div>
          <h3 className="coach-title">AI Coach</h3>
          <p className="tiny muted">Your personal speaking coach — available after every recording</p>
        </div>
      </div>

      {!hasTranscript ? (
        <div className="coach-note">
          <span className="coach-icon-sm">🎙️</span>
          There is no transcript on this attempt yet, so the coach has nothing to work from.
        </div>
      ) : null}

      {!prompt ? (
        <div style={{ marginTop: 12 }}>
          <p className="small" style={{ marginBottom: 10 }}>
            The coach analyses your transcript, timing and{hasPeer ? " classmate feedback" : " lesson objectives"} to give you
            targeted advice on what to improve in your next attempt.
          </p>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn coach-btn" onClick={write} disabled={busy || !ready} style={{ flex: 1 }}>
              {busy ? "Preparing…" : "🎯 Get coaching"}
            </button>
            {auto && (
              <button className="btn ghost" onClick={() => send({})} disabled={busy || !ready}>
                ⚡ Instant coaching
              </button>
            )}
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <div className="coach-steps">
            <div className="coach-step">
              <span className="coach-step-num">1</span>
              <div>
                <b>Copy and ask</b>
                <p className="tiny muted">Copy the coaching request below and paste it into any free AI assistant.</p>
              </div>
            </div>
            <textarea readOnly value={prompt} onFocus={(e) => e.currentTarget.select()} className="coach-prompt" />
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              <button type="button" className="btn sm coach-btn" onClick={copy}>
                {copied ? "✓ Copied" : "Copy request"}
              </button>
              {ASSISTANTS.map(([name, url]) => (
                <a key={name} className="btn ghost sm" href={url} target="_blank" rel="noopener noreferrer">
                  {name}
                </a>
              ))}
            </div>
          </div>

          <div className="coach-steps" style={{ marginTop: 14 }}>
            <div className="coach-step">
              <span className="coach-step-num">2</span>
              <div>
                <b>Paste the coaching</b>
                <p className="tiny muted">Paste the assistant&rsquo;s full answer below to save it with your recording.</p>
              </div>
            </div>
            <textarea
              id={`ai-${submissionId}`}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder='Paste the AI answer here — it starts with { …'
              className="coach-reply"
            />
            <button className="btn coach-btn block" onClick={() => send({ reply })} disabled={busy || !reply.trim()}>
              {busy ? "Saving…" : "💾 Save coaching feedback"}
            </button>
          </div>
        </div>
      )}

      {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}
    </div>
  );
}

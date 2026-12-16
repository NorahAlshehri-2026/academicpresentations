"use client";

import { useState } from "react";

/**
 * For a teacher: makes a one-time password reset link for one student, with
 * buttons to copy it or send it on WhatsApp. Making a new link cancels any
 * earlier one for that student.
 */
export default function ResetLinkButton({ sectionId, studentId }: { sectionId: string; studentId: string }) {
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ link: string; name: string; email: string; hours: number } | null>(null);
  const [copied, setCopied] = useState(false);

  async function make() {
    if (!window.confirm("Make a password reset link for this student? It cancels any earlier reset link.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sections/${sectionId}/reset-link`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ studentId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) window.alert(data?.error ?? "The link could not be made.");
      else setOut(data);
    } catch {
      window.alert("The connection failed. Please try again.");
    }
    setBusy(false);
  }

  if (!out) {
    return (
      <button type="button" className="btn ghost sm" onClick={make} disabled={busy}>
        {busy ? "…" : "Reset password"}
      </button>
    );
  }

  const first = (out.name ?? "").split(/\s+/)[0] || "";
  const message =
    `Hello ${first}, here is a link to choose a new password for the academy ` +
    `(${out.email}). It works once and expires in ${Math.round(out.hours / 24)} days:\n${out.link}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this message:", message);
    }
  }

  return (
    <span className="row" style={{ gap: 6 }}>
      <button type="button" className="btn sm act k-copy" onClick={copy}>
        {copied ? "Copied" : "Copy reset link"}
      </button>
      <a
        className="btn sm act k-whatsapp"
        target="_blank"
        rel="noopener noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
      >
        WhatsApp
      </a>
    </span>
  );
}

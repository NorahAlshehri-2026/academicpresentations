"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"sent" | "emailOff" | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/forgot", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(out?.error ?? "Something went wrong. Please try again.");
      } else {
        setDone(out?.emailOff ? "emailOff" : "sent");
      }
    } catch {
      setError("The site could not be reached. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div style={{ maxWidth: 420, margin: "40px auto" }}>
      <div className="card">
        <h3>Forgot your password?</h3>

        {done === "sent" && (
          <>
            <div className="note" style={{ marginTop: 12 }}>
              If <b>{email}</b> has an account, a link to choose a new password is on its way. Check
              your inbox and your spam or junk folder. The link expires in 2 hours.
            </div>
            <p className="small muted" style={{ marginTop: 12 }}>
              Nothing arrived after a few minutes? Ask your teacher for a reset link: they can make one
              for you from the class page.
            </p>
          </>
        )}

        {done === "emailOff" && (
          <div className="note" style={{ marginTop: 12 }}>
            Ask your teacher for a password reset link. They can make one for you from the class page
            and send it to you on WhatsApp.
          </div>
        )}

        {!done && (
          <form onSubmit={submit}>
            <p className="small muted">
              Enter the email you joined with, and we will send you a link to choose a new password.
            </p>
            <label className="fld" htmlFor="fe">Email</label>
            <input
              id="fe"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
            {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}
            <button className="btn block" style={{ marginTop: 16 }} disabled={busy}>
              {busy ? "Sending…" : "Send me a reset link"}
            </button>
          </form>
        )}

        <p className="tiny muted center" style={{ marginTop: 14 }}>
          <Link href="/login">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/app/_lib/supabase-browser";

/** Sets a new password from a reset link, then signs the person in. */
export default function ResetForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Please choose a password of at least 8 characters.");
    if (password !== again) return setError("The two passwords do not match.");

    setBusy(true);
    let out: any = {};
    try {
      const res = await fetch("/api/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      out = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBusy(false);
        return setError(out?.error ?? "Something went wrong. Please try again.");
      }
    } catch {
      setBusy(false);
      return setError("The connection failed. Please try again.");
    }

    const supabase = browserClient();
    await supabase.auth.signOut().catch(() => undefined); // in case someone else was signed in on this device
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: out.email || email, password });
    if (signInError) {
      router.push("/login");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <form onSubmit={submit}>
      <label className="fld" htmlFor="rp">New password</label>
      <input
        id="rp"
        type={show ? "text" : "password"}
        required
        minLength={8}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="new-password"
      />
      <label className="fld" htmlFor="ra">Type it again</label>
      <input
        id="ra"
        type={show ? "text" : "password"}
        required
        minLength={8}
        value={again}
        onChange={(e) => setAgain(e.target.value)}
        autoComplete="new-password"
      />
      <label className="tiny muted" style={{ display: "flex", gap: 7, marginTop: 7, alignItems: "center" }}>
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} style={{ width: "auto", margin: 0 }} />
        Show password
      </label>
      <p className="tiny muted" style={{ marginTop: 6 }}>At least 8 characters.</p>

      {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}

      <button className="btn gold block" style={{ marginTop: 16 }} disabled={busy}>
        {busy ? "Saving…" : "Save and sign in"}
      </button>
    </form>
  );
}

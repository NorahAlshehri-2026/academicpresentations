"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/app/_lib/supabase-browser";

/**
 * One tap switches automatic deadline reminders on or off for a class.
 * When on, students who have not recorded an activity are emailed about
 * 48 hours and about 24 hours before its deadline.
 */
export default function RemindersSwitch({
  sectionId,
  enabled,
  canEdit,
  missing,
  emailReady,
  sent,
}: {
  sectionId: string;
  enabled: boolean;
  canEdit: boolean;
  /** REMINDERS-2026-11.sql has not been run yet */
  missing: boolean;
  /** the email service is set up in Vercel */
  emailReady: boolean;
  /** reminders emailed so far in this class */
  sent: number;
}) {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    const next = !on;
    const { error: e } = await browserClient()
      .from("reminder_settings")
      .upsert({ section_id: sectionId, enabled: next, updated_at: new Date().toISOString() });
    if (e) setError("That could not be saved. Reload the page and try again.");
    else setOn(next);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className={`rem-box ${on ? "on" : ""}`}>
      <div className="rem-text">
        <b>Automatic reminders</b>
        <span className="tiny muted">
          Emails students who have not submitted, 48 hours and 24 hours before each deadline.
          {sent > 0 && ` ${sent} sent so far.`}
        </span>
        {missing && (
          <span className="tiny rem-warn">Not switched on yet: run REMINDERS-2026-11.sql in Supabase first.</span>
        )}
        {!missing && on && !emailReady && (
          <span className="tiny rem-warn">
            Emails are not going out yet: add RESEND_API_KEY, REMINDER_FROM and CRON_SECRET in Vercel. Students still
            see the reminder on their Home page.
          </span>
        )}
        {error && <span className="tiny rem-warn">{error}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Automatic reminders"
        className="rem-switch"
        disabled={busy || missing || !canEdit}
        onClick={toggle}
      >
        <span className="rem-knob" />
        <span className="rem-state">{on ? "On" : "Off"}</span>
      </button>
    </div>
  );
}

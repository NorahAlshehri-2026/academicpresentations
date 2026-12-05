"use client";

import { useEffect, useState } from "react";

type Props = {
  message: string;
  newBadge?: { icon: string; name: string } | null;
};

/**
 * A brief celebration card shown after a student saves a recording.
 * Fades in and can be dismissed by the student.
 */
export default function SaveCelebration({ message, newBadge }: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // small delay so it animates in
    const t = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      className={`save-celebration ${visible ? "show" : ""}`}
      role="status"
      aria-live="polite"
    >
      <p className="save-celebration-msg">{message}</p>
      {newBadge && (
        <div className="save-celebration-badge">
          <span className="badge-icon">{newBadge.icon}</span>
          <span className="small"><b>New badge:</b> {newBadge.name}</span>
        </div>
      )}
      <button className="btn ghost sm" onClick={() => setVisible(false)} style={{ marginTop: 8 }}>
        Got it
      </button>
    </div>
  );
}

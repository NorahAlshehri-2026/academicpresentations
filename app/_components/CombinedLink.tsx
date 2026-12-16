"use client";

import { useEffect, useMemo, useState } from "react";
import { joinPath } from "@/app/_lib/join-codes";

/**
 * One link that puts a student into a class on each of several courses, e.g.
 * Foundations of Academic Presentations and IELTS Speaking Practice. The
 * teacher picks a class (or "none") for each course; the link carries those
 * classes' codes. Students already in one of the classes just join the rest.
 */

type Option = {
  code: string;
  courseId: string;
  courseTitle: string;
  number: string;
  term: string;
  open: boolean;
};

export default function CombinedLink({ options, teacherName }: { options: Option[]; teacherName: string }) {
  const courses = useMemo(() => {
    const map = new Map<string, { title: string; items: Option[] }>();
    for (const o of options) {
      if (!map.has(o.courseId)) map.set(o.courseId, { title: o.courseTitle, items: [] });
      map.get(o.courseId)!.items.push(o);
    }
    return Array.from(map.entries()).map(([id, v]) => ({ id, ...v }));
  }, [options]);

  // start with the first open class of each course
  const [picked, setPicked] = useState<Record<string, string>>(() =>
    Object.fromEntries(courses.map((c) => [c.id, c.items.find((i) => i.open)?.code ?? ""]))
  );
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState<"link" | "message" | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);

  const chosen = courses
    .map((c) => c.items.find((i) => i.code === picked[c.id]))
    .filter(Boolean) as Option[];
  const path = joinPath(chosen.map((o) => o.code));
  const url = `${origin}${path}`;
  const closed = chosen.filter((o) => !o.open);

  const message =
    `Join your English courses here:\n${url}\n\n` +
    chosen.map((o) => `• ${o.courseTitle} (section ${o.number})`).join("\n") +
    `\n\nOpen the link on your phone or laptop. New students: enter your name and university email ` +
    `and choose a password. Already have an account? Sign in and tap Join.\n\n${teacherName}`;

  async function copy(what: "link" | "message") {
    try {
      await navigator.clipboard.writeText(what === "link" ? url : message);
    } catch {
      setError("Copying was blocked. Select the text and copy it by hand.");
      return;
    }
    setError(null);
    setCopied(what);
    setTimeout(() => setCopied(null), 1800);
  }

  if (courses.length < 2) return null;

  return (
    <div className="card">
      <h3>Combined link</h3>
      <p className="small muted" style={{ marginTop: 6 }}>
        One link that puts a student in a class on each course. Students already in one of them only
        join the others.
      </p>

      {courses.map((c) => (
        <div key={c.id} style={{ marginTop: 10 }}>
          <label className="fld">{c.title}</label>
          <select value={picked[c.id] ?? ""} onChange={(e) => setPicked({ ...picked, [c.id]: e.target.value })}>
            <option value="">Not included</option>
            {c.items.map((i) => (
              <option key={i.code} value={i.code}>
                {i.number} · {i.term}
                {i.open ? "" : " (closed)"}
              </option>
            ))}
          </select>
        </div>
      ))}

      {chosen.length >= 1 && (
        <>
          <input
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            style={{ marginTop: 12, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13 }}
          />
          <div className="row" style={{ marginTop: 8 }}>
            <button type="button" className="btn sm act k-copy" onClick={() => copy("link")}>
              {copied === "link" ? "Copied" : "Copy link"}
            </button>
            <button type="button" className="btn sm act k-announce" onClick={() => copy("message")}>
              {copied === "message" ? "Copied" : "Copy announcement"}
            </button>
            <a
              className="btn sm act k-whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            >
              WhatsApp
            </a>
          </div>
        </>
      )}

      {closed.length > 0 && (
        <div className="err" style={{ marginTop: 10 }}>
          {closed.map((o) => `${o.courseTitle} · ${o.number}`).join(", ")} is closed to new students, so
          this link will not work until you reopen it.
        </div>
      )}
      {error && <div className="err" style={{ marginTop: 10 }}>{error}</div>}
    </div>
  );
}

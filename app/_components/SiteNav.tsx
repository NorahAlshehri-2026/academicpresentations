"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/app/_lib/types";

/**
 * Each tab carries its own colour by what it is for (see .sitenav [data-tone]
 * in globals.css):
 *   home      white      the start page
 *   guide     sky blue   help
 *   learn     cyan       reading: units, coursebook, courses
 *   practice  orange     speaking activities
 *   record    violet     my recordings
 *   share     pink       shared with me
 *   assess    yellow     the rubric
 *   teach     periwinkle my classes
 *   media     rose       recorded lectures (staff only)
 *   admin     coral      academy administration
 *   progress  green      my progress (an action item, always filled)
 *   ielts     lime       IELTS Speaking Studio
 */
type Tone = "home" | "guide" | "learn" | "practice" | "record" | "share" | "assess" | "teach" | "media" | "admin" | "progress" | "ielts";
type Item = [href: string, label: string, tone: Tone, cta?: boolean];

/**
 * The header links, laid out like the original practice studio:
 * Home · Guide · Units · Coursebook · Activities · Games · My recordings · Shared with me · Rubric · My progress.
 * Staff get the same course pages (as a student preview) plus their own:
 * My classes and Recorded lectures. Recorded lectures is never in the student list,
 * and no student page links to it.
 *
 * IELTS Speaking: a student in an IELTS class gets an "IELTS Speaking" tab;
 * a student whose only class is IELTS gets the IELTS tabs alone. Staff
 * always see the tab, to preview it.
 */
export default function SiteNav({
  role,
  isOwner,
  ielts = "none",
}: {
  role: Role | null;
  isOwner?: boolean;
  ielts?: "none" | "also" | "only";
}) {
  const path = usePathname() ?? "/";

  let items: Item[];
  if (!role) {
    items = [["/", "Home", "home"], ["/guide", "Guide", "guide"], ["/courses", "Courses", "learn"], ["/rubric", "Rubric", "assess"]];
  } else if (role === "student" && ielts === "only") {
    items = [
      ["/", "Home", "home"],
      ["/guide", "Guide", "guide"],
      ["/ielts", "IELTS Speaking", "ielts"],
      ["/ielts/attempts", "My practice", "record"],
      ["/ielts/practice?mode=drill", "Quick drill", "progress", true],
    ];
  } else if (role === "student") {
    items = [
      ["/", "Home", "home"],
      ["/guide", "Guide", "guide"],
      ["/units", "Units", "learn"],
      ["/coursebook", "Coursebook", "learn"],
      ["/activities", "Activities", "practice"],
      ["/games", "Games", "practice"],
      ["/recordings", "My recordings", "record"],
      ["/shared", "Shared with me", "share"],
      ["/rubric", "Rubric", "assess"],
      ["/progress", "My progress", "progress", true],
    ];
    if (ielts === "also") items.splice(6, 0, ["/ielts", "IELTS Speaking", "ielts"]);
  } else {
    items = [
      ["/", "Home", "home"],
      ["/guide", "Guide", "guide"],
      ["/units", "Units", "learn"],
      ["/coursebook", "Coursebook", "learn"],
      ["/activities", "Activities", "practice"],
      ["/games", "Games", "practice"],
      ["/teach", "My classes", "teach"],
      ["/videos", "Recorded lectures", "media"],
      ["/ielts", "IELTS Speaking", "ielts"],
    ];
    if (role === "admin") items.push(["/admin", isOwner ? "Admin" : "Academy", "admin"]);
    items.push(["/rubric", "Rubric", "assess"]);
  }

  const current = (href: string) =>
    href === "/"
      ? path === "/"
      : href.startsWith("/ielts")
      ? href === "/ielts"
        ? path === "/ielts" || path.startsWith("/ielts/practice") || (ielts !== "only" && path.startsWith("/ielts/"))
        : href === "/ielts/attempts" && path.startsWith("/ielts/attempts")
      : path === href ||
        path.startsWith(href + "/") ||
        (href === "/activities" && path.startsWith("/learn/")) ||
        (href === "/shared" && path.startsWith("/review/") && role === "student") ||
        (href === "/teach" && path.startsWith("/review/") && role !== "student");

  return (
    <nav className="sitenav">
      {items.map(([href, label, tone, cta]) => (
        <Link
          key={href}
          href={href}
          data-tone={tone}
          className={cta ? "cta" : undefined}
          aria-current={current(href) ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
      {role ? (
        <form action="/auth/signout" method="post">
          <button type="submit" className="cta-out">Sign out</button>
        </form>
      ) : (
        <Link href="/login" className="cta" data-tone="progress">Sign in</Link>
      )}
    </nav>
  );
}

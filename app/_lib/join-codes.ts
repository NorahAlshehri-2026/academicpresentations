/**
 * Class links can carry more than one class code, so a single link can put a
 * student into a class on each of several courses at once:
 *
 *     /join/B5C0B534            one class
 *     /join/B5C0B534+1E6B811C   two classes (e.g. Presentations and IELTS)
 *
 * "+" is the separator the site writes; "," "~" and spaces are also accepted in
 * case an app rewrites the link. Codes are upper-cased and de-duplicated, and a
 * link may carry at most MAX_CODES of them.
 */

export const MAX_CODES = 4;
export const CODE_SEPARATOR = "+";

export function parseCodes(raw: string | string[] | null | undefined): string[] {
  const text = Array.isArray(raw) ? raw.join(CODE_SEPARATOR) : String(raw ?? "");
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    // leave it as it came
  }
  const codes = decoded
    .split(/[+,~\s]+/)
    .map((c) => c.trim().toUpperCase())
    .filter((c) => /^[A-Z0-9-]{3,40}$/.test(c));
  return Array.from(new Set(codes)).slice(0, MAX_CODES);
}

export function joinPath(codes: string[]): string {
  return `/join/${codes.join(CODE_SEPARATOR)}`;
}

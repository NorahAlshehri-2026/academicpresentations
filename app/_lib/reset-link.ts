import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { adminClient } from "./supabase";

/**
 * One-time "reset your password" links, for anyone who has forgotten theirs.
 *
 * Made the same way as the welcome links in setup-link.ts: the URL carries the
 * account id and a secret, and only a hash of the secret is kept, in the
 * account's app_metadata (which users cannot change), with an expiry. Using
 * the link clears it, so it works once, and making a new one replaces the old.
 *
 * Kept under its own key ("reset") so a reset never makes an account look as
 * if its owner has not set a password yet.
 */

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export type ResetState = { h: string; exp: number; at: number };

/** Hours a link lasts: a short time for an emailed link, longer for one a teacher passes on. */
export const EMAIL_HOURS = 2;
export const TEACHER_HOURS = 72;

export async function issueResetToken(userId: string, hours: number): Promise<string> {
  const secret = randomBytes(24).toString("hex");
  const now = Date.now();
  const reset: ResetState = { h: sha(secret), exp: now + hours * 3600000, at: now };
  const { error } = await adminClient().auth.admin.updateUserById(userId, { app_metadata: { reset } });
  if (error) throw error;
  return `${userId}.${secret}`;
}

/** When the last reset link for this account was made, if any (ms since epoch). */
export const lastResetAt = (appMetadata: any): number => Number(appMetadata?.reset?.at ?? 0);

export async function checkResetToken(token: string) {
  const m = /^([0-9a-f-]{36})\.([0-9a-f]{48})$/.exec(token ?? "");
  if (!m) return { ok: false as const, reason: "invalid" as const };
  const [, userId, secret] = m;

  const { data, error } = await adminClient().auth.admin.getUserById(userId);
  const user = data?.user;
  if (error || !user) return { ok: false as const, reason: "invalid" as const };

  const reset = (user.app_metadata as any)?.reset as ResetState | undefined;
  if (!reset?.h) return { ok: false as const, reason: "used" as const };

  const a = Buffer.from(sha(secret), "hex");
  const b = Buffer.from(String(reset.h), "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false as const, reason: "invalid" as const };
  if (Date.now() > Number(reset.exp)) return { ok: false as const, reason: "expired" as const };

  return { ok: true as const, user };
}

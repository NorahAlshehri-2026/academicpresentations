import { NextResponse } from "next/server";
import { adminClient } from "@/app/_lib/supabase";
import { checkResetToken } from "@/app/_lib/reset-link";

const MIN_PASSWORD = 8;

/**
 * Redeems a one-time reset link: sets the new password and clears the link.
 * Returns the email so the page can sign the person straight in.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const token = String(body?.token ?? "");
  const password = String(body?.password ?? "");

  if (password.length < MIN_PASSWORD) {
    return NextResponse.json({ error: `Please choose a password of at least ${MIN_PASSWORD} characters.` }, { status: 400 });
  }

  let check;
  try {
    check = await checkResetToken(token);
  } catch {
    return NextResponse.json({ error: "The link could not be checked just now. Please try again." }, { status: 502 });
  }
  if (!check.ok) {
    const msg =
      check.reason === "used"
        ? "This link has already been used. Sign in with your new password, or ask for another link."
        : check.reason === "expired"
          ? "This link has expired. Ask for a new one."
          : "This link is not valid. Ask for a new one.";
    return NextResponse.json({ error: msg }, { status: 410 });
  }

  // also clears a pending welcome link: choosing a password here finishes setup too
  const { error } = await adminClient().auth.admin.updateUserById(check.user.id, {
    password,
    app_metadata: { reset: null, setup: null },
  });
  if (error) {
    console.error("reset: set password", error);
    return NextResponse.json({ error: "Your password could not be saved. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, email: check.user.email });
}

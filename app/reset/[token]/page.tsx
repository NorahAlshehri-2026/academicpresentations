import Link from "next/link";
import { checkResetToken } from "@/app/_lib/reset-link";
import ResetForm from "@/app/_components/ResetForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset password · Academic Presentations" };

const card = { maxWidth: 460, margin: "40px auto" } as const;

/** A one-time reset link, from the "Forgot your password?" email or from a teacher. */
export default async function ResetPage({ params }: { params: { token: string } }) {
  const token = decodeURIComponent(params.token);
  let check: Awaited<ReturnType<typeof checkResetToken>>;
  try {
    check = await checkResetToken(token);
  } catch {
    return (
      <div className="card" style={card}>
        <h3>This link cannot be checked right now</h3>
        <p className="small muted">Please try again in a moment.</p>
      </div>
    );
  }

  if (!check.ok) {
    return (
      <div className="card" style={card}>
        <h3>
          {check.reason === "used"
            ? "This link has already been used"
            : check.reason === "expired"
              ? "This link has expired"
              : "This link does not work"}
        </h3>
        <p className="small muted">
          Ask for a new link below, or ask your teacher to make one for you.
        </p>
        <Link className="btn gold block" style={{ marginTop: 12 }} href="/forgot">
          Get a new link
        </Link>
        <p className="tiny muted center" style={{ marginTop: 10 }}>
          <Link href="/login">Back to sign in</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="card" style={card}>
      <span className="pill">Reset password</span>
      <h3 style={{ marginTop: 10 }}>Choose a new password</h3>
      <p className="small muted">For {check.user.email}</p>
      <ResetForm token={token} email={check.user.email ?? ""} />
    </div>
  );
}

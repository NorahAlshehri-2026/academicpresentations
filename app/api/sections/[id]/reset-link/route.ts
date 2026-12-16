import { NextResponse } from "next/server";
import { adminClient, currentProfile } from "@/app/_lib/supabase";
import { issueResetToken, TEACHER_HOURS } from "@/app/_lib/reset-link";

/**
 * Makes a one-time password reset link for a student in a class, for the
 * teacher to pass on (WhatsApp, in class). Only the class's teacher or an
 * administrator may do this, and only for a student enrolled in that class;
 * the checks are made here because the write uses the service role.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const profile = await currentProfile();
  if (!profile) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (profile.role === "student") return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const body = await request.json().catch(() => null);
  const studentId = String(body?.studentId ?? "");
  if (!/^[0-9a-f-]{36}$/.test(studentId)) return NextResponse.json({ error: "No student given." }, { status: 400 });

  let admin;
  try {
    admin = adminClient();
  } catch {
    return NextResponse.json({ error: "The site is missing its service key." }, { status: 503 });
  }

  const { data: section } = await admin.from("sections").select("id, teacher_id").eq("id", params.id).maybeSingle();
  if (!section) return NextResponse.json({ error: "Class not found." }, { status: 404 });
  if (section.teacher_id !== profile.id && profile.role !== "admin") {
    return NextResponse.json({ error: "Only this class's teacher or an administrator can do this." }, { status: 403 });
  }

  const { data: enrolled } = await admin
    .from("enrolments")
    .select("student_id, profiles!inner(role, full_name, email)")
    .eq("section_id", section.id)
    .eq("student_id", studentId)
    .maybeSingle();
  const student = (enrolled as any)?.profiles;
  if (!enrolled || student?.role !== "student") {
    return NextResponse.json({ error: "That student is not in this class." }, { status: 404 });
  }

  try {
    const token = await issueResetToken(studentId, TEACHER_HOURS);
    return NextResponse.json({
      ok: true,
      link: `${new URL(request.url).origin}/reset/${token}`,
      name: student.full_name,
      email: student.email,
      hours: TEACHER_HOURS,
    });
  } catch (e) {
    console.error("reset-link", e);
    return NextResponse.json({ error: "The link could not be made. Please try again." }, { status: 500 });
  }
}

import "server-only";
import { serverClient } from "./supabase";
import { IELTS_SLUG } from "./ielts";

type Enrol = { section_id: string; number: string; term: string; slug: string | null; title: string | null };

/** The classes a person is an active student in, with each class's course. */
export async function myEnrolments(userId: string): Promise<Enrol[]> {
  const { data } = await serverClient()
    .from("enrolments")
    .select("section_id, section:sections(number, term, course:courses(slug, title))")
    .eq("student_id", userId)
    .eq("status", "active");
  return ((data ?? []) as any[]).map((e) => ({
    section_id: e.section_id,
    number: String(e.section?.number ?? ""),
    term: String(e.section?.term ?? ""),
    slug: e.section?.course?.slug ?? null,
    title: e.section?.course?.title ?? null,
  }));
}

/** Which courses a student belongs to: decides their header tabs and their Home page. */
export async function courseMix(userId: string) {
  const all = await myEnrolments(userId);
  const ielts = all.filter((e) => e.slug === IELTS_SLUG);
  const other = all.filter((e) => e.slug !== IELTS_SLUG);
  return {
    ielts: ielts[0] ?? null,
    /** the student's class in another course (the presentations course), if any */
    other: other[0] ?? null,
    hasIelts: ielts.length > 0,
    hasOther: other.length > 0,
    /** a student whose only class is an IELTS class */
    ieltsOnly: ielts.length > 0 && other.length === 0,
  };
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProfile, serverClient, homeFor } from "@/app/_lib/supabase";
import ClassLink from "@/app/_components/ClassLink";
import CombinedLink from "@/app/_components/CombinedLink";
import { IELTS_SLUG } from "@/app/_lib/ielts";

export default async function TeacherDashboard({ searchParams }: { searchParams: { teacher?: string } }) {
  const profile = await currentProfile();
  if (!profile) redirect("/login?next=/teach");
  if (profile.role === "student") redirect(homeFor(profile.role));

  const supabase = serverClient();
  const isAdmin = profile.role === "admin";

  // an administrator can open any teacher's classes and work in them as that teacher would
  const { data: staffRows } = isAdmin
    ? await supabase.from("profiles").select("id, full_name, role").in("role", ["teacher", "admin"]).order("full_name")
    : { data: null };
  const staff = ((staffRows ?? []) as any[]);
  const viewed = isAdmin && searchParams.teacher ? staff.find((p) => p.id === searchParams.teacher) ?? null : null;
  const teacherId = viewed?.id ?? profile.id;
  const teacherName = viewed?.full_name ?? profile.full_name;
  const other = teacherId !== profile.id;

  const { data: sections } = await supabase
    .from("sections")
    .select("id, number, term, invite_code, invites_open, courses(id, title, slug)")
    .eq("teacher_id", teacherId);

  // classes offered in the combined link: an admin can combine any classes,
  // a teacher their own
  const { data: linkable } =
    profile.role === "admin"
      ? await supabase.from("sections").select("number, term, invite_code, invites_open, courses(id, title)")
      : { data: sections };
  const linkOptions = ((linkable as any[]) ?? [])
    .filter((s) => s.courses?.id && s.invite_code)
    .map((s) => ({
      code: s.invite_code as string,
      courseId: s.courses.id as string,
      courseTitle: s.courses.title as string,
      number: s.number as string,
      term: s.term as string,
      open: Boolean(s.invites_open),
    }));

  const { data: totals } = await supabase
    .from("section_totals")
    .select("section_id, student_id, student_name, marked_items, mean_out_of_20, last_marked");

  const { data: courses } = await supabase
    .from("courses")
    .select("id, title, published")
    .eq("owner_id", teacherId);

  // who has actually joined each section, which is not the same as who has
  // been marked — a student can be enrolled with nothing submitted yet
  const { data: enrolled } = await supabase
    .from("enrolments")
    .select("section_id, student_id, profiles!inner(full_name, email)")
    .eq("status", "active");

  return (
    <>
      {isAdmin && staff.length > 1 && (
        <div className="card">
          <div className="spread">
            <h3>{other ? `${teacherName}'s classes` : "Teachers"}</h3>
            <span className="pill">Admin</span>
          </div>
          <p className="tiny muted" style={{ margin: "4px 0 8px" }}>
            Open any teacher&rsquo;s classes to set IELTS tasks and deadlines, listen to students and give feedback.
            Changes you make are recorded under your own name.
          </p>
          <div className="teacher-pick">
            <Link className={`btn sm ${other ? "ghost" : ""}`} href="/teach">My classes</Link>
            {staff.filter((p) => p.id !== profile.id).map((p) => (
              <Link key={p.id} className={`btn sm ${p.id === teacherId ? "" : "ghost"}`} href={`/teach?teacher=${p.id}`}>
                {p.full_name}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="spread">
          <h3>{other ? `Teaching · ${teacherName}` : "Teaching"}</h3>
          {!other && <Link className="btn gold" href="/teach/sections/new">Open a class</Link>}
        </div>
        <p className="small muted" style={{ marginTop: 6 }}>
          {sections?.length
            ? `${sections.length} class${sections.length === 1 ? "" : "es"} running. Each one has its own link to share with its students.`
            : other
              ? `${teacherName} has no classes yet.`
              : "No classes yet. Open one, then share its link with your students."}
        </p>
      </div>

      {!other && <CombinedLink options={linkOptions} teacherName={profile.full_name} />}

      {courses?.length ? (
        <div className="card">
          <h3>My courses</h3>
          <div className="row" style={{ marginTop: 10 }}>
            {courses.map((c: any) => (
              <Link key={c.id} className="btn act k-course" href={`/learn/${c.id}`}>
                {c.title} {c.published ? "" : "· draft"}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {sections?.map((s: any) => {
        const rows = totals?.filter((t: any) => t.section_id === s.id) ?? [];
        const members = enrolled?.filter((e: any) => e.section_id === s.id) ?? [];
        const ielts = s.courses?.slug === IELTS_SLUG;
        return (
          <div className="card" key={s.id}>
            <div className="spread">
              <h3>
                {s.courses?.title} · Section {s.number}
              </h3>
              <span className="tiny muted">{s.term}</span>
            </div>

            <div className="row" style={{ marginTop: 8 }}>
              <span className="pill p-joined">
                {members.length} joined
              </span>
              {!ielts && <span className="pill p-marked">{rows.length} marked</span>}
              <Link
                className="btn sm act k-duplicate"
                href={`/teach/sections/new?course=${s.courses?.id ?? ""}&term=${encodeURIComponent(s.term)}`}
                style={{ marginLeft: "auto" }}
              >
                Duplicate for another section
              </Link>
              <Link className="btn sm act k-preview" href={ielts ? "/ielts" : `/learn/${s.courses?.id ?? ""}`}>
                Student preview
              </Link>
              <Link className="btn sm act k-gradebook" href={`/teach/sections/${s.id}${ielts ? "#tasks" : ""}`}>
                {ielts ? "Tasks & practice tracker" : "Open gradebook"}
              </Link>
            </div>

            <ClassLink
              sectionId={s.id}
              code={s.invite_code}
              open={s.invites_open}
              courseTitle={s.courses?.title ?? "The course"}
              sectionNumber={s.number}
              term={s.term}
              teacherName={teacherName}
            />

            {members.length > 0 && (
              <details style={{ marginTop: 12 }}>
                <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>
                  Who has joined ({members.length})
                </summary>
                <div className="tablewrap" style={{ marginTop: 8 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Email</th>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((m: any) => (
                        <tr key={m.student_id}>
                          <td>{m.profiles?.full_name}</td>
                          <td>{m.profiles?.email}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}

            {rows.length > 0 && (
              <div className="tablewrap" style={{ marginTop: 12 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Marked</th>
                      <th>Mean /20</th>
                      <th>Last</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((t: any) => (
                      <tr key={t.student_id}>
                        <td>{t.student_name}</td>
                        <td>{t.marked_items}</td>
                        <td>{t.mean_out_of_20}</td>
                        <td>{t.last_marked ? new Date(t.last_marked).toLocaleDateString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProfile, serverClient } from "@/app/_lib/supabase";
import { MODE_LABEL, attemptBands, fmtBand, type Mode } from "@/app/_lib/ielts";
import { fmtDate, mmss } from "@/app/_lib/format";

export const metadata = { title: "IELTS Speaking practice record" };

/**
 * A student's own IELTS practice; for teachers, the practice of the students
 * in their IELTS classes (administrators: every class). Access rules in the
 * database decide which rows come back.
 */
export default async function IeltsAttempts({ searchParams }: { searchParams: { section?: string; student?: string } }) {
  const profile = await currentProfile();
  if (!profile) redirect("/login?next=/ielts/attempts");
  const staff = profile.role !== "student";
  const supabase = serverClient();

  let q = supabase
    .from("ielts_attempts")
    .select(
      "id, student_id, section_id, mode, topic, duration_seconds, feedback, teacher_pron, created_at, " +
        "owner:profiles!ielts_attempts_student_id_fkey(full_name), section:sections(number, term)"
    )
    .order("created_at", { ascending: false })
    .limit(300);
  if (!staff) q = q.eq("student_id", profile.id);
  if (staff && searchParams.section) q = q.eq("section_id", searchParams.section);
  if (staff && searchParams.student) q = q.eq("student_id", searchParams.student);

  const { data, error } = await q;
  const rows = (data ?? []) as any[];
  const missing = !!error && /ielts_attempts|relation|schema cache/i.test(error.message);
  const filtered = !!(searchParams.section || searchParams.student);

  return (
    <>
      <div className="row" style={{ marginBottom: 12, justifyContent: "space-between" }}>
        <Link className="btn ghost sm" href={staff && searchParams.section ? `/teach/sections/${searchParams.section}` : "/ielts"}>
          ← {staff && searchParams.section ? "Back to the class" : "IELTS Speaking Studio"}
        </Link>
        {!staff && <Link className="btn sm" href="/ielts/practice?mode=drill">New drill</Link>}
      </div>

      <div className="card">
        <div className="spread">
          <h3>{staff ? (filtered ? "IELTS practice in this class" : "IELTS practice in your classes") : "My IELTS practice"}</h3>
          <span className="pill">{rows.length} practice{rows.length === 1 ? "" : "s"}</span>
        </div>
        <p className="tiny muted" style={{ marginTop: 2 }}>
          Bands are the coach&rsquo;s estimates from the script. P is the teacher&rsquo;s pronunciation band, added after listening.
          {staff ? " Open a practice to listen, read the script and add the pronunciation band." : ""}
        </p>

        {missing ? (
          <div className="err" style={{ marginTop: 10 }}>
            The IELTS Speaking Studio is not switched on in the database yet. Run IELTS-SPEAKING-2026-12.sql in Supabase.
          </div>
        ) : rows.length ? (
          <div className="tablewrap" style={{ marginTop: 10 }}>
            <table style={{ minWidth: staff ? 760 : 620 }}>
              <thead>
                <tr>
                  <th>Date</th>
                  {staff && <th>Student</th>}
                  <th>Practice</th>
                  <th>Time</th>
                  <th title="Overall band">Band</th>
                  <th title="Fluency and coherence">FC</th>
                  <th title="Lexical resource">LR</th>
                  <th title="Grammatical range and accuracy">GRA</th>
                  <th title="Pronunciation (teacher)">P</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const b = attemptBands(a);
                  return (
                    <tr key={a.id}>
                      <td><Link href={`/ielts/attempts/${a.id}`}>{fmtDate(a.created_at)}</Link></td>
                      {staff && (
                        <td>
                          <Link href={`/ielts/attempts?student=${a.student_id}${searchParams.section ? `&section=${searchParams.section}` : ""}`}>
                            {a.owner?.full_name ?? "Student"}
                          </Link>
                        </td>
                      )}
                      <td>
                        <Link href={`/ielts/attempts/${a.id}`}>{MODE_LABEL[a.mode as Mode]}</Link>
                        <div className="tiny muted">{a.topic}</div>
                      </td>
                      <td>{mmss(a.duration_seconds)}</td>
                      <td><b>{a.feedback ? fmtBand(b.overall) : <span className="tiny muted">not coached</span>}</b></td>
                      <td>{fmtBand(b.fc)}</td>
                      <td>{fmtBand(b.lr)}</td>
                      <td>{fmtBand(b.gra)}</td>
                      <td>{b.pr ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="small muted" style={{ marginTop: 10 }}>
            {staff ? "No IELTS practice has been saved in your classes yet." : "Nothing saved yet. Start with a quick drill: it takes three minutes."}
          </p>
        )}
      </div>
    </>
  );
}

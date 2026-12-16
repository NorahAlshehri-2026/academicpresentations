import Link from "next/link";
import { IELTS_SLUG } from "@/app/_lib/ielts";
import { redirect } from "next/navigation";
import { currentProfile, serverClient, adminClient } from "@/app/_lib/supabase";
import { parseCodes, joinPath } from "@/app/_lib/join-codes";
import JoinButton from "@/app/_components/JoinButton";
import JoinSignup from "@/app/_components/JoinSignup";

/**
 * A class link, shareable in an announcement or a WhatsApp message.
 *
 * The link may carry one class code or several (see join-codes.ts), so one
 * link can put a student into a Presentations class and an IELTS class at once.
 *
 * It has to work for a student who has never been here, and for a student who
 * is already signed in to another course. Both cases look the codes up with the
 * service role: the sections table only shows a student the classes she is
 * already in, so a signed-in student looking up a new class with her own
 * permissions would be told the link does not work. The page shows only the
 * course title, the section and the term, and nothing about anyone enrolled.
 */

const card = { maxWidth: 520, margin: "40px auto" } as const;

type Section = {
  id: string;
  number: string;
  term: string;
  invite_code: string;
  invites_open: boolean;
  course_id: string;
  courses: { id: string; title: string; summary: string | null; slug?: string | null } | null;
};

/** where a student lands after joining */
function landing(sections: Section[]): string {
  if (sections.length !== 1) return "/";
  return sections[0].courses?.slug === IELTS_SLUG ? "/ielts" : "/activities";
}

export default async function JoinPage({ params }: { params: { code: string } }) {
  const codes = parseCodes(params.code);
  const profile = await currentProfile();

  let sections: Section[] = [];
  let lookupFailed = false;

  if (codes.length) {
    try {
      const { data, error } = await adminClient()
        .from("sections")
        .select("id, number, term, invite_code, invites_open, course_id, courses(id, title, summary, slug)")
        .in("invite_code", codes);
      if (error) throw error;
      sections = ((data as any[]) ?? []) as Section[];
    } catch {
      lookupFailed = true;
    }
  }

  if (lookupFailed) {
    return (
      <div className="card" style={card}>
        <h3>This link cannot be checked right now</h3>
        <p className="small muted">
          The site is missing the key it needs to check class links. Please tell your teacher, and
          try the link again later.
        </p>
      </div>
    );
  }

  // keep the order the codes appear in the link
  sections.sort((a, b) => codes.indexOf(a.invite_code) - codes.indexOf(b.invite_code));

  if (!sections.length || sections.length < codes.length) {
    return (
      <div className="card" style={card}>
        <h3>That join link does not work</h3>
        <p className="small muted">
          {sections.length
            ? "Part of this link does not match a current class. Ask your teacher for a new link."
            : "The code does not match any class. Ask your teacher for a current link."}
        </p>
      </div>
    );
  }

  const closed = sections.filter((s) => !s.invites_open);
  if (closed.length) {
    return (
      <div className="card" style={card}>
        <h3>{closed.length === sections.length ? "This class is closed to new students" : "One of these classes is closed"}</h3>
        <p className="small muted">
          {closed.map((s) => `${s.courses?.title} · section ${s.number}`).join("; ")}. Ask your
          teacher to reopen it.
        </p>
      </div>
    );
  }

  const path = joinPath(sections.map((s) => s.invite_code));
  const many = sections.length > 1;

  const list = (
    <div style={{ marginTop: 10 }}>
      {sections.map((s) => (
        <div key={s.id} style={{ marginTop: 10 }}>
          <h3 style={{ fontSize: many ? 16 : undefined }}>{s.courses?.title}</h3>
          {!many && <p className="small muted">{s.courses?.summary}</p>}
          <p className="tiny muted" style={{ marginTop: 4 }}>
            Section {s.number} · {s.term}
          </p>
        </div>
      ))}
    </div>
  );

  // already signed in: join whichever of these classes they are not in yet
  if (profile) {
    const supabase = serverClient();
    const { data: mine } = await supabase
      .from("enrolments")
      .select("section_id")
      .eq("student_id", profile.id)
      .in(
        "section_id",
        sections.map((s) => s.id)
      );
    const joined = new Set((mine ?? []).map((m: any) => m.section_id));
    const todo = sections.filter((s) => !joined.has(s.id));

    if (!todo.length) redirect(landing(sections));

    return (
      <div className="card" style={card}>
        <span className="pill">{many ? "Joining classes" : "Joining a class"}</span>
        {list}
        {joined.size > 0 && (
          <p className="tiny muted" style={{ marginTop: 10 }}>
            You are already in {sections.filter((s) => joined.has(s.id)).map((s) => s.courses?.title).join(", ")}.
          </p>
        )}
        <p className="small" style={{ marginTop: 10 }}>
          Signed in as <b>{profile.full_name}</b>.
        </p>
        <JoinButton
          sectionIds={todo.map((s) => s.id)}
          studentId={profile.id}
          next={landing(sections)}
          label={todo.length > 1 ? `Join these ${todo.length} classes` : "Join this class"}
        />
      </div>
    );
  }

  // not signed in: create the account and join in one step
  return (
    <div className="card" style={card}>
      <span className="pill">You have been invited</span>
      {list}

      <div className="note" style={{ margin: "14px 0" }}>
        Set up your account below. It takes a moment, and you will be taken straight into the
        {many ? " courses" : " course"}. Already have an account? Sign in and you will come back
        here to join.
      </div>

      <JoinSignup code={path.slice("/join/".length)} next={landing(sections)} />

      <p className="tiny muted center" style={{ marginTop: 10 }}>
        <Link href="/courses">See what the {many ? "courses cover" : "course covers"} first</Link>
      </p>
    </div>
  );
}

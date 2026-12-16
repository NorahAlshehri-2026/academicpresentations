import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProfile } from "@/app/_lib/supabase";
import { courseMix } from "@/app/_lib/ielts-server";
import { MODE_LABEL, cardById, type Mode } from "@/app/_lib/ielts";
import IeltsSession from "@/app/_components/IeltsSession";
import { serverClient } from "@/app/_lib/supabase";
import { fmtDue } from "@/app/_lib/due";

export const metadata = { title: "IELTS Speaking practice" };

const MODES: Mode[] = ["part1", "part2", "part3", "mock", "drill"];

export default async function IeltsPractice({ searchParams }: { searchParams: { mode?: string; card?: string; task?: string } }) {
  const profile = await currentProfile();
  const query = new URLSearchParams(searchParams as Record<string, string>).toString();
  if (!profile) redirect(`/login?next=${encodeURIComponent(`/ielts/practice${query ? `?${query}` : ""}`)}`);

  const mix = await courseMix(profile.id);

  // a task set by the teacher decides the practice and the topic
  const { data: taskRow } = searchParams.task && mix.ielts
    ? await serverClient()
        .from("ielts_tasks")
        .select("id, section_id, mode, card_id, title, due_at")
        .eq("id", searchParams.task)
        .eq("section_id", mix.ielts.section_id)
        .maybeSingle()
    : { data: null };
  const task = taskRow as any;

  const mode = task ? (task.mode as Mode) : (MODES as string[]).includes(searchParams.mode ?? "") ? (searchParams.mode as Mode) : "drill";
  const card = cardById(task ? task.card_id : searchParams.card)?.id ?? null;

  // a fresh set of questions on every visit; the seed keeps server and browser in step
  const seed = Math.floor(Math.random() * 2 ** 31);

  return (
    <>
      <div className="row" style={{ marginBottom: 12, justifyContent: "space-between" }}>
        <Link className="btn ghost sm" href="/ielts">← IELTS Speaking Studio</Link>
        <span className="pill">{MODE_LABEL[mode]}</span>
      </div>
      {task && (
        <div className="note" style={{ marginBottom: 12 }}>
          Task from your teacher: <b>{task.title}</b> · due {fmtDue(task.due_at)}
        </div>
      )}
      <IeltsSession
        key={seed}
        mode={mode}
        seed={seed}
        cardId={card}
        sectionId={mix.ielts?.section_id ?? null}
        studentId={profile.id}
        taskId={task?.id ?? null}
      />
    </>
  );
}

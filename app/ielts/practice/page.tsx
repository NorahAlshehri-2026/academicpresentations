import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProfile } from "@/app/_lib/supabase";
import { courseMix } from "@/app/_lib/ielts-server";
import { MODE_LABEL, cardById, type Mode } from "@/app/_lib/ielts";
import IeltsSession from "@/app/_components/IeltsSession";

export const metadata = { title: "IELTS Speaking practice" };

const MODES: Mode[] = ["part1", "part2", "part3", "mock", "drill"];

export default async function IeltsPractice({ searchParams }: { searchParams: { mode?: string; card?: string } }) {
  const profile = await currentProfile();
  const query = new URLSearchParams(searchParams as Record<string, string>).toString();
  if (!profile) redirect(`/login?next=${encodeURIComponent(`/ielts/practice${query ? `?${query}` : ""}`)}`);

  const mode = (MODES as string[]).includes(searchParams.mode ?? "") ? (searchParams.mode as Mode) : "drill";
  const card = cardById(searchParams.card)?.id ?? null;
  const mix = await courseMix(profile.id);

  // a fresh set of questions on every visit; the seed keeps server and browser in step
  const seed = Math.floor(Math.random() * 2 ** 31);

  return (
    <>
      <div className="row" style={{ marginBottom: 12, justifyContent: "space-between" }}>
        <Link className="btn ghost sm" href="/ielts">← IELTS Speaking Studio</Link>
        <span className="pill">{MODE_LABEL[mode]}</span>
      </div>
      <IeltsSession
        key={seed}
        mode={mode}
        seed={seed}
        cardId={card}
        sectionId={mix.ielts?.section_id ?? null}
        studentId={profile.id}
      />
    </>
  );
}

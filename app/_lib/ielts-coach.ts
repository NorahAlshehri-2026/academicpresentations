import { BAND_LADDER, MODE_LABEL, paceOf, wordCount, type CoachFeedback, type Item, type Mode } from "./ielts";
import { mmss } from "./format";

/**
 * The AI coach for the IELTS Speaking Studio: the request it sends and the
 * way its reply is read back. Feedback is aimed at band 8 and 9: for each
 * criterion the coach says where the student is now and what is missing for
 * band 8 and for band 9, then gives concrete fixes (grammar, vocabulary,
 * natural idioms, linking) and a band-9 rewrite of the weakest answer.
 */

const MODEL_LENGTH: Record<number, string> = {
  1: "40–60 words",
  2: "200–250 words",
  3: "80–120 words",
};

export function coachPrompt(a: {
  mode: Mode;
  topic: string | null;
  items: Item[];
  notes?: string | null;
  duration_seconds?: number | null;
}): string {
  const pace = paceOf(a.items);
  const script = a.items
    .map((it, i) => {
      const head =
        it.kind === "talk"
          ? `[Part 2 · long turn] Cue card: ${it.card?.title ?? it.prompt}\n  You should say: ${(it.card?.points ?? []).join("; ")}; ${it.card?.explain ?? ""}`
          : `[Part ${it.part}] Q${i + 1}: ${it.prompt}`;
      const meta = `(spoke for ${mmss(it.seconds)}, ${wordCount(it.answer)} words)`;
      return `${head}\nAnswer ${meta}: """${it.answer.trim() || "(no answer recorded)"}"""`;
    })
    .join("\n\n");

  const parts = Array.from(new Set(a.items.map((it) => it.part))).sort();
  const modelLen = parts.map((p) => `Part ${p}: ${MODEL_LENGTH[p]}`).join("; ");

  return `You are an experienced IELTS Speaking examiner trainer. You are coaching a Saudi university student (a preparatory-year student about to start an English-medium degree) who wants band 8 or 9 in IELTS Speaking.

PRACTICE: ${MODE_LABEL[a.mode]}${a.topic ? ` · ${a.topic}` : ""}

HOW THE SCRIPT WAS MADE: speech recognition turned the student's recording into text. It may mishear some words, and it usually leaves out hesitations such as "um" and "er". Judge the speaking, not spelling or punctuation. If a word looks misheard, do not count it as the student's mistake.

TIMING (measured, reliable): ${mmss(pace.secs)} of speaking in total, ${pace.words} words${pace.wpm ? `, about ${pace.wpm} words per minute` : ""}. Very short answers, long silences or answers far below the time allowed are evidence for fluency and topic development.
${a.notes?.trim() ? `\nSTUDENT'S PART 2 PREPARATION NOTES: """${a.notes.trim().slice(0, 1200)}"""\n` : ""}
SCRIPT:
${script.slice(0, 24000)}

WHAT BAND 7, 8 AND 9 SOUND LIKE (paraphrased from the public band descriptors):
Fluency and coherence
  7: ${BAND_LADDER.fc.b7}
  8: ${BAND_LADDER.fc.b8}
  9: ${BAND_LADDER.fc.b9}
Lexical resource
  7: ${BAND_LADDER.lr.b7}
  8: ${BAND_LADDER.lr.b8}
  9: ${BAND_LADDER.lr.b9}
Grammatical range and accuracy
  7: ${BAND_LADDER.gra.b7}
  8: ${BAND_LADDER.gra.b8}
  9: ${BAND_LADDER.gra.b9}
Pronunciation cannot be judged from a script. Do not score it and do not guess; the teacher listens for it.

WHAT TO DO
1. Give a whole-number band from 3 to 9 for fluency and coherence (fc), lexical resource (lr) and grammatical range and accuracy (gra), using only what the script and timing show. Be honest: band 8 and band 9 must be earned. Never raise a band to encourage the student.
2. For each of the three criteria write: "now" — what the student does now, with a short quotation from the script as evidence; "to8" — exactly what is missing for band 8; "to9" — what band 9 would add.
3. grammar: up to 6 real errors or weak structures from the script, each with a corrected or upgraded version and a short reason. Include at least one example of a more complex structure the student could have used (for example a conditional, a relative clause, the passive, a perfect form, or a cleft sentence such as "What I find most useful is…").
4. vocabulary: up to 6 words or phrases the student used that could be more precise, less common or better collocated, each with a band-8 alternative that fits the same sentence.
5. idioms: 3 to 5 natural idiomatic expressions that would fit what THIS student said, each with its meaning and an example sentence built from the student's own answer. Choose expressions an educated speaker really uses in conversation today. Avoid old-fashioned clichés (such as "it's raining cats and dogs"), slang, and anything rude or culturally inappropriate. Examiners reward idioms only when they are accurate and natural.
6. linking: 3 to 5 spoken discourse markers (such as "The thing is…", "Having said that…", "What I mean is…") and where in the student's answers each would help.
7. model: choose the student's weakest answer and rewrite it as a band-9 speaker would say it: natural spoken English, not essay style, keeping the student's own ideas and facts. Length: ${modelLen}.
8. next_focus: the single most useful thing to practise next.

Write in simple, clear English for a B2–C1 learner, and address the student as "you".

Reply with ONLY this JSON and nothing else:
{"bands":{"fc":0,"lr":0,"gra":0},
 "summary":"2-3 sentences: overall level and the biggest gap to band 8",
 "criteria":{
  "fc":{"now":"...","to8":"...","to9":"..."},
  "lr":{"now":"...","to8":"...","to9":"..."},
  "gra":{"now":"...","to8":"...","to9":"..."}},
 "grammar":[{"said":"...","better":"...","why":"..."}],
 "vocabulary":[{"said":"...","better":"...","why":"..."}],
 "idioms":[{"expression":"...","meaning":"...","example":"..."}],
 "linking":[{"marker":"...","use":"..."}],
 "model":{"question":"...","answer":"..."},
 "next_focus":"..."}`;
}

const str = (v: unknown, max = 600) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function band(v: unknown): number | null {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const r = Math.round(n * 2) / 2;
  return r >= 1 && r <= 9 ? r : null;
}

function list<T>(v: unknown, max: number, map: (x: any) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  return v.map(map).filter((x): x is T => !!x).slice(0, max);
}

/** Reads the coach's reply, however an assistant wrapped it. Returns null if it is not usable. */
export function parseCoachReply(text: string): CoachFeedback | null {
  const clean = String(text).replace(/```json/gi, "```").split("```").join(" ");
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start < 0 || end < start) return null;
  let d: any;
  try {
    d = JSON.parse(clean.slice(start, end + 1));
  } catch {
    return null;
  }

  const fc = band(d?.bands?.fc);
  const lr = band(d?.bands?.lr);
  const gra = band(d?.bands?.gra);
  if (fc === null || lr === null || gra === null) return null;

  const crit = (k: string) => ({
    now: str(d?.criteria?.[k]?.now),
    to8: str(d?.criteria?.[k]?.to8),
    to9: str(d?.criteria?.[k]?.to9),
  });

  const pair = (x: any) => {
    const said = str(x?.said, 300);
    const better = str(x?.better, 300);
    return said && better ? { said, better, why: str(x?.why, 300) } : null;
  };

  return {
    bands: { fc, lr, gra },
    summary: str(d?.summary, 800),
    criteria: { fc: crit("fc"), lr: crit("lr"), gra: crit("gra") },
    grammar: list(d?.grammar, 6, pair),
    vocabulary: list(d?.vocabulary, 6, pair),
    idioms: list(d?.idioms, 5, (x) => {
      const expression = str(x?.expression, 120);
      return expression ? { expression, meaning: str(x?.meaning, 300), example: str(x?.example, 400) } : null;
    }),
    linking: list(d?.linking, 5, (x) => {
      const marker = str(x?.marker, 80);
      return marker ? { marker, use: str(x?.use, 300) } : null;
    }),
    model:
      d?.model && str(d.model.answer)
        ? { question: str(d.model.question, 400), answer: str(d.model.answer, 2400) }
        : null,
    next_focus: str(d?.next_focus, 500),
  };
}

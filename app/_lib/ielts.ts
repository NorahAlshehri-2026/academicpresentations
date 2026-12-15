/**
 * IELTS Speaking Studio: how a practice is put together, the timings of
 * each part, and the band helpers. Shared by server pages and the browser.
 * The questions themselves are in ielts-bank.ts.
 *
 * Timings follow the published test format: Part 1 is 4–5 minutes of short
 * questions, Part 2 gives 1 minute to prepare and up to 2 minutes to talk,
 * Part 3 is a 4–5 minute discussion; 11–14 minutes in all.
 */

import { CUE_CARDS, P1_OPENERS, P1_TOPICS, part3Questions, type CueCard, type P1Topic } from "./ielts-bank";
export { CUE_CARDS, P1_OPENERS, P1_TOPICS, part3Questions };
export type { CueCard, P1Topic, Discussion } from "./ielts-bank";

export const IELTS_SLUG = "ielts-speaking";

export type Mode = "part1" | "part2" | "part3" | "mock" | "drill";
export type Part = 1 | 2 | 3;
export type Crit = "fc" | "lr" | "gra" | "pr";

export const MODE_LABEL: Record<Mode, string> = {
  part1: "Part 1 · Interview",
  part2: "Part 2 · Long turn",
  part3: "Part 3 · Discussion",
  mock: "Full mock test",
  drill: "Quick drill",
};

export const CRITERIA: { id: Crit; name: string; short: string; colour: string }[] = [
  { id: "fc", name: "Fluency and coherence", short: "Fluency", colour: "#1d64b0" },
  { id: "lr", name: "Lexical resource", short: "Vocabulary", colour: "#6d43a8" },
  { id: "gra", name: "Grammatical range and accuracy", short: "Grammar", colour: "#b7700d" },
  { id: "pr", name: "Pronunciation", short: "Pronunciation", colour: "#b0306a" },
];

/**
 * What separates band 7, 8 and 9 on each criterion, in plain words.
 * A paraphrase of the public band descriptors for students; it is not the
 * official wording, which is on ielts.org.
 */
export const BAND_LADDER: Record<Crit, { b7: string; b8: string; b9: string }> = {
  fc: {
    b7: "Talks at length without noticeable effort. Some hesitation, repetition or self-correction. Uses linking words and discourse markers flexibly.",
    b8: "Only occasional repetition or self-correction. Pauses are mostly to think about ideas, rarely to find words. Develops each answer coherently.",
    b9: "Rare repetition or self-correction. Any pause is only to plan the next idea. Answers are fully developed, and the linking never draws attention to itself.",
  },
  lr: {
    b7: "Flexible vocabulary across topics. Some less common words and idioms, with some awareness of style and collocation, but some choices are wrong. Paraphrases well.",
    b8: "A wide vocabulary used readily for precise meaning. Skilful use of less common and idiomatic language, with only occasional slips. Paraphrases effectively.",
    b9: "Total flexibility and precision on every topic. Natural idiomatic language throughout.",
  },
  gra: {
    b7: "A range of complex structures used flexibly. Many sentences are error-free, but some errors remain.",
    b8: "A wide range of structures used flexibly. Most sentences are error-free; a few occasional errors.",
    b9: "Structures are precise and accurate at all times, apart from the kind of slip a native speaker makes.",
  },
  pr: {
    b7: "Clear and easy to follow, with good control of stress, rhythm and intonation most of the time.",
    b8: "A wide range of pronunciation features, with natural rhythm, stress and intonation and only occasional lapses. Accent hardly affects understanding.",
    b9: "The full range of features, including connected speech, used with precision. Effortless to understand; accent has no effect.",
  },
};

// ---------------------------------------------------------------------------
// Sessions: what the examiner says and asks, step by step
// ---------------------------------------------------------------------------

export type Step =
  // the examiner speaks; nothing is recorded. `end` marks the closing line of the test,
  // which is said even when a part's time has run out
  | { kind: "say"; part: Part; text: string; end?: boolean }
  | { kind: "prep"; part: 2; card: CueCard; seconds: number } // one minute to make notes
  | { kind: "ask"; part: Part; prompt: string; target: number; max: number; topic: string } // a question and an answer
  | { kind: "talk"; part: 2; card: CueCard; target: number; max: number }; // the long turn

/**
 * The student's own speaking time allowed in each part before the examiner
 * moves on. With the examiner's questions added, Part 1 and Part 3 come to
 * about the published 4–5 minutes. Each part holds more questions than fit,
 * as the real test does: full answers mean fewer questions.
 */
export const PART_CAP: Record<Part, number> = { 1: 240, 2: 180, 3: 270 };

/** How long each practice takes, for the student. */
export const MODE_TIME: Record<Mode, string> = {
  part1: "4–5 minutes",
  part2: "3–4 minutes",
  part3: "4–5 minutes",
  mock: "11–14 minutes",
  drill: "1 question",
};

const pick = <T,>(arr: T[], rnd: () => number) => arr[Math.floor(rnd() * arr.length)];
function shuffled<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A small seeded random, so a session can be rebuilt from its seed. */
export function seeded(seed: number) {
  // mulberry32: well mixed even for seeds that are close together
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const cardById = (id: string | null | undefined) => CUE_CARDS.find((c) => c.id === id) ?? null;

/** Part 1: an opening frame on studies or home town, then two more frames. */
function part1Steps(rnd: () => number): Step[] {
  const opener = pick(P1_OPENERS, rnd);
  const others = shuffled(P1_TOPICS, rnd).slice(0, 2);
  const steps: Step[] = [];
  [opener, ...others].forEach((t, i) => {
    steps.push({
      kind: "say",
      part: 1,
      text: i === 0 ? `In this first part, I'd like to ask you some questions about yourself. ${t.lead}` : t.lead,
    });
    t.questions.forEach((q) => steps.push({ kind: "ask", part: 1, prompt: q, target: 25, max: 40, topic: t.title }));
  });
  return steps;
}

/** Part 2: one minute to prepare, up to two minutes to talk, then the rounding-off questions. */
function part2Steps(card: CueCard): Step[] {
  return [
    {
      kind: "say",
      part: 2,
      text:
        "Now, I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. " +
        "Before you talk, you'll have one minute to think about what you are going to say. You can make some notes if you wish.",
    },
    { kind: "prep", part: 2, card, seconds: 60 },
    {
      kind: "say",
      part: 2,
      text:
        "Remember, you have one to two minutes for this, so don't worry if I stop you. " +
        "I'll tell you when the time is up. Can you start speaking now, please?",
    },
    { kind: "talk", part: 2, card, target: 120, max: 120 },
    { kind: "say", part: 2, text: "Thank you." },
    ...card.followUp.map((q): Step => ({ kind: "ask", part: 2, prompt: q, target: 15, max: 25, topic: card.theme })),
  ];
}

/**
 * Part 3: the card's discussion topics in a random order, each introduced by
 * the examiner and followed by its three to five questions. The examiner
 * gets through one or two topics in the time, more if the answers are short.
 */
function part3Steps(card: CueCard, afterPart2: boolean, rnd: () => number): Step[] {
  const steps: Step[] = [
    {
      kind: "say",
      part: 3,
      text: afterPart2
        ? `We've been talking about ${card.about}, and I'd like to discuss with you one or two more general questions related to this.`
        : `In this part, I'd like to discuss some general questions about ${card.theme.toLowerCase()}.`,
    },
  ];
  shuffled(card.part3, rnd).forEach((d) => {
    steps.push({ kind: "say", part: 3, text: d.lead });
    d.questions.forEach((q) => steps.push({ kind: "ask", part: 3, prompt: q, target: 50, max: 90, topic: card.theme }));
  });
  steps.push({ kind: "say", part: 3, text: "Thank you very much. That is the end of the speaking test.", end: true });
  return steps;
}

export type Session = { mode: Mode; topic: string; steps: Step[]; cardId: string | null };

/** Builds the examiner's script for a practice. `cardId` picks the Part 2/3 topic; otherwise one is chosen. */
export function buildSession(mode: Mode, opts: { seed?: number; cardId?: string | null } = {}): Session {
  const rnd = seeded(opts.seed ?? Date.now());
  const card = cardById(opts.cardId) ?? pick(CUE_CARDS, rnd);

  if (mode === "part1") {
    const steps = part1Steps(rnd);
    const topics = Array.from(new Set(steps.filter((s) => s.kind === "ask").map((s) => (s as any).topic)));
    return { mode, topic: topics.join(", "), steps, cardId: null };
  }
  if (mode === "part2") return { mode, topic: card.title, steps: part2Steps(card), cardId: card.id };
  if (mode === "part3") return { mode, topic: card.theme, steps: part3Steps(card, false, rnd), cardId: card.id };
  if (mode === "mock") {
    return {
      mode,
      topic: card.title,
      steps: [...part1Steps(rnd), ...part2Steps(card), ...part3Steps(card, true, rnd)],
      cardId: card.id,
    };
  }
  // drill: a single question, from Part 3 (longer) or Part 1 (short)
  if (rnd() < 0.55) {
    const q = pick(part3Questions(card), rnd);
    return {
      mode,
      topic: card.theme,
      steps: [{ kind: "ask", part: 3, prompt: q, target: 50, max: 90, topic: card.theme }],
      cardId: card.id,
    };
  }
  const t = pick([...P1_OPENERS, ...P1_TOPICS], rnd);
  const q = pick(t.questions, rnd);
  return { mode, topic: t.title, steps: [{ kind: "ask", part: 1, prompt: q, target: 25, max: 45, topic: t.title }], cardId: null };
}

// ---------------------------------------------------------------------------
// Saved attempts
// ---------------------------------------------------------------------------

/** One question and the student's answer, as saved. */
export type Item = {
  part: Part;
  kind: "ask" | "talk";
  prompt: string;
  answer: string;
  seconds: number;
  card?: { title: string; points: string[]; explain: string } | null;
};

export type CoachFeedback = {
  bands: { fc: number; lr: number; gra: number };
  summary: string;
  criteria: Record<"fc" | "lr" | "gra", { now: string; to8: string; to9: string }>;
  grammar: { said: string; better: string; why: string }[];
  vocabulary: { said: string; better: string; why: string }[];
  idioms: { expression: string; meaning: string; example: string }[];
  linking: { marker: string; use: string }[];
  model: { question: string; answer: string } | null;
  next_focus: string;
};

/** IELTS rounds the mean of the criteria to the nearest half band (x.25 goes up to x.5, x.75 up to the next whole band). */
export function overallBand(bands: (number | null | undefined)[]): number | null {
  const v = bands.filter((b): b is number => typeof b === "number" && b > 0);
  if (!v.length) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const whole = Math.floor(mean);
  const frac = mean - whole;
  return frac < 0.25 ? whole : frac < 0.75 ? whole + 0.5 : whole + 1;
}

export const fmtBand = (b: number | null | undefined) =>
  typeof b === "number" ? (Number.isInteger(b) ? `${b}.0` : String(b)) : "—";

/** The bands an attempt has: the coach's three, and the teacher's pronunciation band if given. */
export function attemptBands(a: { feedback?: any; teacher_pron?: number | null }) {
  const fb = a.feedback as CoachFeedback | null | undefined;
  const fc = fb?.bands?.fc ?? null;
  const lr = fb?.bands?.lr ?? null;
  const gra = fb?.bands?.gra ?? null;
  const pr = a.teacher_pron ?? null;
  const overall = fb ? overallBand(pr ? [fc, lr, gra, pr] : [fc, lr, gra]) : null;
  return { fc, lr, gra, pr, overall, withPron: !!pr };
}

/** Words per minute over the answers that have text. */
export function paceOf(items: Item[]) {
  const words = items.reduce((a, it) => a + (it.answer.trim() ? it.answer.trim().split(/\s+/).length : 0), 0);
  const secs = items.reduce((a, it) => a + (it.seconds || 0), 0);
  return { words, secs, wpm: secs > 5 && words ? Math.round(words / (secs / 60)) : null };
}

export const wordCount = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

/** The whole attempt as one readable script. */
export function scriptText(items: Item[]): string {
  return items
    .map((it) => {
      const q = it.kind === "talk" ? `Part 2 long turn: ${it.card?.title ?? it.prompt}` : `Part ${it.part}: ${it.prompt}`;
      return `${q}\n${it.answer.trim() || "(no answer)"}`;
    })
    .join("\n\n");
}

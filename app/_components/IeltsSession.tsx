"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { browserClient } from "@/app/_lib/supabase-browser";
import { transcribeRangesOnDevice } from "@/app/_lib/transcribe";
import { mmss } from "@/app/_lib/format";
import MediaPlayer from "./MediaPlayer";
import {
  buildSession,
  MODE_LABEL,
  MODE_TIME,
  PART_CAP,
  paceOf,
  scriptText,
  wordCount,
  type CueCard,
  type Item,
  type Mode,
  type Step,
} from "@/app/_lib/ielts";

type Props = {
  mode: Mode;
  seed: number;
  cardId: string | null;
  /** the IELTS class the attempt is saved in; null for staff previewing */
  sectionId: string | null;
  /** the teacher's task this practice is for, if any */
  taskId?: string | null;
  studentId: string;
};

/**
 * iPad, iPhone and Safari cannot share the microphone between the recorder
 * and live speech recognition, so there the answers are transcribed on the
 * device once the practice ends (see transcribe.ts). Same rule as the
 * presentation recorder.
 */
function isAppleBrowser() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const appleMobile = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Android/.test(ua);
  return appleMobile || safari;
}

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === "en-GB" && /female|libby|sonia|serena|kate|martha/i.test(v.name)) ??
    voices.find((v) => v.lang === "en-GB") ??
    voices.find((v) => v.lang?.startsWith("en")) ??
    null
  );
}

const isAnswer = (s: Step) => s.kind === "ask" || s.kind === "talk";

export default function IeltsSession({ mode, seed, cardId, sectionId, studentId, taskId = null }: Props) {
  const router = useRouter();
  const session = useMemo(() => buildSession(mode, { seed, cardId }), [mode, seed, cardId]);
  const steps = session.steps;

  // which answer (segment) each step is, and the reverse
  const segOf = useMemo(() => {
    const m: number[] = [];
    let n = 0;
    steps.forEach((s, i) => (m[i] = isAnswer(s) ? n++ : -1));
    return m;
  }, [steps]);
  const answerSteps = useMemo(() => steps.map((s, i) => (isAnswer(s) ? i : -1)).filter((i) => i >= 0), [steps]);
  const parts = useMemo(() => Array.from(new Set(steps.map((s) => s.part))), [steps]);

  const [phase, setPhase] = useState<"ready" | "countin" | "running" | "finishing" | "review">("ready");
  const [countIn, setCountIn] = useState(3);
  const [stepIdx, setStepIdx] = useState(0);
  const [, setTick] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [transcribing, setTranscribing] = useState("");
  /** no sound was captured, or the recording stopped early */
  const [audioWarn, setAudioWarn] = useState<string | null>(null);
  /** the device could not write the script (for example, the one-time download failed) */
  const [scriptFailed, setScriptFailed] = useState(false);
  const [playback, setPlayback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // recording
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const blob = useRef<Blob | null>(null);
  const mrStarted = useRef(false);
  const mrStartWall = useRef(0);
  const canPause = useRef(false);
  const capturing = useRef(false);
  const recAccum = useRef(0);
  const recStartedAt = useRef(0);
  const apple = useRef(false);
  /** set if the browser stops the recorder by itself before the practice ends */
  const stoppedEarly = useRef(false);

  // live speech recognition (Chrome, Edge, Android)
  const live = useRef(false);
  const sr = useRef<any>(null);
  const srWant = useRef(false);
  const srRunning = useRef(false);
  const curSeg = useRef(0);
  const closingSeg = useRef<number | null>(null);
  const srEnded = useRef<(() => void) | null>(null);

  // the session
  const stepRef = useRef(0);
  const answering = useRef(false);
  const answerStartedAt = useRef(0);
  const prepEndsAt = useRef(0);
  const segTexts = useRef<string[]>([]);
  const segRanges = useRef<[number, number][]>([]);
  const segSecs = useRef<number[]>([]);
  /** the step of each answer shown in the script, in order */
  const reachedRef = useRef<number[]>([]);
  const partSpoken = useRef<Record<number, number>>({ 1: 0, 2: 0, 3: 0 });
  const speakToken = useRef(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const alive = useRef(true);
  /** set once the practice ends, so a question the examiner was still reading cannot restart it */
  const ended = useRef(false);
  const voiceRef = useRef(true);
  voiceRef.current = voiceOn;

  const preview = !sectionId;
  const totalAnswers = answerSteps.length;

  // ------------------------------------------------------------- teardown
  useEffect(() => {
    alive.current = true;
    // some browsers load their voices late
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.getVoices();
    return () => {
      alive.current = false;
      if (ticker.current) clearInterval(ticker.current);
      try { window.speechSynthesis?.cancel(); } catch {}
      try { srWant.current = false; sr.current?.abort(); } catch {}
      try { if (recorder.current && recorder.current.state !== "inactive") { recorder.current.onstop = null; recorder.current.stop(); } } catch {}
      try { stream.current?.getTracks().forEach((t) => t.stop()); } catch {}
    };
  }, []);

  // warn before leaving with unsaved work
  useEffect(() => {
    if (phase === "ready") return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [phase]);

  // ------------------------------------------------------------- the examiner's voice
  function speak(text: string, kind: "say" | "ask"): Promise<void> {
    const token = ++speakToken.current;
    const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
    if (!voiceRef.current || !synth) {
      // without a voice, give time to read an instruction; a question starts at once
      const ms = kind === "say" ? Math.min(6000, 1500 + wordCount(text) * 260) : 0;
      return new Promise((r) => setTimeout(r, ms));
    }
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        if (token === speakToken.current) setSpeaking(false);
        resolve();
      };
      try {
        synth.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const v = pickVoice();
        if (v) u.voice = v;
        u.lang = v?.lang || "en-GB";
        u.rate = 0.95;
        u.onend = finish;
        u.onerror = finish;
        setSpeaking(true);
        synth.speak(u);
        // some browsers never fire onend: stop waiting after a fair time
        setTimeout(finish, 2500 + wordCount(text) * 550);
      } catch {
        finish();
      }
    });
  }

  // ------------------------------------------------------------- capture on and off
  const recTime = () => {
    if (!mrStarted.current) return 0;
    if (!canPause.current) return (Date.now() - mrStartWall.current) / 1000;
    return (recAccum.current + (capturing.current ? Date.now() - recStartedAt.current : 0)) / 1000;
  };

  function srResume() {
    srWant.current = true;
    if (!srRunning.current) {
      // nothing is still being written for the previous answer
      closingSeg.current = null;
      try { sr.current?.start(); } catch {}
    }
  }
  function srPause() {
    srWant.current = false;
    // words still on their way when the answer ends belong to that answer, not the next one
    closingSeg.current = srRunning.current ? curSeg.current : null;
    try { sr.current?.stop(); } catch {}
  }

  function resumeCapture() {
    if (capturing.current) return;
    const mr = recorder.current;
    if (!mr) return;
    if (!mrStarted.current) {
      // Safari writes a broken file when it records in one-second slices
      if (apple.current) mr.start(); else mr.start(1000);
      mrStarted.current = true;
      mrStartWall.current = Date.now();
      recAccum.current = 0;
    } else if (canPause.current && mr.state === "paused") {
      try { mr.resume(); } catch {}
    }
    capturing.current = true;
    recStartedAt.current = Date.now();
    if (live.current) srResume();
  }

  function pauseCapture() {
    if (!capturing.current) return;
    capturing.current = false;
    recAccum.current += Date.now() - recStartedAt.current;
    const mr = recorder.current;
    if (mr && canPause.current && mr.state === "recording") {
      try { mr.pause(); } catch {}
    }
    if (live.current) srPause();
  }

  function setupSpeech() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    live.current = !apple.current && !!SR;
    if (!live.current) return;
    try {
      const r = new SR();
      r.lang = "en-GB";
      r.continuous = true;
      r.interimResults = false;
      r.onstart = () => { srRunning.current = true; };
      r.onresult = (e: any) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (!res.isFinal) continue;
          const seg = closingSeg.current ?? curSeg.current;
          segTexts.current[seg] = ((segTexts.current[seg] ?? "") + " " + res[0].transcript).trim();
        }
      };
      r.onerror = () => {};
      r.onend = () => {
        srRunning.current = false;
        closingSeg.current = null;
        srEnded.current?.();
        // recognition stops by itself after a silence: keep it going while an answer is being recorded
        if (srWant.current) setTimeout(() => { if (srWant.current && !srRunning.current) { try { r.start(); } catch {} } }, 120);
      };
      sr.current = r;
    } catch {
      live.current = false;
    }
  }

  // ------------------------------------------------------------- the session
  async function begin() {
    setError(null);
    ended.current = false;
    // the first sound must come from a tap, or phones keep the examiner silent
    try {
      if (voiceRef.current && "speechSynthesis" in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(" "));
    } catch {}

    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      setError("The microphone was refused. Allow it in your browser's site settings and reload the page.");
      return;
    }
    if (!alive.current) { media.getTracks().forEach((t) => t.stop()); return; }
    stream.current = media;
    apple.current = isAppleBrowser();

    const types = apple.current ? ["audio/mp4", "audio/webm"] : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
    const mime = types.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t));
    // speech needs little: a full mock test stays at about 3 MB
    const opts: MediaRecorderOptions = { audioBitsPerSecond: 32000 };
    if (mime) opts.mimeType = mime;
    let mr: MediaRecorder;
    try { mr = new MediaRecorder(media, opts); } catch { mr = new MediaRecorder(media); }
    recorder.current = mr;
    // Safari (Mac, iPad, iPhone) loses the whole recording when it is paused and resumed,
    // so there it records straight through and each answer is cut out by its time.
    canPause.current = !apple.current && typeof mr.pause === "function" && typeof mr.resume === "function";
    chunks.current = [];
    stoppedEarly.current = false;
    mr.ondataavailable = (e) => { if (e.data?.size) chunks.current.push(e.data); };
    mr.onstop = () => { if (!ended.current) stoppedEarly.current = true; };

    segTexts.current = [];
    segRanges.current = [];
    segSecs.current = [];
    partSpoken.current = { 1: 0, 2: 0, 3: 0 };
    setupSpeech();
    setAudioWarn(null);
    setScriptFailed(false);

    setPhase("countin");
    for (let i = 3; i > 0; i--) {
      setCountIn(i);
      await new Promise((r) => setTimeout(r, 1000));
      if (!alive.current) return;
    }
    setPhase("running");
    ticker.current = setInterval(onTick, 250);
    enterStep(0);
  }

  function onTick() {
    if (!alive.current) return;
    setTick((t) => t + 1);
    const st = steps[stepRef.current];
    if (!st) return;
    if (st.kind === "prep" && Date.now() >= prepEndsAt.current) next();
    else if (isAnswer(st) && answering.current) {
      const secs = (Date.now() - answerStartedAt.current) / 1000;
      if (secs >= (st as any).max) next();
    }
  }

  /** Skips the rest of a part once its time is used up, as the examiner would. */
  function skipIfPartOver(i: number): number {
    const st = steps[i];
    if (!st || (st.kind !== "ask" && st.kind !== "say") || st.part === 2) return i;
    if (partSpoken.current[st.part] < PART_CAP[st.part]) return i;
    if (st.kind === "say" && st.end) return i;
    let j = i;
    while (j < steps.length && steps[j].part === st.part && !(steps[j].kind === "say" && (steps[j] as any).end)) j++;
    return j;
  }

  function enterStep(i0: number) {
    if (ended.current) return;
    const i = skipIfPartOver(i0);
    if (i >= steps.length) { void finish(); return; }
    stepRef.current = i;
    setStepIdx(i);
    pauseCapture();
    const st = steps[i];
    if (st.kind === "say") {
      speak(st.text, "say").then(() => { if (alive.current && stepRef.current === i) enterStep(i + 1); });
    } else if (st.kind === "prep") {
      prepEndsAt.current = Date.now() + st.seconds * 1000;
    } else if (st.kind === "ask") {
      speak(st.prompt, "ask").then(() => { if (alive.current && stepRef.current === i) startAnswer(i); });
    } else if (st.kind === "talk") {
      startAnswer(i);
    }
  }

  function startAnswer(i: number) {
    if (ended.current) return;
    const seg = segOf[i];
    curSeg.current = seg;
    segRanges.current[seg] = [recTime(), recTime()];
    answerStartedAt.current = Date.now();
    answering.current = true;
    resumeCapture();
  }

  function endAnswer() {
    if (!answering.current) return;
    answering.current = false;
    const seg = curSeg.current;
    const secs = (Date.now() - answerStartedAt.current) / 1000;
    if (segRanges.current[seg]) segRanges.current[seg][1] = recTime();
    segSecs.current[seg] = secs;
    const st = steps[stepRef.current];
    if (st) partSpoken.current[st.part] += secs;
    pauseCapture();
  }

  function next() {
    if (ended.current) return;
    speakToken.current++;
    try { window.speechSynthesis?.cancel(); } catch {}
    setSpeaking(false);
    const st = steps[stepRef.current];
    if (st && isAnswer(st)) endAnswer();
    enterStep(stepRef.current + 1);
  }

  async function finish() {
    if (ended.current) return;
    ended.current = true;
    if (ticker.current) { clearInterval(ticker.current); ticker.current = null; }
    speakToken.current++;
    try { window.speechSynthesis?.cancel(); } catch {}
    endAnswer();
    pauseCapture();
    setPhase("finishing");

    // let the last words reach the transcript
    if (live.current && srRunning.current) {
      await new Promise<void>((r) => { srEnded.current = r; setTimeout(r, 2000); });
    }
    srWant.current = false;

    const mr = recorder.current;
    let b: Blob | null = null;
    if (mr && mrStarted.current) {
      if (mr.state !== "inactive") {
        await new Promise<void>((resolve) => {
          mr.onstop = () => resolve();
          try { if (mr.state === "paused") mr.resume(); } catch {}
          try { mr.stop(); } catch { resolve(); }
          // never hang here, whatever the browser does
          setTimeout(resolve, 4000);
        });
      }
      // a moment for the last piece of sound to arrive
      await new Promise((r) => setTimeout(r, 60));
      // even if the browser stopped the recorder early, keep what it did capture
      if (chunks.current.length) {
        b = new Blob(chunks.current, { type: mr.mimeType || chunks.current[0]?.type || "audio/webm" });
      }
    }
    try { stream.current?.getTracks().forEach((t) => t.stop()); } catch {}
    if (!alive.current) return;
    const hasSound = !!b && b.size >= 1000;
    blob.current = hasSound ? b : null;
    if (hasSound && b) setPlayback(URL.createObjectURL(b));

    // only the questions that were reached
    const reached = answerSteps.filter((i) => segRanges.current[segOf[i]]);
    reachedRef.current = reached;
    const first: Item[] = reached.map((i) => {
      const st = steps[i] as Extract<Step, { kind: "ask" | "talk" }>;
      const card: CueCard | null = st.kind === "talk" ? st.card : null;
      return {
        part: st.part,
        kind: st.kind,
        prompt: st.kind === "talk" ? st.card.title : st.prompt,
        answer: segTexts.current[segOf[i]] ?? "",
        seconds: Math.round(segSecs.current[segOf[i]] ?? 0),
        card: card ? { title: card.title, points: card.points, explain: card.explain } : null,
      };
    });
    setItems(first);
    setPhase("review");

    if (reached.length && !hasSound) {
      setAudioWarn(
        "No sound was recorded, so there is no recording to save and the script cannot be written from it. " +
          "Check that this site may use the microphone and that no other app is using it, then start again. " +
          "You can still type roughly what you said in each box."
      );
      return;
    }
    if (stoppedEarly.current) {
      setAudioWarn(
        "The recording stopped before the end (the device took over the microphone), so the last answers may be " +
          "missing from the script. Type them in, or start again."
      );
    }

    // Safari, iPad, iPhone, Firefox: write the script on the device now, answer by answer.
    // In Chrome, where the script is written live, the same is done for any answer that
    // live recognition missed or caught only partly, so no answer is left thin for the coach.
    if (b) await writeScript(b, first);
  }

  /** An answer whose script is missing, or too short for how long the student spoke. */
  function thin(it: Item) {
    if (it.seconds < 2) return false;
    const w = wordCount(it.answer);
    if (!w) return true;
    return it.seconds >= 6 && w / it.seconds < 0.6;
  }

  /** Writes the script from the recording on this device, for the answers that need it. */
  async function writeScript(b: Blob, list: Item[]) {
    const need = list.map((_, k) => k).filter((k) => thin(list[k]));
    if (!need.length) return;
    const before = need.map((k) => list[k].answer);
    // a straight-through recording also holds the examiner's questions: take a little
    // either side of each answer so no first or last word is cut off
    const pad: [number, number] = canPause.current ? [0, 0] : [0.25, 0.6];
    setScriptFailed(false);
    setTranscribing("Writing your script…");
    try {
      const got = await transcribeRangesOnDevice(
        b,
        need.map((k) => {
          const [a, z] = segRanges.current[segOf[reachedRef.current[k]]];
          return [Math.max(0, a - pad[0]), z + pad[1]] as [number, number];
        }),
        (s) => {
          if (!alive.current) return;
          setTranscribing(
            s.stage === "download"
              ? `Getting the transcriber ready (first time only, use Wi-Fi) · ${s.percent}%`
              : `Writing your script · answer ${s.index + 1} of ${s.of}`
          );
        }
      );
      if (!alive.current) return;
      setItems((cur) =>
        cur.map((it, k) => {
          const j = need.indexOf(k);
          if (j < 0) return it;
          // the student has typed in this box meanwhile: keep their text
          if (it.answer !== before[j]) return it;
          const heard = (got[j] ?? "").trim();
          return wordCount(heard) > wordCount(it.answer) ? { ...it, answer: heard } : it;
        })
      );
    } catch {
      if (alive.current) setScriptFailed(true);
    } finally {
      if (alive.current) setTranscribing("");
    }
  }

  async function save() {
    if (!sectionId) return;
    if (!items.length) { setError("Nothing was recorded yet."); return; }
    if (!blob.current && items.every((it) => !it.answer.trim())) {
      setError("There is nothing to save yet: no sound was recorded and every answer is empty. Start again, or type what you said.");
      return;
    }
    setSaving(true);
    setError(null);
    const supabase = browserClient();
    const id = crypto.randomUUID();
    let filePath: string | null = null;
    let audioLost = false;

    const b = blob.current;
    if (b && b.size) {
      const type = (b.type || "audio/webm").split(";")[0];
      const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
      const path = `${sectionId}/${studentId}/ielts-${id}.${ext}`;
      const { error: upErr } = await supabase.storage.from("recordings").upload(path, b, { contentType: type, upsert: false });
      if (upErr) audioLost = true; else filePath = path;
    }

    const clean = items.map((it) => ({ ...it, answer: it.answer.trim().slice(0, 6000) }));
    const { error: rowErr } = await supabase.from("ielts_attempts").insert({
      id,
      student_id: studentId,
      section_id: sectionId,
      mode,
      topic: session.topic.slice(0, 200),
      items: clean,
      transcript: scriptText(clean).slice(0, 40000),
      notes: notes.trim().slice(0, 2000) || null,
      duration_seconds: Math.min(3600, Math.round(clean.reduce((a, it) => a + it.seconds, 0))),
      file_path: filePath,
      ...(taskId ? { task_id: taskId } : {}),
    });

    if (rowErr) {
      if (filePath) await supabase.storage.from("recordings").remove([filePath]);
      setSaving(false);
      setError(
        /ielts_attempts|relation|schema cache/i.test(rowErr.message)
          ? "The IELTS Speaking Studio is not switched on in the database yet. Ask the administrator to run IELTS-SPEAKING-2026-12.sql."
          : `The practice could not be saved: ${rowErr.message}`
      );
      return;
    }
    router.push(`/ielts/attempts/${id}${audioLost ? "?audio=lost" : ""}`);
    router.refresh();
  }

  // ------------------------------------------------------------- render
  const st = steps[stepIdx];
  const elapsed = answering.current ? (Date.now() - answerStartedAt.current) / 1000 : 0;

  if (phase === "ready") {
    return (
      <div className="card ielts-stage">
        <div className="spread">
          <h3>{MODE_LABEL[mode]}</h3>
          <span className="pill">{MODE_TIME[mode]}</span>
        </div>
        <p className="small" style={{ marginTop: 6 }}>
          <b>Topic:</b> {session.topic}
        </p>
        <ul className="ielts-howto">
          <li>The examiner asks each question {voiceOn ? "aloud and" : ""} on screen. Your answer is recorded as soon as the question ends.</li>
          <li>Tap <b>{totalAnswers > 1 ? "Next question" : "Finish"}</b> when you have finished an answer. If you keep talking, the examiner moves on when the time is up, as in the real test.</li>
          {steps.some((s) => s.kind === "prep") && <li>In Part 2 you get one minute to make notes, then speak for up to two minutes.</li>}
          {(mode === "part1" || mode === "part3" || mode === "mock") && (
            <li>The examiner asks as many questions as fit in the time, as in the real test: fuller answers mean fewer questions.</li>
          )}
          <li>Speak as you would to a real examiner. There is no pause button.</li>
        </ul>
        <label className="ielts-toggle">
          <input type="checkbox" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} />
          The examiner reads the questions aloud (use headphones if you can)
        </label>
        {preview && (
          <div className="note" style={{ marginTop: 12 }}>
            Student preview: everything works, but you are not a student in an IELTS class, so the practice cannot be saved
            or sent to the coach.
          </div>
        )}
        <button className="btn big block ielts-go" style={{ marginTop: 14 }} onClick={begin}>
          ● Start {mode === "mock" ? "the mock test" : "speaking"}
        </button>
        <p className="tiny muted center" style={{ marginTop: 8 }}>
          <Link href="/ielts">Back to the studio</Link>
        </p>
        {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}
      </div>
    );
  }

  if (phase === "countin") {
    return (
      <div className="card ielts-stage center">
        <p className="small muted">Get ready…</p>
        <div className="timer over">{countIn}</div>
      </div>
    );
  }

  if (phase === "running" || phase === "finishing") {
    if (!st) return null;
    const max = isAnswer(st) ? (st as any).max as number : 0;
    const target = isAnswer(st) ? (st as any).target as number : 0;
    const left = max - elapsed;
    const prepLeft = Math.max(0, (prepEndsAt.current - Date.now()) / 1000);
    const card = st.kind === "prep" || st.kind === "talk" ? st.card : null;

    // Parts 1 and 3 run on time, not on a fixed number of questions
    const timed = st.part !== 2 && totalAnswers > 1;
    const partUsed = partSpoken.current[st.part] + (answering.current ? elapsed : 0);
    const noInPart = Math.max(1, answerSteps.filter((i) => i <= stepIdx && steps[i].part === st.part).length);
    const where =
      phase === "finishing"
        ? "Finishing…"
        : timed
        ? `Question ${noInPart} · Part ${st.part} time ${mmss(partUsed)} of ${mmss(PART_CAP[st.part])}`
        : totalAnswers > 1
        ? `Question ${noInPart} of ${answerSteps.filter((i) => steps[i].part === st.part).length}`
        : "";

    // what the button leads to: another question, the next part, or the end
    let after = stepIdx + 1;
    if (timed && partUsed >= PART_CAP[st.part]) {
      while (after < steps.length && steps[after].part === st.part && !(steps[after].kind === "say" && (steps[after] as any).end)) after++;
    }
    const nextAnswer = steps.findIndex((s, i) => i >= after && isAnswer(s));
    const nextLabel =
      nextAnswer < 0
        ? "Finish"
        : steps[nextAnswer].part !== st.part
        ? `Go on to Part ${steps[nextAnswer].part} →`
        : st.kind === "talk"
        ? "I've finished my talk"
        : "Next question →";

    return (
      <div className="card ielts-stage">
        {/* where we are */}
        <div className="ielts-parts">
          {parts.map((p) => (
            <span key={p} className={`ielts-part${p === st.part ? " on" : p < st.part ? " done" : ""}`}>Part {p}</span>
          ))}
          <span className="tiny muted" style={{ marginLeft: "auto" }}>{where}</span>
        </div>

        {st.kind === "say" && (
          <div className="ielts-examiner">
            <span className="ielts-avatar" aria-hidden>🎓</span>
            <p>{st.text}</p>
          </div>
        )}

        {card && (
          <div className="ielts-card">
            <div className="tiny muted" style={{ textTransform: "uppercase", letterSpacing: 0.6, fontWeight: 700 }}>Cue card</div>
            <h4>{card.title}</h4>
            <p className="small" style={{ margin: "6px 0 2px" }}>You should say:</p>
            <ul>{card.points.map((p) => <li key={p}>{p}</li>)}</ul>
            <p className="small" style={{ margin: 0 }}>{card.explain}</p>
          </div>
        )}

        {st.kind === "prep" && (
          <>
            <div className="timer">{mmss(Math.ceil(prepLeft))}</div>
            <div className="center tiny muted">preparation · nothing is recorded</div>
            <label className="fld" htmlFor="ielts-notes">Your notes (key words, not sentences)</label>
            <textarea id="ielts-notes" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ minHeight: 90 }} autoFocus />
            <button className="btn block" style={{ marginTop: 10 }} onClick={next}>I&rsquo;m ready: start speaking now</button>
          </>
        )}

        {st.kind === "ask" && (
          <div className="ielts-question">
            <span className="ielts-avatar" aria-hidden>🎓</span>
            <p>{st.prompt}</p>
          </div>
        )}

        {st.kind === "talk" && notes.trim() && (
          <div className="ielts-notes"><b>Your notes:</b> {notes}</div>
        )}

        {isAnswer(st) && (
          <>
            {answering.current ? (
              <>
                <div className={`timer${left <= 10 ? " warn" : ""}`}>{mmss(elapsed)}</div>
                <div className="center tiny muted">
                  {st.kind === "talk"
                    ? elapsed < 60
                      ? "keep going: aim for the full two minutes"
                      : `you can stop now, or use the time · stops at ${mmss(max)}`
                    : `aim for about ${mmss(target)} · the examiner moves on at ${mmss(max)}`}
                </div>
                <div className="bar"><i style={{ width: `${Math.min(100, (elapsed / max) * 100)}%` }} /></div>
                <p className="small center" style={{ marginTop: 10 }}><span className="dot" /> recording your answer</p>
              </>
            ) : (
              <p className="small muted center" style={{ marginTop: 14 }}>
                {speaking ? "The examiner is asking…" : "Listen…"}
              </p>
            )}
            <button className="btn big block" style={{ marginTop: 12 }} onClick={next} disabled={phase === "finishing"}>
              {nextLabel}
            </button>
          </>
        )}

        <div className="row" style={{ marginTop: 12, justifyContent: "space-between" }}>
          <label className="ielts-toggle tiny" style={{ margin: 0 }}>
            <input type="checkbox" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} />
            examiner voice
          </label>
          <button className="btn ghost sm" onClick={() => void finish()} disabled={phase === "finishing"}>
            End here and see my script
          </button>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------- review
  const pace = paceOf(items);
  return (
    <>
      <div className="card">
        <div className="spread">
          <h3>Your script</h3>
          <span className="pill">{MODE_LABEL[mode]}</span>
        </div>
        <div className="ielts-stats">
          <div><b>{mmss(pace.secs)}</b><span>speaking time</span></div>
          <div><b>{pace.words}</b><span>words</span></div>
          <div><b>{pace.wpm ?? "—"}</b><span>words per minute</span></div>
          <div><b>{items.length}</b><span>answers</span></div>
        </div>
        {playback && <div style={{ marginTop: 12 }}><MediaPlayer src={playback} /></div>}
        {transcribing && (
          <p className="small muted" style={{ marginTop: 10 }}><span className="dot" /> {transcribing}</p>
        )}
        {audioWarn && <div className="err" style={{ marginTop: 12 }}>{audioWarn}</div>}
        {scriptFailed && !transcribing && (
          <div className="err" style={{ marginTop: 12 }}>
            Your script could not be written on this device. The first time, it downloads a transcriber of about
            75 MB, so use Wi-Fi.{" "}
            {blob.current && (
              <button className="btn sm" style={{ marginLeft: 6 }} onClick={() => blob.current && void writeScript(blob.current, items)}>
                ↻ Try again
              </button>
            )}
            <br />
            Or type roughly what you said in each box.
          </div>
        )}
        <div className="note" style={{ marginTop: 12 }}>
          Check each answer. Fix only words the machine misheard; do not rewrite what you said, or the coach will judge
          English you did not speak. The coach reads only this script.
        </div>
      </div>

      {items.map((it, k) => (
        <div className="card ielts-qa" key={k}>
          <div className="spread">
            <span className={`pill ielts-p${it.part}`}>Part {it.part}{it.kind === "talk" ? " · long turn" : ""}</span>
            <span className="tiny muted">{mmss(it.seconds)} · {wordCount(it.answer)} words</span>
          </div>
          <p className="ielts-q">{it.prompt}</p>
          <textarea
            value={it.answer}
            onChange={(e) => setItems((cur) => cur.map((x, j) => (j === k ? { ...x, answer: e.target.value } : x)))}
            placeholder={transcribing ? "Writing…" : "Type roughly what you said."}
            style={{ minHeight: it.kind === "talk" ? 160 : 80 }}
          />
        </div>
      ))}

      <div className="card">
        {preview ? (
          <>
            <button className="btn big block" disabled>Save and get coaching</button>
            <p className="tiny muted center" style={{ marginTop: 6 }}>
              Student preview: this is where a student saves and opens the AI coach.
            </p>
          </>
        ) : (
          <button className="btn big block" onClick={save} disabled={saving || !!transcribing || !items.length}>
            {saving ? "Saving…" : transcribing ? "Waiting for the script…" : "Save and get coaching →"}
          </button>
        )}
        <p className="tiny muted center" style={{ marginTop: 8 }}>
          <a href={`/ielts/practice?mode=${mode}`}>Start again with new questions</a> · <Link href="/ielts">Back to the studio</Link>
        </p>
        {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}
      </div>
    </>
  );
}

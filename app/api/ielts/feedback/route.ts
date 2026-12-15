import { NextResponse } from "next/server";
import { currentProfile, serverClient, adminClient } from "@/app/_lib/supabase";
import { coachPrompt, parseCoachReply } from "@/app/_lib/ielts-coach";
import type { CoachFeedback, Item, Mode } from "@/app/_lib/ielts";

/**
 * The AI coach for one IELTS practice, aimed at band 8 and 9.
 *
 * Works exactly like the presentation coach (api/ai-feedback):
 *   - the free way (default): GET returns a ready-written request; the student
 *     pastes it into any free assistant and sends the reply back with
 *     POST { attemptId, reply }.
 *   - the automatic way (paid per use): POST { attemptId } asks Claude
 *     directly, only when ANTHROPIC_API_KEY is set AND AI_FEEDBACK_AUTO=on.
 *
 * Reading goes through the viewer's own client, so access rules decide what
 * they may see. The one write uses the server key, because no signed-in user
 * may write coach feedback onto an attempt.
 */

const MODEL = process.env.AI_FEEDBACK_MODEL || "claude-sonnet-5-5";
const autoOn = () => process.env.AI_FEEDBACK_AUTO === "on" && !!process.env.ANTHROPIC_API_KEY;

type Loaded = { error: string; status: number } | { prompt: string; id: string };

async function load(attemptId: string | null): Promise<Loaded> {
  const profile = await currentProfile();
  if (!profile) return { error: "Not signed in.", status: 401 };
  if (!attemptId) return { error: "No practice given.", status: 400 };

  const { data: a } = await serverClient()
    .from("ielts_attempts")
    .select("id, student_id, mode, topic, items, notes, duration_seconds, feedback")
    .eq("id", attemptId)
    .maybeSingle();

  if (!a) return { error: "That practice could not be found.", status: 404 };
  if (a.student_id !== profile.id && profile.role === "student") return { error: "That is not your practice.", status: 403 };
  if (a.feedback) return { error: "This practice already has coaching.", status: 409 };

  const items = (Array.isArray(a.items) ? a.items : []) as Item[];
  if (!items.some((it) => String(it.answer ?? "").trim())) {
    return { error: "There is no script to work from. Every answer is empty.", status: 400 };
  }

  return {
    id: a.id,
    prompt: coachPrompt({
      mode: a.mode as Mode,
      topic: a.topic,
      items,
      notes: a.notes,
      duration_seconds: a.duration_seconds,
    }),
  };
}

async function save(id: string, fb: CoachFeedback, way: "pasted" | "auto") {
  const { error } = await adminClient()
    .from("ielts_attempts")
    .update({ feedback: fb, feedback_way: way, feedback_at: new Date().toISOString() })
    .eq("id", id)
    .is("feedback", null);
  if (error) {
    console.error("ielts feedback save", error);
    return NextResponse.json({ error: "The coaching could not be saved." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function GET(request: Request) {
  const r = await load(new URL(request.url).searchParams.get("attemptId"));
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ prompt: r.prompt, auto: autoOn() });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const r = await load(body?.attemptId ?? null);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });

  // the free way: the student pasted an assistant's reply
  if (typeof body?.reply === "string") {
    const fb = parseCoachReply(body.reply);
    if (!fb) {
      return NextResponse.json(
        { error: "That reply could not be read as coaching. Ask the assistant to reply with only the JSON, then paste all of it again." },
        { status: 400 }
      );
    }
    return save(r.id, fb, "pasted");
  }

  // the automatic way, only if the academy has chosen to pay for it
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || !autoOn()) {
    return NextResponse.json({ error: "Instant coaching is switched off. Use the copy-and-paste steps." }, { status: 503 });
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 3000, messages: [{ role: "user", content: r.prompt }] }),
    });
    if (!res.ok) {
      console.error("anthropic error", res.status, (await res.text()).slice(0, 400));
      return NextResponse.json({ error: `The coaching service returned ${res.status}.` }, { status: 502 });
    }
    const out = await res.json();
    const text = (out.content ?? []).map((c: any) => (c?.type === "text" ? c.text : "")).join("");
    const fb = parseCoachReply(text);
    if (!fb) return NextResponse.json({ error: "The coach's reply could not be read. Try again." }, { status: 502 });
    return save(r.id, fb, "auto");
  } catch (e) {
    console.error("ielts feedback", e);
    return NextResponse.json({ error: "The coaching service could not be reached." }, { status: 502 });
  }
}

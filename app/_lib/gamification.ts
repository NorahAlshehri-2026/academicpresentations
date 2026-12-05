/**
 * Gamification: stars, badges and levels driven by three pillars:
 *   1. Stats   — official marks on each activity
 *   2. Speed   — how early a recording is submitted before its deadline
 *   3. Feedback — volume and quality of feedback received (peer + AI + teacher)
 *
 * None of this changes the official grade out of 100; it is motivation only.
 */

// ─── Stars ────────────────────────────────────────────────────────────────────
// 1–3 stars per activity, combining all three pillars.
//   mark component   (0-3):  mark/20 → 0-7 = 0, 8-12 = 1, 13-16 = 2, 17-20 = 3
//   speed component  (0-1):  submitted ≥24 h before deadline = 1, else 0
//   feedback component (0-1): received feedback from ≥2 sources (peer/AI/teacher) = 1
// Stars = clamp(markStars + speedBonus + feedbackBonus, 1, 3)  (minimum 1 if marked)

export function markStars(mark: number): number {
  if (mark >= 17) return 3;
  if (mark >= 13) return 2;
  if (mark >= 8) return 1;
  return 0;
}

export function speedBonus(submittedAt: string | null, dueAt: string | null): number {
  if (!submittedAt || !dueAt) return 0;
  const diff = new Date(dueAt).getTime() - new Date(submittedAt).getTime();
  return diff >= 24 * 60 * 60 * 1000 ? 1 : 0; // 24 hours early
}

export function feedbackBonus(feedbackSources: string[]): number {
  const unique = new Set(feedbackSources); // "peer", "ai", "teacher"
  return unique.size >= 2 ? 1 : 0;
}

export function activityStars(
  mark: number | null,
  submittedAt: string | null,
  dueAt: string | null,
  feedbackSources: string[]
): number | null {
  if (mark === null) return null; // not marked yet
  const raw = markStars(mark) + speedBonus(submittedAt, dueAt) + feedbackBonus(feedbackSources);
  return Math.max(1, Math.min(3, raw));
}

// ─── Badges ───────────────────────────────────────────────────────────────────
// Each badge has an id, name, icon (emoji), description, and a check function.

export type Badge = {
  id: string;
  name: string;
  icon: string;
  description: string;
};

export const ALL_BADGES: Badge[] = [
  { id: "first_recording", name: "First Take", icon: "🎙️", description: "Recorded your first presentation" },
  { id: "early_bird", name: "Early Bird", icon: "🐦", description: "Submitted 24 hours before a deadline" },
  { id: "triple_star", name: "Triple Star", icon: "🌟", description: "Earned 3 stars on an activity" },
  { id: "feedback_giver", name: "Team Player", icon: "🤝", description: "Gave peer feedback to a classmate" },
  { id: "feedback_magnet", name: "Feedback Magnet", icon: "🧲", description: "Received feedback from all 3 sources on one activity" },
  { id: "unit_clear", name: "Unit Clear", icon: "✅", description: "Completed all activities in a unit" },
  { id: "game_champ", name: "Game Champ", icon: "🏆", description: "Finished Symbol Sprint with a perfect round" },
  { id: "half_way", name: "Halfway There", icon: "🚀", description: "Completed 5 of 10 activities" },
  { id: "all_done", name: "Graduate", icon: "🎓", description: "Completed and marked on all 10 activities" },
  { id: "speed_streak", name: "Speed Streak", icon: "⚡", description: "Submitted 3 activities early in a row" },
  { id: "improver", name: "Rising Star", icon: "📈", description: "Improved your mark between first and second attempt" },
];

export type ActivityData = {
  taskId: string;
  unit: number;
  mark: number | null;
  submittedAt: string | null;
  dueAt: string | null;
  feedbackSources: string[];
  attemptCount: number;
  /** mark on the first attempt, if two attempts exist */
  firstAttemptMark: number | null;
};

export type StudentContext = {
  activities: ActivityData[];
  gavePeerFeedback: boolean;
  /** best Symbol Sprint score (percentage) or null */
  bestGameScore: number | null;
};

export function earnedBadges(ctx: StudentContext): string[] {
  const earned: string[] = [];
  const acts = ctx.activities;
  const marked = acts.filter((a) => a.mark !== null);
  const done = marked.length;

  // first_recording: at least one attempt
  if (acts.some((a) => a.attemptCount > 0)) earned.push("first_recording");

  // early_bird: at least one submitted ≥24h early
  if (acts.some((a) => speedBonus(a.submittedAt, a.dueAt) > 0)) earned.push("early_bird");

  // triple_star: at least one 3-star activity
  if (marked.some((a) => activityStars(a.mark, a.submittedAt, a.dueAt, a.feedbackSources) === 3))
    earned.push("triple_star");

  // feedback_giver: gave peer feedback
  if (ctx.gavePeerFeedback) earned.push("feedback_giver");

  // feedback_magnet: received peer + AI + teacher on one activity
  if (acts.some((a) => {
    const s = new Set(a.feedbackSources);
    return s.has("peer") && s.has("ai") && s.has("teacher");
  })) earned.push("feedback_magnet");

  // unit_clear: all activities in at least one unit are marked
  const units = new Set(acts.map((a) => a.unit));
  for (const u of units) {
    const inUnit = acts.filter((a) => a.unit === u);
    if (inUnit.length > 0 && inUnit.every((a) => a.mark !== null)) {
      earned.push("unit_clear");
      break;
    }
  }

  // game_champ: perfect round in Symbol Sprint
  if (ctx.bestGameScore !== null && ctx.bestGameScore >= 100) earned.push("game_champ");

  // half_way: 5+ activities done
  if (done >= 5) earned.push("half_way");

  // all_done: all 10 done
  if (done >= 10) earned.push("all_done");

  // speed_streak: 3 consecutive early submissions (by unit/order)
  let streak = 0;
  for (const a of acts) {
    if (a.attemptCount > 0 && speedBonus(a.submittedAt, a.dueAt) > 0) {
      streak++;
      if (streak >= 3) { earned.push("speed_streak"); break; }
    } else if (a.attemptCount > 0) {
      streak = 0;
    }
  }

  // improver: mark improved between first and second attempt on any activity
  if (acts.some((a) => a.firstAttemptMark !== null && a.mark !== null && a.mark > a.firstAttemptMark))
    earned.push("improver");

  return earned;
}

// ─── Levels ───────────────────────────────────────────────────────────────────
// Level is a composite of total points (0-100), total stars earned, and badges.
//   XP = total_points + (total_stars × 5) + (badge_count × 10)
// Levels are named to build confidence in speaking.

export type Level = { id: string; name: string; icon: string; minXp: number };

export const LEVELS: Level[] = [
  { id: "starter", name: "Starter", icon: "🌱", minXp: 0 },
  { id: "speaker", name: "Emerging Speaker", icon: "🗣️", minXp: 30 },
  { id: "presenter", name: "Presenter", icon: "🎤", minXp: 70 },
  { id: "communicator", name: "Communicator", icon: "💬", minXp: 120 },
  { id: "confident", name: "Confident Speaker", icon: "⭐", minXp: 180 },
  { id: "master", name: "Presentation Master", icon: "👑", minXp: 250 },
];

export function computeXp(totalPoints: number, totalStars: number, badgeCount: number): number {
  return totalPoints + totalStars * 5 + badgeCount * 10;
}

export function currentLevel(xp: number): Level {
  let best = LEVELS[0];
  for (const l of LEVELS) {
    if (xp >= l.minXp) best = l;
  }
  return best;
}

export function nextLevel(xp: number): Level | null {
  for (const l of LEVELS) {
    if (l.minXp > xp) return l;
  }
  return null;
}

export function xpProgress(xp: number): { current: Level; next: Level | null; percent: number } {
  const current = currentLevel(xp);
  const next = nextLevel(xp);
  if (!next) return { current, next: null, percent: 100 };
  const range = next.minXp - current.minXp;
  const progress = xp - current.minXp;
  return { current, next, percent: Math.min(100, Math.round((progress / range) * 100)) };
}

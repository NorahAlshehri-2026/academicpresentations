/**
 * Motivational expressions shown to students after recording, on
 * the recordings page, and on the activities listing.
 *
 * Each function picks a phrase that fits the student's current
 * progress so the encouragement feels earned and specific.
 */

// ─── After saving a recording ─────────────────────────────────────────────────

const FIRST_RECORDING = [
  "You did it — your first recording! 🎉 Every great speaker starts with one.",
  "First one done! That took courage. The next one will feel easier. 💪",
  "And you're off! Your first recording is in the books. 🚀",
];

const SECOND_ATTEMPT = [
  "Back for round two — that's the mindset of a real presenter! 🔄",
  "Great call recording again. Practice is what makes the difference. ✨",
  "Second take saved! Reviewing your own work is a powerful habit. 📈",
];

const EARLY_SUBMIT = [
  "Submitted early — love the initiative! ⚡",
  "Ahead of the deadline — that's how you stay in control. 🐦",
  "Early bird! Your future self will thank you. 🌟",
];

const HALFWAY = [
  "Halfway through all ten activities — keep this momentum going! 🚀",
  "Five down, five to go. You're building real presentation skills. 💬",
  "You've hit the halfway mark! Look how far you've come. 🏔️",
];

const ALMOST_DONE = [
  "So close to finishing all ten! The finish line is right there. 🏁",
  "Nearly there — just a few activities left. You've got this. 💪",
  "The home stretch! Your presentation skills have grown so much. 🌟",
];

const ALL_DONE = [
  "All ten activities complete! You should be proud of yourself. 🎓",
  "Every single activity — done. That's real commitment. 👑",
  "You've completed the full course of activities. Outstanding work! 🏆",
];

const GENERAL_SAVE = [
  "Saved! Another step toward becoming a confident speaker. 🎤",
  "Great work — every recording sharpens your skills. ✨",
  "Done! Each practice session builds your confidence. 💪",
  "Recording saved. You're making real progress. 📈",
  "Nice work! Speaking gets easier every time you do it. 🗣️",
  "Saved! Your presentation muscles are getting stronger. 💫",
];

function pick(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Returns a motivational line to show right after a student saves
 * a recording.
 */
export function afterSaveMessage(ctx: {
  isFirstEver: boolean;
  isSecondAttempt: boolean;
  isEarly: boolean;
  totalDone: number;
}): string {
  if (ctx.isFirstEver) return pick(FIRST_RECORDING);
  if (ctx.totalDone >= 10) return pick(ALL_DONE);
  if (ctx.totalDone >= 8) return pick(ALMOST_DONE);
  if (ctx.totalDone === 5) return pick(HALFWAY);
  if (ctx.isEarly) return pick(EARLY_SUBMIT);
  if (ctx.isSecondAttempt) return pick(SECOND_ATTEMPT);
  return pick(GENERAL_SAVE);
}

// ─── Recordings page header ───────────────────────────────────────────────────

export function recordingsGreeting(totalRecordings: number, totalActivities: number): string {
  if (totalRecordings === 0) return "Your recording journey starts here. Pick an activity and press record!";
  if (totalActivities >= 10) return "All activities covered — you've built a full portfolio of presentations! 🎓";
  if (totalActivities >= 7) return "Almost there! Just a few more activities and your portfolio is complete. 🏁";
  if (totalActivities >= 5) return "Halfway through — you're building a strong set of recordings. Keep it up! 🚀";
  if (totalActivities >= 3) return "Great momentum! Each recording makes the next one smoother. 💪";
  if (totalRecordings === 1) return "One recording done. The hardest part is starting — and you've done it! 🌟";
  return "You're on your way! Every recording counts. ✨";
}

// ─── Activities page ──────────────────────────────────────────────────────────

export function activityMotivation(
  submittedCount: number,
  totalTasks: number
): string | null {
  if (totalTasks === 0) return null;
  const pct = submittedCount / totalTasks;
  if (pct === 0) return "Start your first activity — you'll be surprised how good it feels! 🎙️";
  if (pct < 0.3) return "Great start! Keep the momentum going. 💪";
  if (pct < 0.5) return "You're building real presentation skills with every recording. ✨";
  if (pct < 0.8) return "More than halfway — your confidence is growing! 🚀";
  if (pct < 1) return "So close to completing them all! Finish strong. 🏁";
  return "Every activity done — outstanding dedication! 🏆";
}

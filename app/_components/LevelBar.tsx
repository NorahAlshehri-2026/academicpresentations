import { xpProgress } from "@/app/_lib/gamification";

/**
 * The student's current level and XP progress bar.
 * Shows current level icon + name, XP, and progress toward the next level.
 */
export default function LevelBar({ xp }: { xp: number }) {
  const { current, next, percent } = xpProgress(xp);

  return (
    <div className="level-bar">
      <div className="level-head">
        <span className="level-icon">{current.icon}</span>
        <span className="level-name">{current.name}</span>
        <span className="level-xp">{xp} XP</span>
      </div>
      <div className="level-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="level-fill" style={{ width: `${percent}%` }} />
      </div>
      {next ? (
        <p className="tiny muted" style={{ marginTop: 4 }}>
          {next.minXp - xp} XP to <b>{next.icon} {next.name}</b>
        </p>
      ) : (
        <p className="tiny muted" style={{ marginTop: 4 }}>
          Maximum level reached! 🎉
        </p>
      )}
    </div>
  );
}

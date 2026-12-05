import { currentLevel } from "@/app/_lib/gamification";

export type LeaderEntry = {
  id: string;
  name: string;
  xp: number;
  stars: number;
  badges: number;
  isYou: boolean;
};

function medal(rank: number): string {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return `${rank}`;
}

function competitive(entry: LeaderEntry, rank: number, entries: LeaderEntry[]): string | null {
  if (entries.length < 2) return null;
  if (rank === 1) {
    const gap = entry.xp - entries[1].xp;
    if (gap === 0) return "Tied for the lead — one more star pulls you ahead! ⚡";
    if (gap <= 10) return `Leading by just ${gap} XP — keep pushing! 🔥`;
    return "You're in the lead — stay sharp! 👑";
  }
  const above = entries[rank - 2]; // person one rank higher
  const gap = above.xp - entry.xp;
  if (gap === 0) return "You're tied — one early submission could break it! ⚡";
  if (gap <= 15) return `Only ${gap} XP behind ${above.name.split(" ")[0]} — you can catch up! 💪`;
  if (gap <= 30) return `${gap} XP to the next spot — keep recording and sharing! 🚀`;
  return "Every recording earns XP — keep going! ✨";
}

export default function ClassLeaderboard({ entries, myId }: { entries: LeaderEntry[]; myId: string }) {
  const sorted = [...entries].sort((a, b) => b.xp - a.xp || b.stars - a.stars);
  const myRank = sorted.findIndex((e) => e.id === myId) + 1;
  const myEntry = sorted.find((e) => e.id === myId);
  const msg = myEntry ? competitive(myEntry, myRank, sorted) : null;

  return (
    <div className="card">
      <div className="spread">
        <h3>🏆 Class leaderboard</h3>
        {myRank > 0 && <span className="pill">{medal(myRank)} #{myRank} of {sorted.length}</span>}
      </div>
      {msg && (
        <p className="small" style={{ marginTop: 6, color: "var(--accent)", fontWeight: 600 }}>
          {msg}
        </p>
      )}
      <div className="leaderboard" style={{ marginTop: 10 }}>
        {sorted.map((e, i) => {
          const rank = i + 1;
          const level = currentLevel(e.xp);
          return (
            <div key={e.id} className={`lb-row${e.isYou ? " lb-you" : ""}`}>
              <span className="lb-rank">{medal(rank)}</span>
              <div className="lb-info">
                <span className="lb-name">
                  {e.name}{e.isYou ? " (you)" : ""}
                </span>
                <span className="tiny muted">
                  {level.icon} {level.name} · ⭐ {e.stars} · 🏅 {e.badges}
                </span>
              </div>
              <span className="lb-xp">{e.xp} XP</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

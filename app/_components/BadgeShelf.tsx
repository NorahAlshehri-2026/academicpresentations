import { ALL_BADGES, type Badge } from "@/app/_lib/gamification";

/**
 * Shows earned badges in a horizontal row, with unearned ones greyed out.
 * Tap a badge to see its name and description in a tooltip.
 */
export default function BadgeShelf({ earned, showAll = false }: { earned: string[]; showAll?: boolean }) {
  const set = new Set(earned);
  const badges = showAll ? ALL_BADGES : ALL_BADGES.filter((b) => set.has(b.id));

  if (!badges.length && !showAll) {
    return <p className="tiny muted">No badges yet. Keep practising!</p>;
  }

  return (
    <div className="badge-shelf">
      {badges.map((b) => {
        const on = set.has(b.id);
        return (
          <div key={b.id} className={`badge-item ${on ? "earned" : "locked"}`} title={`${b.name}: ${b.description}`}>
            <span className="badge-icon">{b.icon}</span>
            <span className="badge-name">{b.name}</span>
          </div>
        );
      })}
    </div>
  );
}

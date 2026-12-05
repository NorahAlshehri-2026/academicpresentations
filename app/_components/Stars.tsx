/** 1–3 filled stars for an activity. null = not yet earned. */
export default function Stars({ count, size = 18 }: { count: number | null; size?: number }) {
  if (count === null) return <span className="stars muted" aria-label="No stars yet" style={{ fontSize: size }}>☆☆☆</span>;
  return (
    <span className="stars" aria-label={`${count} of 3 stars`} style={{ fontSize: size }}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= count ? "star-on" : "star-off"}>
          {n <= count ? "★" : "☆"}
        </span>
      ))}
    </span>
  );
}

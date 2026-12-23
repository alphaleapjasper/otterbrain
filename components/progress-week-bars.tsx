import type { DayRow } from "@/lib/report";

const SHORT = new Intl.DateTimeFormat("en-SG", { weekday: "short", timeZone: "UTC" });

/** Seven days of answers: the filled part was right. */
export function WeekBars({ days, className = "h-40" }: { days: readonly DayRow[]; className?: string }) {
  const most = Math.max(1, ...days.map((d) => d.answered));
  return (
    <figure>
      <ol className={`grid grid-cols-7 items-end gap-2 md:gap-3 ${className}`} aria-label="Questions each day">
        {days.map((d) => {
          const name = SHORT.format(new Date(`${d.day}T00:00:00Z`));
          return (
            <li key={d.day} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5">
              <span className="sr-only">{`${name}: ${d.answered} questions, ${d.correct} right`}</span>
              {d.answered > 0 && (
                <span aria-hidden className="font-display text-[16px] font-bold tabular-nums">
                  {d.answered}
                </span>
              )}
              {/* The bar's own box shares the height left over, so the tallest day never overflows. */}
              <span aria-hidden className="flex min-h-0 w-full max-w-14 items-end" style={{ flex: `0 1 ${d.answered ? Math.max(8, (d.answered / most) * 100) : 0}%`, minHeight: 6 }}>
                <span className="relative block size-full min-h-1.5 overflow-hidden rounded-[10px]" style={{ background: d.answered ? "var(--accent-soft)" : "var(--raised)" }}>
                  <span className="absolute inset-x-0 bottom-0 bg-accent" style={{ height: d.answered ? `${(d.correct / d.answered) * 100}%` : 0 }} />
                </span>
              </span>
              <span aria-hidden className="text-[14px] text-ink-2">
                {name}
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="mt-3 flex gap-4 text-[14px] text-ink-2">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] bg-accent" />
          Right
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] bg-accent-soft" />
          Not yet
        </span>
      </figcaption>
    </figure>
  );
}

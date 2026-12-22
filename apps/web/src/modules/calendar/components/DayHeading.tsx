import { cn } from "@/lib/cn";
import { dayHeadingParts } from "@/modules/calendar/lib/format";

/** A day's heading: `Heute` `Di 22.12.`, `Morgen` `Mi 23.12.`, `Donnerstag` `24.12.`. */
export function DayHeading({
  date,
  today,
  id,
  className,
}: {
  date: string;
  today: string;
  id?: string;
  className?: string;
}) {
  const { day, detail } = dayHeadingParts(date, today);
  return (
    <h3 id={id} className={cn("flex flex-wrap items-baseline gap-x-2 px-1", className)}>
      <span className="font-display text-display-md font-bold">{day}</span>{" "}
      <span className="text-base text-fg-muted tabular-nums">{detail}</span>
    </h3>
  );
}

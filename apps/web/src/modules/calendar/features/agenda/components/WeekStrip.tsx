import { addCalendarDays, calendarWeekday, type CalendarOccurrence } from "@toon/shared";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { formatLongDate, weekdayShort } from "@/modules/calendar/lib/format";
import { agendaRows, occurrencesOn } from "@/modules/calendar/lib/group";

/** At most this many dots under a day; the button's label has the count. */
const MAX_DOTS = 3;

/** The Monday of the week `date` lies in. */
export function weekStart(date: string): string {
  return addCalendarDays(date, -calendarWeekday(date));
}

/**
 * The week of the selected day in the band (ADR 0020): seven day buttons, each with a dot per entry. A tap makes the
 * agenda start at that day. Days outside `from`…`to`, the range the agenda has loaded, cannot be chosen.
 */
export function WeekStrip({
  selected,
  today,
  from,
  to,
  items,
  onSelect,
}: {
  selected: string;
  today: string;
  from: string;
  to: string;
  items: ReadonlyArray<CalendarOccurrence>;
  onSelect: (date: string) => void;
}) {
  const t = useT();
  const monday = weekStart(selected);
  return (
    <div className="-mx-1.5 grid grid-cols-7 gap-0.5 lg:max-w-2xl">
      {Array.from({ length: 7 }, (_, index) => addCalendarDays(monday, index)).map((date) => {
        const loaded = date >= from && date <= to;
        const count = loaded ? agendaRows(occurrencesOn(items, date)).length : 0;
        const current = date === selected;
        return (
          <button
            key={date}
            type="button"
            disabled={!loaded}
            aria-pressed={current}
            aria-current={date === today ? "date" : undefined}
            aria-label={t("calendar.monthView.dayLabel", { date: formatLongDate(date), count })}
            onClick={() => onSelect(date)}
            className={cn(
              "flex h-18 min-w-0 flex-col items-center justify-center gap-0.5 rounded-card transition-colors duration-150",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-45",
              current ? "bg-brand text-brand-fg" : "hover:bg-band-chip",
            )}
          >
            <span className="text-sm font-semibold">{weekdayShort(date)}</span>
            <span
              className={cn(
                "text-xl leading-tight font-bold tabular-nums",
                date === today && !current && "underline decoration-2 underline-offset-4",
              )}
            >
              {Number(date.slice(8, 10))}
            </span>
            <span className="flex h-1.5 gap-1">
              {Array.from({ length: Math.min(count, MAX_DOTS) }, (_, dot) => (
                <span key={dot} className="size-1.5 rounded-full bg-current" />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

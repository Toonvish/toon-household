import { CALENDAR_WEEKDAYS, type CalendarOccurrence } from "@toon/shared";
import { Car, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { entryTitle, formatLongDate, wasteListLabel, weekdayShortName } from "@/modules/calendar/lib/format";
import { agendaRows, isWeekend, occurrencesOn, type AgendaRow } from "@/modules/calendar/lib/group";
import {
  occurrencePeople,
  personColorClass,
  wasteColorClass,
  wasteTextClass,
  type MemberMap,
} from "@/modules/calendar/lib/people";

/** At most this many dots (phone) or lines (from `md`) per day; the rest is "+N weitere". */
const PER_DAY = 3;

/**
 * The month grid (ADR 0020): seven columns, Monday first, whole ISO weeks. Every tile is ONE button that selects its
 * day: the day number, then up to three dots on phones, or up to three short lines and "+N weitere" from `md`. Today
 * is filled in the module's colour, the selected day has a ring, days of the neighbouring months have no tile.
 */
export function MonthGrid({
  month,
  days,
  items,
  members,
  today,
  selected,
  onSelect,
}: {
  month: string;
  days: ReadonlyArray<string>;
  items: ReadonlyArray<CalendarOccurrence>;
  members: MemberMap;
  today: string;
  selected: string;
  onSelect: (date: string) => void;
}) {
  const t = useT();
  return (
    <div className="min-w-0">
      <div aria-hidden="true" className="grid grid-cols-7 gap-1 pb-1.5 md:gap-1.5">
        {CALENDAR_WEEKDAYS.map((code) => (
          <span key={code} className="eyebrow text-center text-fg-muted">
            {weekdayShortName(code)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 md:gap-1.5">
        {days.map((date) => {
          const rows = agendaRows(occurrencesOn(items, date));
          const inMonth = date.startsWith(month);
          const isToday = date === today;
          const isSelected = date === selected;
          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelect(date)}
              aria-pressed={isSelected}
              aria-label={t("calendar.monthView.dayLabel", { date: formatLongDate(date), count: rows.length })}
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "flex min-h-15 min-w-0 flex-col items-stretch gap-1 overflow-hidden rounded-control p-2 text-left transition-colors duration-150 md:min-h-27",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isToday ? "bg-tone text-on-tone" : inMonth ? "bg-surface hover:bg-surface-2" : "hover:bg-surface",
                isSelected && "ring-2 ring-brand ring-offset-2 ring-offset-bg",
              )}
            >
              <span
                className={cn(
                  "text-base leading-none font-bold tabular-nums",
                  isToday ? undefined : !inMonth ? "text-fg-faint" : isWeekend(date) ? "text-fg-muted" : "text-fg",
                )}
              >
                {Number(date.slice(8, 10))}
              </span>
              <span className="flex flex-wrap gap-1 md:hidden">
                {dotClasses(rows, members)
                  .slice(0, PER_DAY)
                  .map((dot, index) => (
                    <span
                      key={`${dot}-${index}`}
                      aria-hidden="true"
                      className={cn("size-2 rounded-full", isToday ? "bg-current" : dot)}
                    />
                  ))}
              </span>
              <span className="hidden min-w-0 flex-col gap-0.5 md:flex">
                {rows.slice(0, PER_DAY).map((row) => (
                  <DayLine key={row.key} row={row} members={members} plain={isToday} />
                ))}
                {rows.length > PER_DAY ? (
                  <span className="truncate text-xs opacity-80">
                    {t("calendar.monthView.more", { count: rows.length - PER_DAY })}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The colour of one row's marker: the first person, the waste type, a car's muted grey, or the module's for all. */
function rowColor(row: AgendaRow, members: MemberMap): string {
  if (row.type === "waste") {
    const category = row.occurrences[0]?.category;
    return category ? wasteColorClass(category) : "bg-fg-muted";
  }
  if (row.occurrence.kind === "car") return "bg-fg-muted";
  const first = occurrencePeople(row.occurrence)[0];
  return first === undefined ? "bg-tone" : personColorClass(members.get(first)?.colorIndex ?? 1);
}

/** One dot per row, a merged waste row giving one dot per type. */
function dotClasses(rows: ReadonlyArray<AgendaRow>, members: MemberMap): string[] {
  return rows.flatMap((row) =>
    row.type === "waste"
      ? row.occurrences.flatMap((occurrence) => (occurrence.category ? [wasteColorClass(occurrence.category)] : []))
      : [rowColor(row, members)],
  );
}

/** One entry in a tile: its marker and its title. `plain` on today's filled tile, where the colours would drown. */
function DayLine({ row, members, plain }: { row: AgendaRow; members: MemberMap; plain: boolean }) {
  if (row.type === "waste") {
    const pickups = row.occurrences.flatMap((o) =>
      o.category ? [{ id: o.id, category: o.category, detail: o.categoryDetail }] : [],
    );
    return (
      <Line label={wasteListLabel(pickups)}>
        {pickups.map(({ id, category }) => (
          <Trash2 key={id} aria-hidden="true" className={cn("size-3.5 shrink-0", !plain && wasteTextClass(category))} />
        ))}
      </Line>
    );
  }
  return (
    <Line label={entryTitle(row.occurrence)}>
      {row.occurrence.kind === "car" ? (
        <Car aria-hidden="true" className="size-3.5 shrink-0" />
      ) : (
        <span
          aria-hidden="true"
          className={cn("mx-0.75 size-2 shrink-0 rounded-full", plain ? "bg-current" : rowColor(row, members))}
        />
      )}
    </Line>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-1 text-xs font-medium">
      {children}
      <span className="min-w-0 truncate">{label}</span>
    </span>
  );
}

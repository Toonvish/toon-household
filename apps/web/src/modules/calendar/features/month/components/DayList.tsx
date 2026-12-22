import type { CalendarOccurrence, CalendarResource } from "@toon/shared";
import { Car, Plus } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { OccurrenceRow } from "@/modules/calendar/components/OccurrenceRow";
import { formatLongDate } from "@/modules/calendar/lib/format";
import { agendaRows, carBookingsOn, occurrencesOn } from "@/modules/calendar/lib/group";
import type { MemberMap } from "@/modules/calendar/lib/people";
import type { OccurrenceStatusChange } from "@/modules/calendar/lib/queries";

/** The selected day (ADR 0020): its date, the way to a new entry on it, its rows and, today, the cars nobody has. */
export function DayList({
  date,
  today,
  items,
  members,
  cars,
  carNames,
  canToggle,
  onToggle,
}: {
  date: string;
  today: string;
  items: ReadonlyArray<CalendarOccurrence>;
  members: MemberMap;
  cars: ReadonlyArray<CalendarResource>;
  carNames: ReadonlyMap<string, string>;
  canToggle: boolean;
  onToggle: (change: OccurrenceStatusChange) => void;
}) {
  const t = useT();
  const rows = agendaRows(occurrencesOn(items, date));
  const free = date === today ? cars.filter((car) => carBookingsOn(items, car.id, today).length === 0) : [];
  return (
    <section aria-labelledby="calendar-day-list" className="flex min-w-0 flex-col gap-2.5">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <h2
          id="calendar-day-list"
          className="min-w-0 px-1 font-display text-balance text-display-sm font-bold break-words sm:text-display-md lg:text-display-sm"
        >
          {formatLongDate(date)}
        </h2>
        <AppLink
          to="/calendar/new"
          search={{ date }}
          aria-label={t("calendar.common.newEntry")}
          className={buttonClasses({ className: "shrink-0" })}
        >
          <Plus aria-hidden="true" className="size-4.5" />
          {t("calendar.common.kind.event")}
        </AppLink>
      </div>
      {rows.length === 0 ? <p className="px-1 text-fg-muted">{t("calendar.monthView.dayEmpty")}</p> : null}
      <ul className="flex flex-col gap-1.5">
        {rows.map((row) => (
          <OccurrenceRow
            key={row.key}
            row={row}
            members={members}
            cars={carNames}
            today={today}
            canToggle={canToggle}
            onToggle={onToggle}
          />
        ))}
        {free.map((car) => (
          <li key={car.id} className="flex min-h-17 min-w-0 items-center gap-3 rounded-card tile py-2.5 pr-3 pl-4">
            <Car aria-hidden="true" className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 font-semibold break-words">
              {t("calendar.agenda.cars.freeToday", { car: car.name })}
            </span>
            <AppLink
              to="/calendar/new"
              search={{ date, kind: "car" }}
              className={buttonClasses({ variant: "secondary", className: "shrink-0" })}
            >
              {t("calendar.cars.book")}
            </AppLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

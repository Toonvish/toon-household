import type { CalendarOccurrenceListResponse } from "@toon/shared";
import { CalendarDays, Car, CheckSquare, Trash2 } from "lucide-react";
import { translate } from "@/lib/i18n";
import { dayItemsQuery, type DayItem, type DayItemsQuery, type DayRange } from "@/modules/day-items";
import { entryTitle, formatTimeRange, wasteListLabel } from "./format";
import { groupByDay } from "./group";
import { memberMap, memberName, occurrencePeople } from "./people";
import { occurrencesQuery } from "./queries";

const KIND_ICONS = { event: CalendarDays, task: CheckSquare, car: Car } as const;

/** Every open entry of the range for Heute's "Demnächst"; a day's pickups are one line, done and skipped ones are left out. */
export function calendarDayItems({ householdId, from, to }: DayRange): DayItemsQuery {
  return dayItemsQuery(occurrencesQuery(householdId, from, to), (data: CalendarOccurrenceListResponse) =>
    dayItemsOf(data, from, to),
  );
}

export function dayItemsOf(data: CalendarOccurrenceListResponse, from: string, to: string): DayItem[] {
  const members = memberMap(data.members);
  const open = data.items.filter((occurrence) => occurrence.status === "open");
  return groupByDay(open, from, to).flatMap(({ date, rows }) =>
    rows.map((row): DayItem => {
      const occurrence = row.type === "waste" ? row.occurrences[0]! : row.occurrence;
      const target = {
        id: `calendar:${row.key}`,
        date,
        to: "/calendar/entries/$entryId",
        params: { entryId: occurrence.entryId },
        search: { date: occurrence.date },
      };
      if (row.type === "waste") {
        const label = wasteListLabel(
          row.occurrences.flatMap((o) =>
            o.category === null ? [] : [{ category: o.category, detail: o.categoryDetail }],
          ),
        );
        return { ...target, order: "", title: label, detail: translate("calendar.nav.waste"), icon: Trash2 };
      }
      const people = occurrencePeople(occurrence).map((id) => memberName(members, id));
      const time = occurrence.allDay ? "" : formatTimeRange(occurrence.startTime, occurrence.endTime);
      return {
        ...target,
        order: occurrence.allDay ? "" : (occurrence.startTime ?? ""),
        title: entryTitle(occurrence),
        detail: [time, people.join(", ")].filter((part) => part.length > 0).join(" · ") || undefined,
        icon: KIND_ICONS[occurrence.kind],
      };
    }),
  );
}

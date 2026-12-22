import type { NamespaceCatalog } from "@toon/shared";

/** The section tabs (ADR 0020). */
export const calendarNavDe = {
  "calendar.nav.overview": "Agenda",
  "calendar.nav.month": "Monat",
  "calendar.nav.tasks": "Aufgaben",
  "calendar.nav.cars": "Autos",
  "calendar.nav.waste": "Müllabfuhr",
  "calendar.nav.feed": "Kalender-Abo",
} as const satisfies NamespaceCatalog<"calendar">;

export type CalendarNavCatalog = typeof calendarNavDe;

import type { NamespaceCatalog } from "@toon/shared";

/** Agenda (`/calendar`, ADR 0020): the week strip, the days, the car and pickup cards. */
export const calendarAgendaDe = {
  "calendar.agenda.previousWeek": "Vorherige Woche",
  "calendar.agenda.nextWeek": "Nächste Woche",
  "calendar.agenda.overdue": "Überfällig",
  "calendar.agenda.empty.title": "Nichts geplant",
  "calendar.agenda.empty.description": "In den nächsten 14 Tagen steht nichts an.",
  "calendar.agenda.today.empty": "Heute steht nichts an.",
  "calendar.agenda.evening": "Abend",
  "calendar.agenda.putOut": "{waste} rausstellen",
  "calendar.agenda.pickup": "Abholung",
  "calendar.agenda.pickupTomorrow": "Abholung morgen",
  "calendar.agenda.cars.title": "Autos",
  "calendar.agenda.cars.manage": "Autos verwalten",
  "calendar.agenda.cars.none": "Noch kein Auto angelegt.",
  "calendar.agenda.cars.free": "frei",
  "calendar.agenda.cars.freeToday": "{car} ist heute frei",
  "calendar.agenda.cars.next": "nächste Buchung: {date}",
  "calendar.agenda.pickups.title": "Nächste Abholungen",
} as const satisfies NamespaceCatalog<"calendar">;

export type CalendarAgendaCatalog = typeof calendarAgendaDe;

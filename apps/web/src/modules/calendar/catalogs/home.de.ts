import type { NamespaceCatalog } from "@toon/shared";

/** The Home block, the status line and the create sheet (ADR 0020). */
export const calendarHomeDe = {
  "calendar.home.putOut": "Heute rausstellen",
  "calendar.home.done": "Steht draußen",
  "calendar.home.nothingToday": "Heute steht nichts an",
  "calendar.home.today": { one: "Heute: 1 Eintrag", other: "Heute: {count} Einträge" },
} as const satisfies NamespaceCatalog<"calendar">;

export type CalendarHomeCatalog = typeof calendarHomeDe;

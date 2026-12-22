import type { LocaleCatalog } from "@toon/shared";
import type { CalendarHomeCatalog } from "./home.de.ts";

export const calendarHomeEn: LocaleCatalog<CalendarHomeCatalog> = {
  "calendar.home.putOut": "Put out today",
  "calendar.home.done": "It is outside",
  "calendar.home.nothingToday": "Nothing on today",
  "calendar.home.today": { one: "Today: 1 entry", other: "Today: {count} entries" },
};

/**
 * The calendar module's web manifest (SPEC §2, D6, D9; docs/modules/calendar.md §4; ADR 0016; plan m8 P24). Listed
 * in `modules/index.ts`; nothing outside this directory knows the module's routes, screens, query keys or catalogs
 * except through this object.
 *
 * LITERAL-TYPED ON PURPOSE: no type annotation, only `satisfies WebModule<"calendar">`, so `WEB_MODULES` keeps the
 * concrete route tree type (the registered router tree stays strict) and the catalogs keep their literal keys.
 *
 * STATIC IMPORT GRAPH (CLAUDE.md "A module owns its layout route and its static import graph stays shell-free"):
 * this file, `routes.tsx`, `TodayBlock.tsx`, `StatusLine.tsx` and the catalogs never import the module registry, the shell (the layout
 * components, `use-nav-items`) or a screen. `persist.test.ts` imports this manifest FIRST on purpose.
 *
 * Navigation (ADR 0020): six sections as tabs in the header band; the create sheet opens `/calendar/new?kind=…`.
 *
 * Offline (P24): the reads persist; writes are online only, so there is no outbox (`persistMutationNamespaces`,
 * `mutationDefaults`) and no `enableDialog` (the module needs no settings) or `settingsSections`.
 */
import { CalendarDays, CalendarSync, Car, CheckSquare, LayoutList, Trash2 } from "lucide-react";
import type { WebModule } from "@/modules/types";
import { calendarDe, calendarEn } from "./catalogs/index.ts";
import { calendarDayItems } from "./lib/day-items";
import { calendarRouteTree } from "./routes";
import { CalendarStatusLine } from "./StatusLine";
import { PutOutBlock } from "./TodayBlock";

export const calendarModule = {
  id: "calendar",
  nameKey: "calendar.module.name",
  icon: CalendarDays,
  basePath: "/calendar",
  route: calendarRouteTree,
  tone: "apricot",
  sections: [
    { to: "/calendar", labelKey: "calendar.nav.overview", icon: LayoutList, exact: true },
    { to: "/calendar/month", labelKey: "calendar.nav.month", icon: CalendarDays, exact: false },
    { to: "/calendar/tasks", labelKey: "calendar.nav.tasks", icon: CheckSquare, exact: false },
    { to: "/calendar/cars", labelKey: "calendar.nav.cars", icon: Car, exact: false },
    { to: "/calendar/waste", labelKey: "calendar.nav.waste", icon: Trash2, exact: false },
    { to: "/calendar/feed", labelKey: "calendar.nav.feed", icon: CalendarSync, exact: false },
  ],
  createActions: [
    { labelKey: "calendar.common.kind.event", icon: CalendarDays, to: "/calendar/new", search: { kind: "event" } },
    { labelKey: "calendar.common.kind.task", icon: CheckSquare, to: "/calendar/new", search: { kind: "task" } },
    { labelKey: "calendar.common.kind.car", icon: Car, to: "/calendar/new", search: { kind: "car" } },
  ],
  todayBlocks: [{ id: "waste", size: "small", component: PutOutBlock }],
  dayItems: calendarDayItems,
  statusLine: CalendarStatusLine,
  /**
   * What is persisted for offline reading (SPEC D9, P24). Keys are `["toon","household",<id>,"calendar",<segment>,…]`
   * (`lib/queries.ts` `calendarKeys`): the occurrence lists (with their `members`, so names and colours render
   * offline), the series, one series, the cars and the waste overview. Never the subscription link (`feed`, plan
   * m9 P17): its `lastUsedAt` must be live.
   */
  persistQueryAllowList: [
    { scope: "household", path: ["calendar", "occurrences"] },
    { scope: "household", path: ["calendar", "entries"] },
    { scope: "household", path: ["calendar", "entry"] },
    { scope: "household", path: ["calendar", "resources"] },
    { scope: "household", path: ["calendar", "waste"] },
  ],
  catalogs: { de: calendarDe, en: calendarEn },
} satisfies WebModule<"calendar">;

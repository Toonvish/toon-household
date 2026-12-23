/**
 * The pantry module's web manifest (SPEC §2, D6, D9; ADR 0022; docs/modules/pantry.md). Literal-typed on purpose (only
 * `satisfies`), and its static import graph never reaches the module registry, the shell or a screen.
 *
 * Offline: the one read persists; writes are online only, so there is no outbox.
 */
import { CalendarClock, Package, Refrigerator, ShoppingBasket } from "lucide-react";
import type { WebModule } from "@/modules/types";
import { pantryDe } from "./catalogs/de.ts";
import { pantryEn } from "./catalogs/en.ts";
import { pantryDayItems } from "./lib/day-items";
import { pantryRouteTree } from "./routes";
import { PantryStatusLine } from "./StatusLine";
import { UseUpBlock } from "./TodayBlock";

export const pantryModule = {
  id: "pantry",
  nameKey: "pantry.module.name",
  icon: Refrigerator,
  basePath: "/pantry",
  route: pantryRouteTree,
  tone: "aqua",
  sections: [
    { to: "/pantry", labelKey: "pantry.nav.stock", icon: Package, exact: true },
    { to: "/pantry/expiring", labelKey: "pantry.nav.expiring", icon: CalendarClock, exact: false },
    { to: "/pantry/restock", labelKey: "pantry.nav.restock", icon: ShoppingBasket, exact: false },
  ],
  createActions: [{ labelKey: "pantry.common.add", icon: Refrigerator, to: "/pantry/new" }],
  todayBlocks: [{ id: "use-up", size: "small", component: UseUpBlock }],
  dayItems: pantryDayItems,
  statusLine: PantryStatusLine,
  persistQueryAllowList: [{ scope: "household", path: ["pantry", "items"] }],
  catalogs: { de: pantryDe, en: pantryEn },
} satisfies WebModule<"pantry">;

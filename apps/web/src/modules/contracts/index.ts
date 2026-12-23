/**
 * The contracts module's web manifest (SPEC §2, D6, D9; ADR 0022; docs/modules/contracts.md). Literal-typed on purpose (only
 * `satisfies`), and its static import graph never reaches the module registry, the shell or a screen (CLAUDE.md "A module
 * owns its layout route and its static import graph stays shell-free").
 *
 * Offline: the one read persists; writes are online only, so there is no outbox.
 */
import { CalendarClock, FileText, WashingMachine } from "lucide-react";
import type { WebModule } from "@/modules/types";
import { contractsDe } from "./catalogs/de.ts";
import { contractsEn } from "./catalogs/en.ts";
import { contractsDayItems } from "./lib/day-items";
import { contractsRouteTree } from "./routes";
import { ContractsStatusLine } from "./StatusLine";
import { DeadlineBlock } from "./TodayBlock";

export const contractsModule = {
  id: "contracts",
  nameKey: "contracts.module.name",
  icon: FileText,
  basePath: "/contracts",
  route: contractsRouteTree,
  tone: "violet",
  sections: [
    { to: "/contracts", labelKey: "contracts.nav.deadlines", icon: CalendarClock, exact: true },
    { to: "/contracts/list", labelKey: "contracts.nav.contracts", icon: FileText, exact: false },
    { to: "/contracts/devices", labelKey: "contracts.nav.devices", icon: WashingMachine, exact: false },
  ],
  createActions: [
    { labelKey: "contracts.create.contract", icon: FileText, to: "/contracts/list/new" },
    { labelKey: "contracts.create.device", icon: WashingMachine, to: "/contracts/devices/new" },
  ],
  todayBlocks: [{ id: "deadline", size: "small", component: DeadlineBlock }],
  dayItems: contractsDayItems,
  statusLine: ContractsStatusLine,
  persistQueryAllowList: [{ scope: "household", path: ["contracts", "overview"] }],
  catalogs: { de: contractsDe, en: contractsEn },
} satisfies WebModule<"contracts">;

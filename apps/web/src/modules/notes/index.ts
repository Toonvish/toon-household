/**
 * The notes module's web manifest (SPEC §2, D6, D9; ADR 0022; docs/modules/notes.md). Literal-typed on purpose (only
 * `satisfies`), and its static import graph never reaches the module registry, the shell or a screen.
 *
 * Offline: the one read persists; writes are online only, so there is no outbox.
 */
import { Archive, ListChecks, NotebookPen } from "lucide-react";
import type { WebModule } from "@/modules/types";
import { notesDe } from "./catalogs/de.ts";
import { notesEn } from "./catalogs/en.ts";
import { notesRouteTree } from "./routes";
import { notesSharedRoutes } from "./shared-routes";
import { NotesStatusLine } from "./StatusLine";
import { PinnedListBlock } from "./TodayBlock";

export const notesModule = {
  id: "notes",
  nameKey: "notes.module.name",
  icon: NotebookPen,
  basePath: "/notes",
  route: notesRouteTree,
  sharedRoutes: notesSharedRoutes,
  tone: "pink",
  sections: [
    { to: "/notes", labelKey: "notes.nav.all", icon: NotebookPen, exact: true },
    { to: "/notes/lists", labelKey: "notes.nav.lists", icon: ListChecks, exact: false },
    { to: "/notes/archive", labelKey: "notes.nav.archive", icon: Archive, exact: false },
  ],
  createActions: [
    { labelKey: "notes.create.text", icon: NotebookPen, to: "/notes/new", search: { kind: "text" } },
    { labelKey: "notes.create.list", icon: ListChecks, to: "/notes/new", search: { kind: "list" } },
  ],
  todayBlocks: [{ id: "pinned", size: "row", component: PinnedListBlock }],
  statusLine: NotesStatusLine,
  persistQueryAllowList: [{ scope: "household", path: ["notes", "entries"] }],
  catalogs: { de: notesDe, en: notesEn },
} satisfies WebModule<"notes">;

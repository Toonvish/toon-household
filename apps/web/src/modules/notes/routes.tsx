/**
 * The notes module's route tree (docs/modules/notes.md, ADR 0022), below `householdScopedRoute`: `/notes` (Alle),
 * `/notes/lists`, `/notes/archive`, `/notes/new?kind=`, `/notes/$noteId` and `/notes/$noteId/edit`. Screens are
 * `lazyRouteComponent`s, which keeps this file's static import graph clear of the shell.
 */
import { createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { moduleLayoutComponent } from "@/modules/layout";
import { householdScopedRoute, pick } from "@/route-roots";

export const notesLayoutRoute = createRoute({
  getParentRoute: () => householdScopedRoute,
  path: "/notes",
  component: moduleLayoutComponent("notes"),
});

const allRoute = createRoute({
  getParentRoute: () => notesLayoutRoute,
  path: "/",
  component: lazyRouteComponent(() => import("./features/NotesPage"), "NotesPage"),
});

const listsRoute = createRoute({
  getParentRoute: () => notesLayoutRoute,
  path: "lists",
  component: lazyRouteComponent(() => import("./features/ListsPage"), "ListsPage"),
});

const archiveRoute = createRoute({
  getParentRoute: () => notesLayoutRoute,
  path: "archive",
  component: lazyRouteComponent(() => import("./features/ArchivePage"), "ArchivePage"),
});

const newRoute = createRoute({
  getParentRoute: () => notesLayoutRoute,
  path: "new",
  validateSearch: (search: Record<string, unknown>) => pick(search, ["kind"] as const),
  component: lazyRouteComponent(() => import("./features/NewNotePage"), "NewNotePage"),
});

const noteRoute = createRoute({
  getParentRoute: () => notesLayoutRoute,
  path: "$noteId",
  component: lazyRouteComponent(() => import("./features/NotePage"), "NotePage"),
});

const editRoute = createRoute({
  getParentRoute: () => notesLayoutRoute,
  path: "$noteId/edit",
  component: lazyRouteComponent(() => import("./features/EditNotePage"), "EditNotePage"),
});

/** The manifest's `route`. */
export const notesRouteTree = notesLayoutRoute.addChildren([
  allRoute,
  listsRoute,
  archiveRoute,
  newRoute,
  noteRoute,
  editRoute,
]);

/** The pages behind a note's share link (ADR 0023), below `sharedRoute`: outside the shell, no session. */
import { createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { sharedRoute } from "@/route-roots";

const noteRoute = createRoute({
  getParentRoute: () => sharedRoute,
  path: "notes/$token",
  component: lazyRouteComponent(() => import("./features/SharedNotePage"), "SharedNotePage"),
});

const editRoute = createRoute({
  getParentRoute: () => sharedRoute,
  path: "notes/$token/edit",
  component: lazyRouteComponent(() => import("./features/SharedNoteEditPage"), "SharedNoteEditPage"),
});

/** The manifest's `sharedRoutes`. */
export const notesSharedRoutes = [noteRoute, editRoute] as const;

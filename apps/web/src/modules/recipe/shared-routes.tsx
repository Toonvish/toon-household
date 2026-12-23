/** The page behind a recipe's share link (ADR 0023), below `sharedRoute`: outside the shell, no session. */
import { createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { sharedRoute } from "@/route-roots";

const recipeRoute = createRoute({
  getParentRoute: () => sharedRoute,
  path: "recipe/$token",
  component: lazyRouteComponent(() => import("./features/recipes/SharedRecipePage")),
});

/** The manifest's `sharedRoutes`. */
export const recipeSharedRoutes = [recipeRoute] as const;

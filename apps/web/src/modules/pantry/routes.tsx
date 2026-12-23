/**
 * The pantry module's route tree (docs/modules/pantry.md, ADR 0022), below `householdScopedRoute`: `/pantry` (Vorrat),
 * `/pantry/expiring`, `/pantry/restock`, `/pantry/new?place=` and `/pantry/items/$itemId`. Screens are
 * `lazyRouteComponent`s, which keeps this file's static import graph clear of the shell.
 */
import { createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { moduleLayoutComponent } from "@/modules/layout";
import { householdScopedRoute, pick } from "@/route-roots";

export const pantryLayoutRoute = createRoute({
  getParentRoute: () => householdScopedRoute,
  path: "/pantry",
  component: moduleLayoutComponent("pantry"),
});

const stockRoute = createRoute({
  getParentRoute: () => pantryLayoutRoute,
  path: "/",
  component: lazyRouteComponent(() => import("./features/PantryPage"), "PantryPage"),
});

const expiringRoute = createRoute({
  getParentRoute: () => pantryLayoutRoute,
  path: "expiring",
  component: lazyRouteComponent(() => import("./features/ExpiringPage"), "ExpiringPage"),
});

const restockRoute = createRoute({
  getParentRoute: () => pantryLayoutRoute,
  path: "restock",
  component: lazyRouteComponent(() => import("./features/RestockPage"), "RestockPage"),
});

const newRoute = createRoute({
  getParentRoute: () => pantryLayoutRoute,
  path: "new",
  validateSearch: (search: Record<string, unknown>) => pick(search, ["place"] as const),
  component: lazyRouteComponent(() => import("./features/NewItemPage"), "NewItemPage"),
});

const itemRoute = createRoute({
  getParentRoute: () => pantryLayoutRoute,
  path: "items/$itemId",
  component: lazyRouteComponent(() => import("./features/ItemPage"), "ItemPage"),
});

/** The manifest's `route`. */
export const pantryRouteTree = pantryLayoutRoute.addChildren([
  stockRoute,
  expiringRoute,
  restockRoute,
  newRoute,
  itemRoute,
]);

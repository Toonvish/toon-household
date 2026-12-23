/**
 * The contracts module's route tree (docs/modules/contracts.md, ADR 0022), below `householdScopedRoute`:
 *
 *   /contracts                               Fristen
 *   /contracts/list                          Verträge
 *   /contracts/list/new                      Neuer Vertrag
 *   /contracts/list/$contractId(/edit)       one contract
 *   /contracts/devices                       Geräte
 *   /contracts/devices/new                   Neues Gerät
 *   /contracts/devices/$deviceId(/edit)      one device
 *
 * Screens are `lazyRouteComponent`s, which keeps this file's static import graph clear of the shell (CLAUDE.md "A module
 * owns its layout route and its static import graph stays shell-free"). Each screen is the named export equal to its file.
 */
import { createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { moduleLayoutComponent } from "@/modules/layout";
import { householdScopedRoute } from "@/route-roots";

export const contractsLayoutRoute = createRoute({
  getParentRoute: () => householdScopedRoute,
  path: "/contracts",
  component: moduleLayoutComponent("contracts"),
});

const deadlinesRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "/",
  component: lazyRouteComponent(() => import("./features/deadlines/DeadlinesPage"), "DeadlinesPage"),
});

const contractsRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "list",
  component: lazyRouteComponent(() => import("./features/contracts/ContractsPage"), "ContractsPage"),
});

const newContractRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "list/new",
  component: lazyRouteComponent(() => import("./features/contracts/NewContractPage"), "NewContractPage"),
});

const contractRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "list/$contractId",
  component: lazyRouteComponent(() => import("./features/contracts/ContractPage"), "ContractPage"),
});

const editContractRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "list/$contractId/edit",
  component: lazyRouteComponent(() => import("./features/contracts/EditContractPage"), "EditContractPage"),
});

const devicesRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "devices",
  component: lazyRouteComponent(() => import("./features/devices/DevicesPage"), "DevicesPage"),
});

const newDeviceRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "devices/new",
  component: lazyRouteComponent(() => import("./features/devices/NewDevicePage"), "NewDevicePage"),
});

const deviceRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "devices/$deviceId",
  component: lazyRouteComponent(() => import("./features/devices/DevicePage"), "DevicePage"),
});

const editDeviceRoute = createRoute({
  getParentRoute: () => contractsLayoutRoute,
  path: "devices/$deviceId/edit",
  component: lazyRouteComponent(() => import("./features/devices/EditDevicePage"), "EditDevicePage"),
});

/** The manifest's `route`. */
export const contractsRouteTree = contractsLayoutRoute.addChildren([
  deadlinesRoute,
  contractsRoute,
  newContractRoute,
  contractRoute,
  editContractRoute,
  devicesRoute,
  newDeviceRoute,
  deviceRoute,
  editDeviceRoute,
]);

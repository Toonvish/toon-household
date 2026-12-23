import { House, LayoutGrid, type LucideIcon } from "lucide-react";
import { SHARED_PATH_PREFIX, type ModuleId } from "@toon/shared";
import type { MessageKey } from "@/lib/i18n";
import type { ModuleTone, WebModule } from "@/modules/types";

/**
 * Every path a nav item may point at: Home, the module overview (`/modules`), the core screens behind it, a module's
 * base path or any path below it.
 *
 * HOW `to` STAYS TYPED WITH MODULE-CONTRIBUTED PATHS. A typo in a module prefix fails the type check where the item is
 * DECLARED (in the module manifest); the renderers pass it through {@link linkTo}, which widens it to `string`, because
 * TanStack only checks literals. A path that has no route still renders `NotFoundPage`, the router's job.
 */
export type NavPath =
  "/" | "/modules" | "/settings" | "/households" | `/households/${string}` | `/${ModuleId}` | `/${ModuleId}/${string}`;

export interface NavItem {
  to: NavPath;
  /**
   * A catalog key, not a translated string (§10 rule 8): resolving it at IMPORT time would freeze the label at whatever
   * locale was active on first load.
   */
  labelKey: MessageKey;
  icon: LucideIcon;
  /** Home and a module's home match exactly; the rest match their subtree. */
  exact: boolean;
  /**
   * Sub-screens that still count as the section itself, so the section tabs and the dock stay (the open shopping
   * list). Every other path below a section is a screen of its own: a back arrow, no tabs, no dock.
   */
  includes?: (pathname: string) => boolean;
}

/** The one widening from {@link NavPath} to `<Link to>` (see the note on `NavPath`). */
export function linkTo(path: NavPath): string {
  return path;
}

/** The core's tone and the ones a module may own (`styles/theme.css`). */
export type Tone = "sun" | ModuleTone;

/** Heute (`/`), module-less (SPEC §5): the first item of the dock. */
export const HOME_NAV_ITEM: NavItem = { to: "/", labelKey: "home.nav.label", icon: House, exact: true };

/** Alle (`/modules`): every module, then Gruppen, Profil and the module settings. The last item of the dock. */
export const ALL_NAV_ITEM: NavItem = { to: "/modules", labelKey: "common.nav.all", icon: LayoutGrid, exact: false };

/**
 * At most this many modules get a place in the dock (ADR 0020): Heute, three modules, Alle and the round + fit 360 px.
 * A further module is reached through Alle, which lists every one; the dock never grows.
 */
export const MAX_DOCK_MODULES = 3;

/** The core screens that live behind Alle. */
const CORE_SCREENS = ["/modules", "/settings", "/households"] as const;

export interface NavContext {
  /** The current location's pathname. */
  pathname: string;
  /** The build's modules (`WEB_MODULES`), passed in, never read at import time. */
  modules: readonly WebModule[];
  /** The ACTIVE HOUSEHOLD's enabled modules (`household.modules`, SPEC §2). Unknown ids are ignored. */
  enabledModuleIds: readonly string[];
}

export interface DockItem extends NavItem {
  tone: Tone;
  isActive: boolean;
}

function below(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * The module whose `basePath` prefixes `pathname`, if any: the active module (SPEC §5). The page behind a share link,
 * `/shared/notes/…`, speaks its module's colour too (ADR 0023).
 */
export function activeModule(pathname: string, modules: readonly WebModule[]): WebModule | undefined {
  return modules.find(
    ({ basePath }) => below(pathname, basePath) || below(pathname, `${SHARED_PATH_PREFIX}${basePath}`),
  );
}

/**
 * The constant destinations of the dock (phones, portrait tablets) and the rail (from `lg`): Heute, the first three
 * enabled modules in registry order, Alle. The SAME on every screen; what changes inside a module are its section tabs.
 * A FUNCTION, not a module-level constant over `WEB_MODULES`, which a manifest's import graph would read mid-cycle.
 */
export function dockItems({ pathname, modules, enabledModuleIds }: NavContext): readonly DockItem[] {
  const docked = modules.filter((module) => enabledModuleIds.includes(module.id)).slice(0, MAX_DOCK_MODULES);
  const current = activeModule(pathname, modules);
  const inDock = current !== undefined && docked.includes(current);
  return [
    { ...HOME_NAV_ITEM, tone: "sun", isActive: pathname === "/" },
    ...docked.map((module): DockItem => ({
      to: module.basePath,
      labelKey: module.nameKey,
      icon: module.icon,
      exact: false,
      tone: module.tone,
      isActive: module === current,
    })),
    // A module that has no place in the dock is one of Alle's.
    {
      ...ALL_NAV_ITEM,
      tone: "sun",
      isActive: CORE_SCREENS.some((path) => below(pathname, path)) || (current !== undefined && !inDock),
    },
  ];
}

/** The section of `module` the location IS (its root, or a sub-screen the section `includes`). */
export function sectionRoot(pathname: string, module: WebModule): NavItem | undefined {
  return module.sections.find((section) => section.to === pathname || section.includes?.(pathname) === true);
}

/**
 * Whether the location is a top-level screen: it shows the dock, and inside a module the section tabs. Everything else
 * (a detail, a form, a review) is one step deeper and shows a back arrow and its own action bar instead.
 */
export function isTopScreen(pathname: string, modules: readonly WebModule[]): boolean {
  const current = activeModule(pathname, modules);
  if (current) return sectionRoot(pathname, current) !== undefined;
  return pathname === "/" || CORE_SCREENS.some((path) => pathname === path);
}

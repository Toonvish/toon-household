import { useRouterState } from "@tanstack/react-router";
import { useSession } from "@/lib/session";
import { WEB_MODULES } from "@/modules";
import type { WebModule } from "@/modules/types";
import { activeModule, dockItems, isTopScreen, type DockItem, type Tone } from "./nav-items";

export interface ShellNav {
  pathname: string;
  /** The module the location belongs to. */
  module: WebModule | undefined;
  /** The colour the whole page speaks: the active module's tone, else the core's. */
  tone: Tone;
  /** Heute, the docked modules, Alle. */
  dock: readonly DockItem[];
  /** A top-level screen: dock and section tabs are shown. */
  isTop: boolean;
}

/** The current pathname without a trailing slash (`/recipe/` is `/recipe`). */
function normalized(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

/**
 * The shell's navigation for the current location, computed at RENDER time from `WEB_MODULES` (no module-level
 * constant over the registry) and the active household's enabled modules (`households[].modules` of `/api/auth/me`).
 */
export function useShellNav(): ShellNav {
  const pathname = normalized(useRouterState({ select: (state) => state.location.pathname }));
  const enabledModuleIds = useSession().activeHousehold?.modules ?? [];
  const modules: readonly WebModule[] = WEB_MODULES;
  const module = activeModule(pathname, modules);
  return {
    pathname,
    module,
    tone: module?.tone ?? "sun",
    dock: dockItems({ pathname, modules, enabledModuleIds }),
    isTop: isTopScreen(pathname, modules),
  };
}

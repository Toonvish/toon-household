/**
 * The household's shopping list for a module that does not own it (ADR 0022): whichever manifest offers `useShoppingTarget`
 * (recipe). For lazy screens only: it reads the registry, so nothing in a manifest's static graph may import it.
 */
import { useActiveHousehold } from "@/lib/session";
import { WEB_MODULES } from "./index";
import { isModuleEnabled } from "./enabled";
import type { ShoppingTarget, WebModule } from "./types";

const useNoTarget = (): null => null;

/** `null`: no such module, not enabled in this household, or no list. */
export function useShoppingTarget(): ShoppingTarget | null {
  const { household } = useActiveHousehold();
  // The registry never changes while the app runs, so this is the same hook on every render.
  const module = (WEB_MODULES as readonly WebModule[]).find((candidate) => candidate.useShoppingTarget !== undefined);
  const useTarget = module?.useShoppingTarget ?? useNoTarget;
  const enabled = module !== undefined && household != null && isModuleEnabled(household.modules, module.id);
  return useTarget(enabled ? household.id : null);
}

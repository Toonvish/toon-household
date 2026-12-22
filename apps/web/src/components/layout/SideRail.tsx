import { Link } from "@tanstack/react-router";
import { HouseholdSwitcher } from "@/core/features/households/HouseholdSwitcher";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { CreateButton } from "./Dock";
import { linkTo, type DockItem } from "./nav-items";

/**
 * The left rail (>= lg, ADR 0020): the dock turned upright. The + first, the same items, the household at the foot.
 * `data-app-shell` makes the print stylesheets' `aside[data-app-shell]` rule match.
 */
export function SideRail({ items, onCreate }: { items: readonly DockItem[]; onCreate: () => void }) {
  const t = useT();
  return (
    <aside
      data-app-shell
      className="fixed inset-y-0 left-0 z-30 hidden w-rail flex-col items-center gap-5 overflow-y-auto bg-surface px-3 py-6 lg:flex"
    >
      <CreateButton onClick={onCreate} className="size-17" />
      <nav aria-label={t("common.nav.mainNavLabel")} className="w-full">
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.to} data-tone={item.tone}>
              <Link
                to={linkTo(item.to)}
                aria-current={item.isActive ? "page" : undefined}
                className={cn(
                  "flex h-17 flex-col items-center justify-center gap-1 rounded-card text-sm transition-colors duration-150",
                  item.isActive
                    ? cn("font-bold", item.to === "/modules" ? "bg-fg text-bg" : "bg-tone text-on-tone")
                    : "font-medium text-fg hover:bg-surface-2",
                )}
              >
                <item.icon className="size-6" strokeWidth={item.isActive ? 2.2 : 1.9} aria-hidden="true" />
                <span className="max-w-full truncate px-1">{t(item.labelKey)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <HouseholdSwitcher maxFaces={2} className="mt-auto" />
    </aside>
  );
}

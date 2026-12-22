import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { linkTo, type DockItem } from "./nav-items";

export interface DockProps {
  items: readonly DockItem[];
  onCreate: () => void;
}

/**
 * The floating dock (< lg, ADR 0020): Heute, up to three modules, Alle, and beside it the round + in the colour of
 * where you are. It never changes its items inside a module. The fade behind it keeps rows from running into it.
 *
 * It sits `--tabbar-h` high above the safe area; anything sticky uses `.bottom-tabbar`, never `bottom-0`.
 */
export function Dock({ items, onCreate }: DockProps) {
  const t = useT();
  return (
    <nav
      data-app-shell
      aria-label={t("common.nav.mainNavLabel")}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 pb-safe lg:hidden"
    >
      <div aria-hidden="true" className="dock-fade absolute inset-x-0 bottom-0 h-32" />
      <div className="relative mx-auto flex max-w-lg items-center gap-2 px-3 pb-3">
        <ul className="pointer-events-auto flex min-w-0 flex-1 rounded-full bg-dock p-1 shadow-pop">
          {items.map((item) => (
            <li key={item.to} className="min-w-0 flex-1" data-tone={item.tone}>
              <Link
                to={linkTo(item.to)}
                aria-current={item.isActive ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 transition-colors duration-150",
                  item.isActive
                    ? cn("font-bold text-on-tone", item.to === "/modules" ? "bg-white" : "bg-tone")
                    : "font-medium text-white/90",
                )}
              >
                <item.icon className="size-5.5" strokeWidth={item.isActive ? 2.2 : 1.9} aria-hidden="true" />
                <span className="max-w-full truncate text-micro">{t(item.labelKey)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <CreateButton onClick={onCreate} className="pointer-events-auto size-16 shadow-pop" />
      </div>
    </nav>
  );
}

/** The round + that opens the "Was kommt dazu?" sheet; the dock and the rail share it. */
export function CreateButton({ onClick, className }: { onClick: () => void; className?: string }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("home.create.open")}
      aria-haspopup="dialog"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-tone text-on-tone transition-transform duration-150 active:scale-95",
        className,
      )}
    >
      <Plus className="size-7" strokeWidth={2.4} aria-hidden="true" />
    </button>
  );
}

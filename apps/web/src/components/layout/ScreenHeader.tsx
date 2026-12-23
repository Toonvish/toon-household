import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { hasLongWord } from "@/lib/long-word";
import { AppLink } from "@/lib/nav";
import { paintBrowserBar } from "@/lib/theme";
import { linkTo, sectionRoot } from "./nav-items";
import { useShellNav } from "./use-nav-items";

export interface BackTarget {
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string | undefined>;
  label: string;
}

export interface ScreenHeaderProps {
  /** Default: the active module's name, which is what a section screen shows (its tab names the section). */
  title?: ReactNode;
  /** A quiet addition to the title: a count, a year. */
  meta?: ReactNode;
  description?: ReactNode;
  /** The arrow in front of the title, on every screen one step below a section. */
  back?: BackTarget;
  /** Icon buttons on the right, at most three. */
  actions?: ReactNode;
  /** Whatever the section says first (the balance, a week strip), between the title and the tabs. */
  children?: ReactNode;
}

/**
 * The top of EVERY shell screen (ADR 0020, replacing the phone header row of ADR 0010): inside a module a band in the
 * module's colour with the title, the actions and the module's section tabs; outside a module the same row without a
 * band. The tabs appear on the section roots only, so a detail screen has a back arrow instead.
 *
 * A `<header data-app-shell>` on purpose: `print.css` hides exactly that. The band covers the status bar's inset
 * (`--inset-top`), and paints the browser's own bar in its colour while it is mounted.
 *
 * It reads the registry through `useShellNav`, so the manifest graph (`index.ts`, `routes.tsx`, Home blocks, settings
 * sections) must never import it; screens are lazy and may.
 */
export function ScreenHeader({ title, meta, description, back, actions, children }: ScreenHeaderProps) {
  const t = useT();
  const { module, pathname } = useShellNav();
  const ref = useRef<HTMLElement | null>(null);
  const inModule = module !== undefined;
  const root = module ? sectionRoot(pathname, module) : undefined;

  useEffect(() => (inModule ? paintBrowserBar(ref.current) : undefined), [inModule]);

  return (
    <header
      ref={ref}
      data-app-shell
      className={cn(
        "bleed-gutter-inset flex flex-col gap-3 pt-[calc(var(--inset-top)+1rem)]",
        inModule
          ? "rounded-b-sheet bg-band pb-3.5 text-band-fg [--well:var(--band-chip)] lg:pt-6"
          : "pb-1 text-fg lg:pt-8",
      )}
    >
      <div className="flex min-h-12 items-center gap-2">
        {back ? (
          <AppLink
            to={back.to}
            params={back.params}
            search={back.search}
            aria-label={back.label}
            title={back.label}
            className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-band-chip"
          >
            <ArrowLeft className="size-6" aria-hidden="true" />
          </AppLink>
        ) : null}
        <div className="min-w-0 flex-1">
          <h1
            className={cn(
              "font-display font-bold break-words hyphens-auto",
              !back && "text-display-2xl lg:text-display-3xl",
              back && "lg:text-display-xl",
              back && (typeof title === "string" && hasLongWord(title, 12) ? "text-display-md" : "text-display-lg"),
            )}
          >
            {title ?? (module ? t(module.nameKey) : null)}
            {meta ? <span className="ml-2 text-xl font-semibold tracking-normal opacity-80">{meta}</span> : null}
          </h1>
        </div>
        {actions ? <div className="-mr-2 flex shrink-0 items-center gap-1">{actions}</div> : null}
      </div>
      {description ? <p className="text-control opacity-80">{description}</p> : null}
      {children}
      {module && root ? <SectionTabs items={module.sections} active={root} label={t(module.nameKey)} /> : null}
    </header>
  );
}

function SectionTabs({
  items,
  active,
  label,
}: {
  items: NonNullable<ReturnType<typeof useShellNav>["module"]>["sections"];
  active: { to: string };
  label: string;
}) {
  const t = useT();
  const activeRef = useRef<HTMLAnchorElement | null>(null);
  // The row scrolls: with five sections the active one may start outside the view.
  useEffect(() => {
    const tab = activeRef.current;
    const row = tab?.closest("ul");
    if (tab && row) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [active.to]);

  return (
    <nav aria-label={label} className="bleed-gutter">
      <ul className="no-scrollbar relative flex gap-0.5 overflow-x-auto px-3">
        {items.map((item) => {
          const current = item.to === active.to;
          return (
            <li key={item.to} className="shrink-0">
              <Link
                ref={current ? activeRef : undefined}
                to={linkTo(item.to)}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-full px-4 text-control font-semibold transition-colors duration-150",
                  current ? "bg-brand text-brand-fg" : "hover:bg-band-chip",
                )}
              >
                {t(item.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

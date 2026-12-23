import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AppLink } from "@/lib/nav";

export interface ListRowProps {
  icon: LucideIcon;
  title: ReactNode;
  detail?: ReactNode;
  /** A badge, or an amount over a small line. */
  right?: ReactNode;
  /** The icon in the module's full colour, for a row that wants something now. */
  strong?: boolean;
  /** Without it the row is no link. */
  to?: string;
  params?: Record<string, string>;
  className?: string;
}

/** One thing in a list, the whole row a link: its icon, its name, a line about it, what matters on the right. */
export function ListRow({ icon: Icon, title, detail, right, strong = false, to, params, className }: ListRowProps) {
  const classes = cn("flex min-h-16 items-center gap-3 rounded-card bg-surface py-2.5 pr-4 pl-3 text-fg", className);
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-control",
          strong ? "bg-tone text-on-tone" : "bg-tone-soft text-tone-soft-fg",
        )}
      >
        <Icon className="size-5.5" />
      </span>
      {/* What is on the right goes below the text where both do not fit (a large system font). */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <span className="min-w-0 grow basis-28">
          <span className="block font-bold break-words hyphens-auto">{title}</span>
          {detail ? <span className="block text-sm break-words text-fg-muted">{detail}</span> : null}
        </span>
        {right ? <span className="max-w-full shrink-0 text-right">{right}</span> : null}
      </span>
    </>
  );
  return to ? (
    <AppLink to={to} params={params} className={cn(classes, "transition-colors duration-150 hover:bg-surface-2")}>
      {content}
    </AppLink>
  ) : (
    <div className={classes}>{content}</div>
  );
}

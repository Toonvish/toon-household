/**
 * The pantry's block on Heute: what has to be eaten first (expired or within a week). Nothing urgent, no block. In the
 * manifest's STATIC import graph: no registry, no shell, no screen.
 */
import { useQuery } from "@tanstack/react-query";
import { pantrySoon, todayPlanDate } from "@toon/shared";
import type { ReactElement } from "react";
import { cn } from "@/lib/cn";
import { formatDaysFrom } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { hasLongWord } from "@/lib/long-word";
import { AppLink } from "@/lib/nav";
import { useActiveHousehold } from "@/lib/session";
import { pantryItemsQuery } from "@/modules/pantry/lib/queries";

export function UseUpBlock(): ReactElement | null {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const { data } = useQuery({ ...pantryItemsQuery(householdId ?? ""), enabled: householdId !== null });
  const today = todayPlanDate();
  const soon = data ? pantrySoon(data.items, today) : [];
  const first = soon[0];
  if (!first || first.bestBefore === null) return null;
  const more = soon.length - 1;

  return (
    <AppLink
      to="/pantry/expiring"
      className="flex min-h-43 flex-1 flex-col justify-between gap-3 rounded-block bg-tone p-4.5 text-on-tone"
    >
      <span className="block">
        <span className="eyebrow block">{t("pantry.home.first")}</span>
        <span
          className={cn(
            "mt-1 block font-display font-bold break-words hyphens-auto",
            hasLongWord(first.name, 11) ? "text-lg" : "text-display-md",
          )}
        >
          {first.name}
        </span>
      </span>
      <span className="text-sm">
        {first.bestBefore < today ? `${t("pantry.home.expired")} ` : null}
        {formatDaysFrom(first.bestBefore, today)}
        {more > 0 ? `, ${t("pantry.home.more", { count: more })}` : null}
      </span>
    </AppLink>
  );
}

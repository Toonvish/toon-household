/** Vorrat (`/pantry`): the stock by place, − and + right in the row, a tap on the name opens the entry. */
import { PANTRY_PLACES, type PantryItem, type PantryPlace } from "@toon/shared";
import { Minus, Package, Plus, Search, X } from "lucide-react";
import { useId, useState } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Chip, EmptyState, ErrorState, IconButton, Input, Skeleton, buttonClasses } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatDayNear, formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useCanMutate } from "@/lib/session";
import { NewLink } from "@/modules/pantry/components/NewLink";
import { PLACE_ICONS, matchesName, placeLabel, urgency } from "@/modules/pantry/lib/display";
import { usePantry, useStock } from "@/modules/pantry/lib/queries";

export function PantryPage() {
  const t = useT();
  const { householdId, today, query } = usePantry();
  const { canMutate } = useCanMutate();
  const { step } = useStock(householdId);
  const [chosen, setChosen] = useState<PantryPlace | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  // An entry with 0 is a wish, not stock: Nachkaufen has it.
  const stock = (query.data?.items ?? []).filter((item) => item.quantity > 0);
  const used = PANTRY_PLACES.filter((place) => stock.some((item) => item.place === place));
  const place = chosen !== null && used.includes(chosen) ? chosen : null;
  const shown = stock.filter(
    (item) => (place === null || item.place === place) && (search === null || matchesName(item, search)),
  );

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        actions={
          <>
            {stock.length > 0 ? (
              <IconButton
                label={t(search === null ? "pantry.stock.search" : "pantry.stock.closeSearch")}
                icon={search === null ? <Search /> : <X />}
                aria-expanded={search !== null}
                onClick={() => setSearch(search === null ? "" : null)}
              />
            ) : null}
            <NewLink place={place ?? undefined} />
          </>
        }
      />
      {query.isPending ? (
        <Skeleton lines={6} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : stock.length === 0 ? (
        <EmptyState
          icon={<Package />}
          title={t("pantry.stock.empty.title")}
          description={t("pantry.stock.empty.body")}
          action={
            <AppLink to="/pantry/new" className={buttonClasses()}>
              {t("pantry.common.add")}
            </AppLink>
          }
        />
      ) : (
        <>
          {search !== null ? (
            <Input
              type="search"
              autoFocus
              aria-label={t("pantry.stock.search")}
              placeholder={t("pantry.stock.search")}
              leftIcon={<Search />}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              autoComplete="off"
            />
          ) : null}
          {used.length > 1 ? (
            <div
              role="group"
              aria-label={t("pantry.stock.filter")}
              className="no-scrollbar bleed-gutter-inset flex gap-2 overflow-x-auto"
            >
              <Chip
                className="shrink-0 whitespace-nowrap"
                label={t("pantry.stock.all")}
                selected={place === null}
                onSelect={() => setChosen(null)}
              />
              {used.map((value) => (
                <Chip
                  key={value}
                  className="shrink-0 whitespace-nowrap"
                  label={placeLabel(value)}
                  selected={place === value}
                  onSelect={() => setChosen(value)}
                />
              ))}
            </div>
          ) : null}
          {shown.length === 0 ? <p className="px-1 text-fg-muted">{t("pantry.stock.noMatch")}</p> : null}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
            {PANTRY_PLACES.map((value) => (
              <PlaceSection
                key={value}
                place={value}
                items={shown.filter((item) => item.place === value)}
                today={today}
                disabled={!canMutate}
                onStep={step}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function PlaceSection({
  place,
  items,
  today,
  disabled,
  onStep,
}: {
  place: PantryPlace;
  items: readonly PantryItem[];
  today: string;
  disabled: boolean;
  onStep: (item: PantryItem, delta: number) => void;
}) {
  const t = useT();
  const id = useId();
  const Icon = PLACE_ICONS[place];
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2.5 px-1">
        <Icon aria-hidden="true" className="size-5.5 shrink-0 text-brand-text" />
        <h2 id={id} className="min-w-0 flex-1 font-display text-display-md font-bold break-words">
          {placeLabel(place)}
        </h2>
        <span className="shrink-0 text-sm text-fg-muted">{t("pantry.stock.count", { count: items.length })}</span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          // The buttons go below the name where both do not fit (a large system font).
          <li key={item.id} className="flex flex-wrap items-center justify-end gap-x-2 rounded-card bg-surface pr-2.5">
            <AppLink
              to="/pantry/items/$itemId"
              params={{ itemId: item.id }}
              className="flex min-h-16 min-w-0 grow basis-32 flex-col justify-center rounded-card py-2.5 pl-4.5"
            >
              <span className="block font-bold break-words hyphens-auto">{item.name}</span>
              <DateLine item={item} today={today} />
            </AppLink>
            <div className="flex shrink-0 items-center">
              <IconButton
                variant="surface"
                className="[--well:var(--surface-2)]"
                label={t("pantry.stock.less", { name: item.name })}
                icon={<Minus />}
                disabled={disabled}
                onClick={() => onStep(item, -1)}
              />
              {/* A fixed width, so − and + stand in one column down the list. */}
              <output className="flex w-18 flex-col text-center leading-tight">
                <span className="font-bold tabular-nums">{formatNumber(item.quantity)}</span>
                {item.unit ? <span className="truncate px-0.5 text-micro text-fg-muted">{item.unit}</span> : null}
              </output>
              <IconButton
                variant="surface"
                className="[--well:var(--surface-2)]"
                label={t("pantry.stock.more", { name: item.name })}
                icon={<Plus />}
                disabled={disabled}
                onClick={() => onStep(item, 1)}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DateLine({ item, today }: { item: PantryItem; today: string }) {
  const t = useT();
  const state = urgency(item, today);
  const text =
    item.bestBefore !== null
      ? t("pantry.stock.until", { date: formatDayNear(item.bestBefore, today) })
      : item.storedOn !== null
        ? t("pantry.stock.since", { date: formatDayNear(item.storedOn, today) })
        : null;
  if (text === null) return null;
  return (
    <span
      className={cn(
        "block text-sm",
        state === "expired" ? "text-danger" : state === "soon" ? "text-warning" : "text-fg-muted",
      )}
    >
      {text}
    </span>
  );
}

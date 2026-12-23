/**
 * Nachkaufen (`/pantry/restock`): less there than wanted. The household's shopping list comes from whichever module offers
 * one (`useShoppingTarget`, ADR 0022); without one the screen is just the list of what is missing.
 */
import { pantryMissing, pantryRestock, type PantryItem } from "@toon/shared";
import { Check, ListPlus, PackageCheck, ShoppingBasket } from "lucide-react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Button, EmptyState, ErrorState, IconButton, Skeleton, useToast } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";
import { useCanMutate } from "@/lib/session";
import { NewLink } from "@/modules/pantry/components/NewLink";
import { amountLabel } from "@/modules/pantry/lib/display";
import { usePantry, useStock } from "@/modules/pantry/lib/queries";
import { useShoppingTarget } from "@/modules/shopping";

const lineOf = (item: PantryItem) => ({ name: item.name, quantity: pantryMissing(item), unit: item.unit });

export function RestockPage() {
  const t = useT();
  const toast = useToast();
  const { householdId, query } = usePantry();
  const { canMutate } = useCanMutate();
  const { step } = useStock(householdId);
  const target = useShoppingTarget();
  const items = pantryRestock(query.data?.items ?? []);
  const open = target ? items.filter((item) => !target.has(item.name)) : [];

  function refill(item: PantryItem) {
    step(item, pantryMissing(item));
    toast.success(t("pantry.restock.refilledToast", { name: item.name }));
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ScreenHeader actions={<NewLink />} />
      {query.isPending ? (
        <Skeleton lines={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<PackageCheck />}
          title={t("pantry.restock.empty.title")}
          description={t("pantry.restock.empty.body")}
        />
      ) : (
        <>
          <p className="px-1 text-fg-muted">{t("pantry.restock.intro")}</p>
          <ul className="grid grid-cols-1 gap-1.5 lg:grid-cols-2 lg:gap-2.5">
            {items.map((item) => {
              const listed = target?.has(item.name) ?? false;
              return (
                <li key={item.id} className="on-surface flex items-center gap-1.5 rounded-card bg-surface pr-2.5">
                  <AppLink
                    to="/pantry/items/$itemId"
                    params={{ itemId: item.id }}
                    className="flex min-h-16 min-w-0 flex-1 flex-col justify-center rounded-card py-2.5 pl-4.5"
                  >
                    <span className="block font-bold break-words hyphens-auto">{item.name}</span>
                    <span className="block text-sm break-words text-fg-muted">
                      {t("pantry.restock.have", {
                        have: amountLabel(item.quantity, item.unit),
                        want: formatNumber(item.minQuantity ?? 0),
                      })}
                    </span>
                  </AppLink>
                  <IconButton
                    variant="surface"
                    label={t("pantry.restock.refill", { name: item.name })}
                    icon={<PackageCheck />}
                    disabled={!canMutate}
                    onClick={() => refill(item)}
                  />
                  {target ? (
                    <IconButton
                      className="bg-tone-soft text-tone-soft-fg hover:bg-tone-soft"
                      label={t(listed ? "pantry.restock.onList" : "pantry.restock.toList", {
                        name: item.name,
                        list: target.listName,
                      })}
                      icon={listed ? <Check /> : <ListPlus />}
                      disabled={!canMutate || listed}
                      onClick={() => {
                        target.add([lineOf(item)]);
                        toast.success(t("pantry.restock.addedToast", { name: item.name, list: target.listName }));
                      }}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
          {target ? (
            <>
              <div className="flex-1" />
              <div className="bar-fade sticky bottom-tabbar z-20">
                <Button
                  size="lg"
                  fullWidth
                  leftIcon={<ShoppingBasket aria-hidden="true" className="size-5 shrink-0" />}
                  disabled={!canMutate || open.length === 0}
                  onClick={() => {
                    target.add(open.map(lineOf));
                    toast.success(t("pantry.restock.addedAllToast", { count: open.length, list: target.listName }));
                  }}
                >
                  <span className="min-w-0 truncate">
                    {t(open.length === 0 ? "pantry.restock.allOn" : "pantry.restock.all", { list: target.listName })}
                  </span>
                </Button>
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

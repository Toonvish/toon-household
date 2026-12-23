import { useQuery } from "@tanstack/react-query";
import { pantryRestock, pantrySoon, todayPlanDate } from "@toon/shared";
import { useT } from "@/lib/i18n";
import { useActiveHousehold } from "@/lib/session";
import { pantryItemsQuery } from "@/modules/pantry/lib/queries";

/** "23 Sachen, 3 laufen bald ab", else what to buy, on Alle Module. Shell-free (manifest graph). */
export function PantryStatusLine() {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const { data } = useQuery({ ...pantryItemsQuery(householdId ?? ""), enabled: householdId !== null });
  if (!data) return null;
  if (data.items.length === 0) return <>{t("pantry.status.empty")}</>;
  const soon = pantrySoon(data.items, todayPlanDate()).length;
  const restock = pantryRestock(data.items).length;
  const count = data.items.filter((item) => item.quantity > 0).length;
  const parts = [
    t("pantry.status.count", { count }),
    soon > 0 ? t("pantry.status.soon", { count: soon }) : null,
    soon === 0 && restock > 0 ? t("pantry.status.restock", { count: restock }) : null,
  ];
  return <>{parts.filter((part) => part !== null).join(", ")}</>;
}

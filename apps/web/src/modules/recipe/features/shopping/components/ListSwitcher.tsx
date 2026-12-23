/**
 * The open list's name as the way to the household's other lists, and to the overview. Opening one from here writes the
 * "last opened" key, as the overview's cards do, because that key decides where the next recipe is added.
 */
import { ChevronDown, LayoutList, ListChecks } from "lucide-react";
import type { ShoppingList } from "@toon/shared";
import { ActionMenu } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useAppNavigate } from "@/lib/nav";
import { storageKeys, writeStorage } from "@/lib/storage";

export function ListSwitcher({
  householdId,
  current,
  lists,
}: {
  householdId: string;
  current: Pick<ShoppingList, "id" | "name">;
  /** In the overview's order. */
  lists: readonly ShoppingList[];
}) {
  const t = useT();
  const navigate = useAppNavigate();
  return (
    <ActionMenu
      title={t("recipe.shopping.lists.heading")}
      items={[
        ...lists.map((list) => ({
          label: list.name,
          icon: <ListChecks />,
          current: list.id === current.id,
          onSelect: () => {
            writeStorage(storageKeys.lastShoppingListId, `${householdId}:${list.id}`);
            navigate({ to: "/recipe/shopping/$listId", params: { listId: list.id } });
          },
        })),
        {
          label: t("recipe.shopping.lists.allLists"),
          icon: <LayoutList />,
          onSelect: () => navigate({ to: "/recipe/shopping" }),
        },
      ]}
      renderTrigger={(trigger) => (
        <button
          type="button"
          {...trigger}
          className="-ml-1 flex min-h-11 max-w-full min-w-0 items-center gap-1.5 rounded-full px-1 text-left focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="min-w-0 font-display text-display-md font-bold break-words">{current.name}</span>
          <ChevronDown aria-hidden="true" className="size-5 shrink-0" />
        </button>
      )}
    />
  );
}

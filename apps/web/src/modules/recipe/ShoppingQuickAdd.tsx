import { useQuery } from "@tanstack/react-query";
import { Plus, ShoppingBasket } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { IconButton, Input, useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useActiveHousehold, useCanMutate } from "@/lib/session";
import { parseShoppingInputBlock } from "@/modules/recipe/features/shopping/lib/parse";
import { useAddShoppingItems } from "@/modules/recipe/features/shopping/lib/queries";
import { shoppingListsQuery } from "@/modules/recipe/lib/queries";
import { activeShoppingList } from "@/modules/recipe/lib/today";

/**
 * "Schnell auf die Einkaufsliste" in the create sheet: one field onto the household's list, through the same offline
 * outbox and the same parser as the list screen ("500 g Champignons"). It stays open for the next item.
 */
export function ShoppingQuickAdd() {
  const t = useT();
  const id = useId();
  const toast = useToast();
  const { householdId } = useActiveHousehold();
  const { canMutate } = useCanMutate();
  const lists = useQuery({ ...shoppingListsQuery(householdId ?? ""), enabled: householdId !== null });
  const list = activeShoppingList(lists.data?.items ?? []);
  const { add } = useAddShoppingItems(householdId ?? "", list?.id ?? "");
  const [text, setText] = useState("");
  if (!list) return null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const items = parseShoppingInputBlock(text);
    if (items.length === 0 || !list) return;
    add(items);
    setText("");
    toast.success(t("recipe.create.quickAdded", { name: items.map((item) => item.name).join(", "), list: list.name }));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor={id} className="eyebrow px-1 text-fg-muted">
        {t("recipe.create.quickLabel")}
      </label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          size="lg"
          containerClassName="min-w-0 flex-1"
          className="rounded-full"
          leftIcon={<ShoppingBasket />}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t("recipe.create.quickPlaceholder")}
          enterKeyHint="done"
          autoComplete="off"
          disabled={!canMutate}
        />
        <IconButton
          type="submit"
          label={t("recipe.shopping.action.add")}
          icon={<Plus />}
          size="lg"
          disabled={!canMutate || text.trim().length === 0}
          className="bg-tone text-on-tone"
        />
      </div>
    </form>
  );
}

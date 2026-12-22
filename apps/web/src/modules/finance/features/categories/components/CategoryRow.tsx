import { useState } from "react";
import type { CategoryResponse } from "@toon/shared";
import { Badge } from "@/components/ui/Badge";
import { ActionMenu } from "@/components/ui/ActionMenu";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { categoryIcon } from "@/modules/finance/lib/category-icons";

/**
 * One row of `/categories` (docs/spec.md §4.7): label + usage count +
 * visibility toggle, rename and delete. `fixkosten` (`isSystem`) loses
 * rename/delete — the plan writes into it, and a household must never end up
 * with two "pots" the plan might pick between.
 *
 * NOTE: docs/spec.md §4.7 also calls this a "sortierbare Liste", but the i18n
 * inventory (§6.6) has no copy for a reorder control (no accessible label to
 * give an icon-only up/down button) and §6 is explicit that this component
 * must not invent new catalog text. Rows render in their existing `position`
 * order; reordering is left out until the catalog gets the missing strings.
 */
export function CategoryRow({
  category,
  onRename,
  onToggleHidden,
  onDelete,
  isSaving,
}: {
  category: CategoryResponse;
  onRename: (label: string) => void;
  onToggleHidden: () => void;
  onDelete: () => void;
  isSaving: boolean;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(category.label);
  const Icon = categoryIcon(category.slug);

  function submitRename() {
    const trimmed = label.trim();
    setEditing(false);
    if (trimmed.length > 0 && trimmed !== category.label) onRename(trimmed);
    else setLabel(category.label);
  }

  return (
    <li className="flex flex-col justify-center gap-1 px-5 py-2">
      <div className="flex min-h-12 items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tone-soft text-tone-soft-fg"
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          {editing ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                submitRename();
              }}
            >
              <Input
                autoFocus
                value={label}
                onChange={(event) => setLabel(event.currentTarget.value)}
                onBlur={submitRename}
              />
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 text-item font-semibold break-words text-fg">{category.label}</span>
              {category.isSystem ? (
                <Badge size="sm" variant="brand">
                  {t("finance.categories.system")}
                </Badge>
              ) : null}
              {category.isHidden ? (
                <Badge size="sm" variant="neutral">
                  {t("finance.categories.hidden")}
                </Badge>
              ) : null}
            </div>
          )}
          <p className={cn("text-sm text-fg-muted", editing && "mt-1.5")}>
            {t("finance.categories.usage", { count: category.usageCount })}
          </p>
        </div>

        {!editing ? (
          <ActionMenu
            label={t("finance.common.actions")}
            title={category.label}
            triggerVariant="ghost"
            className="-mr-3 text-fg-muted"
            items={[
              !category.isSystem && { label: t("finance.common.edit"), onSelect: () => setEditing(true) },
              {
                label: category.isHidden ? t("finance.categories.show") : t("finance.categories.hide"),
                onSelect: onToggleHidden,
                disabled: isSaving,
              },
              !category.isSystem && {
                label: t("finance.common.delete"),
                variant: "danger" as const,
                onSelect: onDelete,
              },
            ]}
          />
        ) : null}
      </div>

      {category.isSystem ? <p className="ml-13 text-sm text-fg-muted">{t("finance.categories.systemHint")}</p> : null}
      {!category.isSystem && !category.customLabel && editing ? (
        <p className="ml-13 text-sm text-fg-muted">{t("finance.categories.renameHint")}</p>
      ) : null}
    </li>
  );
}

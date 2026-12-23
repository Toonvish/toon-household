import { useState } from "react";
import type { CategoryResponse } from "@toon/shared";
import { PageHeader } from "@/modules/finance/components/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/lib/i18n";
import { useRequiredHouseholdId } from "@/lib/session";
import { CategoryRow } from "./components/CategoryRow";
import { DeleteCategoryDialog } from "./components/DeleteCategoryDialog";
import { useCategories, useCreateCategory, useUpdateCategory } from "./lib/queries";

/** `/finance/categories` — Kategorien (docs/spec.md §4.7): add one, then the household's list. */
export function CategoriesPage() {
  const t = useT();
  const toast = useToast();
  const householdId = useRequiredHouseholdId();
  const categories = useCategories(householdId);
  const createCategory = useCreateCategory(householdId);
  const updateCategory = useUpdateCategory(householdId);

  const [newLabel, setNewLabel] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CategoryResponse | null>(null);

  if (categories.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader />
        <SkeletonList />
      </div>
    );
  }

  if (categories.isError) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader />
        <ErrorState error={categories.error} onRetry={() => void categories.refetch()} />
      </div>
    );
  }

  const items = [...categories.data.items].sort((a, b) => a.position - b.position);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader />

      <Card className="flex flex-col gap-4">
        <p className="text-sm text-fg-muted">{t("finance.categories.description")}</p>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = newLabel.trim();
            if (trimmed.length === 0) return;
            createCategory.mutate(
              { label: trimmed },
              {
                onSuccess: () => {
                  toast.success(t("finance.categories.toast.created"));
                  setNewLabel("");
                },
                onError: (error) => toast.fromError(error),
              },
            );
          }}
        >
          <Input
            containerClassName="min-w-0 sm:flex-1"
            label={t("finance.categories.label")}
            value={newLabel}
            onChange={(event) => setNewLabel(event.currentTarget.value)}
          />
          <Button type="submit" className="sm:min-h-13" loading={createCategory.isPending}>
            {t("finance.categories.add")}
          </Button>
        </form>
      </Card>

      <Card padding="none" className="py-2">
        <ul className="grid grid-cols-1 md:grid-cols-2">
          {items.map((category) => (
            <CategoryRow
              key={category.id}
              category={category}
              isSaving={updateCategory.isPending}
              onRename={(label) =>
                updateCategory.mutate(
                  { categoryId: category.id, body: { label } },
                  {
                    onSuccess: () => toast.success(t("finance.categories.toast.updated")),
                    onError: (error) => toast.fromError(error),
                  },
                )
              }
              onToggleHidden={() =>
                updateCategory.mutate(
                  { categoryId: category.id, body: { isHidden: !category.isHidden } },
                  { onError: (error) => toast.fromError(error) },
                )
              }
              onDelete={() => setDeleteTarget(category)}
            />
          ))}
        </ul>
      </Card>

      <DeleteCategoryDialog
        householdId={householdId}
        category={deleteTarget}
        categories={items}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default CategoriesPage;

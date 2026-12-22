/**
 * The category picker (docs/spec.md §4.5): a bottom sheet with a search
 * field and a grid of large targets, opened from the
 * "Alle N" chip of the transaction form (the shortlist chips cover the common case). Leaving nothing selected is a
 * valid, deliberate choice — the form never defaults to "Sonstiges" so the
 * overview honestly shows what still needs a category (docs/spec.md §4.5).
 */
import { useMemo, useState } from "react";
import { AppLink } from "@/lib/nav";
import { CircleSlash, Search, type LucideIcon } from "lucide-react";
import type { CategoryResponse } from "@toon/shared";
import { useT } from "@/lib/i18n";
import { useCategoriesForPicker } from "../lib/queries";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { SkeletonList } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { cn } from "@/lib/cn";
import { categoryIcon } from "@/modules/finance/lib/category-icons";

export interface CategorySheetProps {
  open: boolean;
  onClose: () => void;
  householdId: string;
  value: string | null;
  onSelect: (category: CategoryResponse | null) => void;
}

export function CategorySheet({ open, onClose, householdId, value, onSelect }: CategorySheetProps) {
  const t = useT();
  const [search, setSearch] = useState("");
  const query = useCategoriesForPicker(householdId);

  const filtered = useMemo(() => {
    const items = query.data?.items ?? [];
    const needle = search.trim().toLowerCase();
    if (needle === "") return items;
    return items.filter((category) => category.label.toLowerCase().includes(needle));
  }, [query.data, search]);

  function pick(category: CategoryResponse | null) {
    onSelect(category);
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title={t("finance.transactions.form.category")} size="lg">
      <div className="flex flex-col gap-3">
        <Input
          leftIcon={<Search />}
          placeholder={t("finance.transactions.form.categorySearch")}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          autoFocus
        />

        {query.isPending ? (
          <SkeletonList count={6} />
        ) : query.isError ? (
          <ErrorState inline error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <div className="grid grid-cols-1 gap-2 min-[26rem]:grid-cols-2 sm:grid-cols-3">
            <CategoryTile
              icon={CircleSlash}
              label={t("finance.transactions.form.categoryNone")}
              active={value === null}
              onClick={() => pick(null)}
            />
            {filtered.map((category) => (
              <CategoryTile
                key={category.id}
                icon={categoryIcon(category.slug)}
                label={category.label}
                active={category.id === value}
                onClick={() => pick(category)}
              />
            ))}
          </div>
        )}

        <AppLink
          to="/finance/categories"
          onClick={onClose}
          className="inline-flex min-h-11 items-center self-start text-control font-semibold text-brand-text underline-offset-2 hover:underline"
        >
          {t("finance.categories.manage")}
        </AppLink>
      </div>
    </Dialog>
  );
}

function CategoryTile({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex min-h-13 min-w-0 items-center gap-3 rounded-control px-4 py-2 text-left text-control font-semibold transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        active ? "bg-brand text-brand-fg" : "bg-well text-fg hover:bg-line",
      )}
    >
      <Icon aria-hidden="true" className={cn("size-5 shrink-0", !active && "text-tone-soft-fg")} />
      <span className="min-w-0 break-words hyphens-auto">{label}</span>
    </button>
  );
}

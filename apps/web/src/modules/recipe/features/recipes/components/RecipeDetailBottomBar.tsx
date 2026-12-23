/**
 * RecipeDetailBottomBar: the phone detail's floating bar, "Kochmodus" (a read, so it stays enabled in every state) and
 * the round "Zur Einkaufsliste" button beside it.
 *
 * `.bottom-tabbar`, never `bottom-0`: the detail has no dock, and that utility then leaves 0.75rem above the safe area.
 * `sticky`, so it needs the page root's unbroken flex chain and the `flex-1` spacer above it.
 */
import { ChefHat, ListPlus } from "lucide-react";
import { Button, IconButton } from "@/components/ui";
import { useT } from "@/lib/i18n";

export interface RecipeDetailBottomBarProps {
  onCookMode: () => void;
  cookModeDisabled: boolean;
  /** Absent on the page behind a share link: a visitor has no list. */
  addToList?: {
    label: string;
    onSelect: () => void;
    disabled: boolean;
    /** Why not, as the tooltip. */
    reason: string | undefined;
  };
}

export function RecipeDetailBottomBar({ onCookMode, cookModeDisabled, addToList }: RecipeDetailBottomBarProps) {
  const t = useT();
  return (
    <div data-print="hide" className="bar-fade sticky bottom-tabbar z-20 flex items-center gap-2.5">
      <Button
        size="lg"
        fullWidth
        disabled={cookModeDisabled}
        onClick={onCookMode}
        leftIcon={<ChefHat className="size-5.5" />}
        className="min-w-0 shadow-pop max-sm:px-4"
      >
        {t("recipe.recipes.detail.cookModeAction")}
      </Button>
      {addToList ? (
        <IconButton
          label={addToList.label}
          title={addToList.reason ?? addToList.label}
          icon={<ListPlus />}
          variant="scrim"
          disabled={addToList.disabled}
          onClick={addToList.onSelect}
          className="size-15! shadow-pop"
        />
      ) : null}
    </div>
  );
}

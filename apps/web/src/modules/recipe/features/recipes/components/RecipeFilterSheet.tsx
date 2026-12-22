/** The library's filters in a `Dialog`: a bottom sheet on a phone, a centred panel from `sm`. */
import { Dialog } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { RecipeFilterFields, type RecipeFilterFieldsProps } from "./RecipeFilterFields";

export interface RecipeFilterSheetProps extends RecipeFilterFieldsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecipeFilterSheet({ open, onOpenChange, ...fieldsProps }: RecipeFilterSheetProps) {
  const t = useT();
  return (
    <Dialog
      open={open}
      onClose={() => onOpenChange(false)}
      title={t("recipe.recipes.filters.sheetTitle")}
      variant="sheet"
      size="md"
    >
      <RecipeFilterFields {...fieldsProps} />
    </Dialog>
  );
}

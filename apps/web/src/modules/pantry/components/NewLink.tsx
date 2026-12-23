import { Plus } from "lucide-react";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";

/** The round + of a section screen; `place` is preselected. */
export function NewLink({ place }: { place?: string | undefined }) {
  const t = useT();
  return (
    <AppLink
      to="/pantry/new"
      search={{ place }}
      className={iconButtonClasses()}
      aria-label={t("pantry.common.add")}
      title={t("pantry.common.add")}
    >
      <Plus aria-hidden="true" />
    </AppLink>
  );
}

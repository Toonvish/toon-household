import { Unlink } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { useT } from "@/lib/i18n";

/** Behind a share link that opens nothing (ADR 0023): ended, its thing deleted, or mistyped. The server does not say which. */
export function SharedGone() {
  const t = useT();
  return <EmptyState icon={<Unlink />} title={t("common.share.goneTitle")} description={t("common.share.goneBody")} />;
}

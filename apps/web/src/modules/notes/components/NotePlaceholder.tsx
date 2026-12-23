import { FileX2 } from "lucide-react";
import { ScreenHeader, type ScreenHeaderProps } from "@/components/layout/ScreenHeader";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { useT } from "@/lib/i18n";

/** A note's screen before the note is there: loading, failed, or deleted by somebody else. */
export function NotePlaceholder({
  header,
  isPending,
  error,
  onRetry,
}: {
  header: Pick<ScreenHeaderProps, "title" | "back">;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader {...header} />
      {isPending ? (
        <Skeleton lines={5} />
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : (
        <EmptyState icon={<FileX2 />} title={t("notes.common.goneTitle")} description={t("notes.common.goneBody")} />
      )}
    </div>
  );
}

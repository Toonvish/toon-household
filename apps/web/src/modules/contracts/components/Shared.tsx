import { FileX2, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { ScreenHeader, type ScreenHeaderProps } from "@/components/layout/ScreenHeader";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { iconButtonClasses } from "@/components/ui/IconButton";
import { useT } from "@/lib/i18n";
import { AppLink } from "@/lib/nav";

/** The round + of a section screen. */
export function NewLink({ to, label }: { to: string; label: string }) {
  return (
    <AppLink to={to} className={iconButtonClasses()} aria-label={label} title={label}>
      <Plus aria-hidden="true" />
    </AppLink>
  );
}

/** The label and value lines of a detail screen; a line without a value is left out. */
export function Facts({ items }: { items: ReadonlyArray<readonly [label: string, value: ReactNode]> }) {
  const shown = items.filter(([, value]) => value !== null && value !== undefined && value !== "");
  if (shown.length === 0) return null;
  return (
    <dl className="on-surface flex flex-col gap-4 rounded-block bg-surface p-5">
      {shown.map(([label, value]) => (
        <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <dt className="text-fg-muted">{label}</dt>
          <dd className="min-w-0 text-right font-semibold wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A detail or edit screen before its entry is there: loading, failed, or deleted by somebody else. */
export function EntryPlaceholder({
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
        <EmptyState
          icon={<FileX2 />}
          title={t("contracts.common.goneTitle")}
          description={t("contracts.common.goneBody")}
        />
      )}
    </div>
  );
}

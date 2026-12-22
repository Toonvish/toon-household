/**
 * Inline error panel. Every import failure is rendered with a concrete title,
 * an actionable explanation and — where useful — escape hatches. There is
 * deliberately no generic "Error" path.
 */
import type { ReactNode } from "react";
import clsx from "clsx";
import { CircleAlert, RefreshCw } from "lucide-react";
import { useT } from "@/lib/i18n";
import { Button } from "../lib/shell";
import { useImportError } from "../lib/importErrorText";

export interface ImportErrorPanelProps {
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
  /** Extra buttons, e.g. "import as a photo anyway". */
  actions?: ReactNode;
  className?: string;
}

export function ImportErrorPanel({ error, onRetry, retryLabel, actions, className }: ImportErrorPanelProps) {
  const t = useT();
  // `useImportError` is a hook, so it runs before the early return below; it is
  // safe with a nullish error (`describeError` handles it) and the branch below
  // is what actually suppresses the panel.
  const described = useImportError(error);
  if (error === undefined || error === null) return null;
  const resolvedRetryLabel = retryLabel ?? t("recipe.import.errorPanel.retry");
  return (
    <div className={clsx("w-full rounded-xl bg-danger-soft p-4", className)} role="alert">
      <div className="flex gap-3">
        <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
        <div className="min-w-0 space-y-1">
          <p className="text-control font-bold text-danger-soft-fg">{described.title}</p>
          <p className="text-sm text-danger-soft-fg">{described.hint}</p>
          {(onRetry !== undefined && described.retryable) || actions !== undefined ? (
            <div className="flex flex-wrap gap-2 pt-2">
              {onRetry !== undefined && described.retryable ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onRetry}
                  leftIcon={<RefreshCw aria-hidden className="size-4.5" />}
                >
                  {resolvedRetryLabel}
                </Button>
              ) : null}
              {actions}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default ImportErrorPanel;

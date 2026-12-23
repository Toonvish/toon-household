import type { ReactNode } from "react";
import { AppLink } from "@/lib/nav";
import { Button, buttonClasses } from "./Button";

export interface FormBarProps {
  submitLabel: string;
  pending: boolean;
  /** Why nothing can be saved now (`useCanMutate().reason`); also shown above the buttons. */
  disabledReason?: string | undefined;
  /** Left of the submit button: a second action, or the way out. */
  secondary?: ReactNode;
}

/** The submit row of a form screen: at the bottom of a short form, above the content of a long one. */
export function FormBar({ submitLabel, pending, disabledReason, secondary }: FormBarProps) {
  return (
    <>
      <div className="flex-1" />
      <div className="bar-fade sticky bottom-tabbar z-20 flex flex-col gap-2">
        {disabledReason ? <p className="px-2 text-center text-sm text-warning">{disabledReason}</p> : null}
        <div className="flex gap-2.5">
          {secondary}
          <Button
            type="submit"
            size="lg"
            loading={pending}
            disabled={pending || disabledReason !== undefined}
            className="min-w-0 flex-1 px-4!"
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </>
  );
}

/** "Abbrechen" beside the submit button: a link back, so the unsaved-input question covers it. */
export function CancelLink({ to, params, label }: { to: string; params?: Record<string, string>; label: string }) {
  return (
    <AppLink
      to={to}
      params={params}
      className={buttonClasses({ variant: "secondary", size: "lg", className: "px-5!" })}
    >
      {label}
    </AppLink>
  );
}

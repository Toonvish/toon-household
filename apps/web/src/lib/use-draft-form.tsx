/**
 * A form on its own screen (contracts, notes, pantry): the draft, the shared schema as its check, the server's refusals on
 * their fields, and the question before unsaved input is lost. The draft uses the request's field names, so an issue finds
 * its field.
 *
 * Leaving after a save happens in an effect, once the dirty flag is down: `useNavigationGuard` sees the flag of the last
 * render, so `setDirty(false); navigate(…)` in one go would still ask.
 */
import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { isApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n";
import { useAppNavigate, useNavigationGuard, type NavigateOptions, type NavigationGuard } from "@/lib/nav";
import type { MutateCallbacks } from "@/lib/online-write";
import { apiFieldErrors, validate, type Decodable, type Decoded, type FieldErrors } from "@/lib/validation";

export interface DraftFormOptions<Draft extends object, S extends Decodable, Saved> {
  initial: Draft;
  schema: S;
  toBody: (draft: Draft) => unknown;
  /** What the schema cannot see because the draft holds text: an amount that is no number. */
  check?: (draft: Draft) => FieldErrors;
  pending: boolean;
  send: (body: Decoded<S>, callbacks: MutateCallbacks<Saved>) => void;
  /** Called after a save, before leaving: the toast. */
  onSaved?: (saved: Saved) => void;
  /** Where a saved form goes; it replaces the form in the history. */
  destination: (saved: Saved) => NavigateOptions;
}

export interface DraftForm<Draft extends object> {
  draft: Draft;
  /** Changes some fields; marks the form dirty and clears their messages. */
  set: (patch: Partial<Draft>) => void;
  errors: FieldErrors;
  guard: NavigationGuard;
  /** Checks and sends. With `next`, a save starts over with that draft instead of leaving. */
  submit: (options?: { next?: (draft: Draft) => Draft }) => void;
  /** Leaves without asking, after a deletion from the form's own menu. */
  leave: (target: NavigateOptions) => void;
}

export function useDraftForm<Draft extends object, S extends Decodable, Saved>(
  options: DraftFormOptions<Draft, S, Saved>,
): DraftForm<Draft> {
  const { initial, schema, toBody, check, pending, send, onSaved, destination } = options;
  const toast = useToast();
  const navigate = useAppNavigate();
  const [draft, setDraft] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [target, setTarget] = useState<NavigateOptions | null>(null);
  const guard = useNavigationGuard(dirty && !pending);
  const refused = useRef(false);

  useEffect(() => {
    if (target !== null && !dirty) navigate({ ...target, replace: true });
    // A one-shot redirect after the save: `navigate` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, dirty]);

  // The first refused field may be off the screen on a long form.
  useEffect(() => {
    if (!refused.current) return;
    refused.current = false;
    document.querySelector<HTMLElement>('main [aria-invalid="true"]')?.focus();
  }, [errors]);

  function refuse(next: FieldErrors) {
    refused.current = true;
    setErrors(next);
  }

  function set(patch: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setDirty(true);
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in patch))));
  }

  function submit({ next }: { next?: (draft: Draft) => Draft } = {}) {
    const result = validate(schema, toBody(draft));
    const found = { ...(result.ok ? {} : result.errors), ...check?.(draft) };
    if (!result.ok || Object.keys(found).length > 0) {
      refuse(found);
      return;
    }
    setErrors({});
    send(result.data, {
      onSuccess: (saved) => {
        onSaved?.(saved);
        if (next) {
          setDirty(false);
          setDraft(next(draft));
        } else {
          leave(destination(saved));
        }
      },
      onError: (error) => {
        if (isApiError(error) && error.code === "validation_failed") refuse(apiFieldErrors(error));
        else toast.fromError(error);
      },
    });
  }

  function leave(next: NavigateOptions) {
    setDirty(false);
    setTarget(next);
  }

  return { draft, set, errors, guard, submit, leave };
}

/** The question before unsaved input is lost; every {@link useDraftForm} screen renders it. */
export function DiscardDialog({ guard }: { guard: NavigationGuard }) {
  const t = useT();
  return (
    <ConfirmDialog
      open={guard.blocked}
      onClose={guard.reset}
      onConfirm={guard.proceed}
      title={t("common.form.unsavedTitle")}
      confirmLabel={t("common.form.discard")}
      cancelLabel={t("common.form.cancel")}
      destructive
    />
  );
}

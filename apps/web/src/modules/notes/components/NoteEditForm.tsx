/** The form that edits a note, for the household and for whoever has the share link (ADR 0023). */
import {
  NOTE_LIMITS,
  type SharedNote,
  type UpdateSharedNoteRequest,
  UpdateSharedNoteRequestSchema,
} from "@toon/shared";
import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  Button,
  CancelLink,
  Card,
  ConfirmDialog,
  FormBar,
  IconButton,
  Input,
  Textarea,
  useToast,
} from "@/components/ui";
import { isApiError } from "@/lib/api-client";
import { useT } from "@/lib/i18n";
import type { MutateCallbacks } from "@/lib/online-write";
import { DiscardDialog, useDraftForm } from "@/lib/use-draft-form";
import { editNoteBody, editNoteDraft } from "@/modules/notes/lib/form";

export interface NoteEditFormProps {
  loaded: SharedNote;
  update: {
    isPending: boolean;
    mutate: (body: UpdateSharedNoteRequest, callbacks: MutateCallbacks<SharedNote>) => void;
  };
  /** Why nothing can be saved now. */
  reason: string | undefined;
  /** The note itself: where a save and "Abbrechen" lead. */
  target: { to: string; params: Record<string, string> };
}

export function NoteEditForm({ loaded, update, reason, target }: NoteEditFormProps) {
  const t = useT();
  const toast = useToast();
  // The version the draft starts from; a refetch while typing must not move it, or it would hide somebody's change.
  const [note] = useState(loaded);
  const [conflict, setConflict] = useState<{
    body: UpdateSharedNoteRequest;
    callbacks: MutateCallbacks<SharedNote>;
  } | null>(null);
  const { draft, set, errors, guard, submit } = useDraftForm({
    initial: editNoteDraft(note),
    schema: UpdateSharedNoteRequestSchema,
    toBody: (value) => editNoteBody(note.kind, value),
    pending: update.isPending,
    send: (body, callbacks: MutateCallbacks<SharedNote>) =>
      update.mutate(
        { ...body, expectedUpdatedAt: note.updatedAt },
        {
          ...callbacks,
          onError: (error) => {
            if (isApiError(error) && error.code === "notes_changed") setConflict({ body, callbacks });
            else callbacks.onError?.(error);
          },
        },
      ),
    onSaved: () => toast.success(t("notes.form.saved")),
    destination: () => target,
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-1 flex-col gap-4">
      <Card className="flex flex-col gap-4 rounded-block!">
        <Input
          label={t("notes.form.title")}
          value={draft.title}
          maxLength={NOTE_LIMITS.titleMax}
          autoComplete="off"
          error={errors.title}
          onChange={(event) => set({ title: event.target.value })}
        />
        {note.kind === "text" ? (
          <Textarea
            label={t("notes.form.body")}
            rows={12}
            autoGrow
            maxLength={NOTE_LIMITS.bodyMax}
            value={draft.body}
            error={errors.body}
            onChange={(event) => set({ body: event.target.value })}
          />
        ) : null}
      </Card>

      {note.kind === "list" ? (
        <Card as="section" className="flex flex-col gap-2 rounded-block!">
          <h2 className="font-bold">{t("notes.form.items")}</h2>
          {errors.items ? <p className="text-sm text-danger">{errors.items}</p> : null}
          <ul className="flex flex-col gap-2">
            {draft.items.map((item, index) => (
              <li key={item.key} className="flex items-center gap-1">
                <Input
                  aria-label={t("notes.form.item", { number: index + 1 })}
                  containerClassName="min-w-0 flex-1"
                  value={item.text}
                  maxLength={NOTE_LIMITS.itemMax}
                  autoComplete="off"
                  autoFocus={item.id === undefined}
                  onChange={(event) =>
                    set({
                      items: draft.items.map((other) =>
                        other.key === item.key ? { ...other, text: event.target.value } : other,
                      ),
                    })
                  }
                />
                <IconButton
                  className="-mr-2"
                  label={t("notes.form.removeItem", { number: index + 1 })}
                  icon={<X />}
                  onClick={() => set({ items: draft.items.filter((other) => other.key !== item.key) })}
                />
              </li>
            ))}
          </ul>
          <Button
            variant="ghost"
            className="self-start px-0! text-brand-text!"
            leftIcon={<Plus className="size-5" />}
            disabled={draft.items.length >= NOTE_LIMITS.itemsMax}
            onClick={() => set({ items: [...draft.items, { key: crypto.randomUUID(), text: "" }] })}
          >
            {t("notes.form.addItem")}
          </Button>
        </Card>
      ) : null}

      <FormBar
        submitLabel={t("notes.form.submit")}
        pending={update.isPending}
        disabledReason={reason}
        secondary={<CancelLink to={target.to} params={target.params} label={t("common.form.cancel")} />}
      />
      <DiscardDialog guard={guard} />
      <ConfirmDialog
        open={conflict !== null}
        onClose={() => setConflict(null)}
        onConfirm={() => {
          if (conflict) update.mutate(conflict.body, conflict.callbacks);
        }}
        title={t("notes.form.conflictTitle")}
        description={t("notes.form.conflictBody")}
        confirmLabel={t("notes.form.conflictOverwrite")}
        cancelLabel={t("common.form.cancel")}
      />
    </form>
  );
}

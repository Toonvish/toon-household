/** Neue Notiz, neue Liste (`/notes/new?kind=text|list`). */
import { CreateNoteRequestSchema, NOTE_LIMITS, type NoteKind } from "@toon/shared";
import type { FormEvent } from "react";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { CancelLink, Card, FormBar, Input, Switch, Tabs, Textarea, useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useSearchParams } from "@/lib/navigation";
import { useCanMutate, useRequiredHouseholdId } from "@/lib/session";
import { DiscardDialog, useDraftForm } from "@/lib/use-draft-form";
import { newNoteBody, type NewNoteDraft } from "@/modules/notes/lib/form";
import { useCreateNote } from "@/modules/notes/lib/queries";

export function NewNotePage() {
  const t = useT();
  const toast = useToast();
  const search = useSearchParams();
  const { reason } = useCanMutate();
  const create = useCreateNote(useRequiredHouseholdId());
  const { draft, set, errors, guard, submit } = useDraftForm({
    initial: {
      kind: search.kind === "list" ? "list" : "text",
      title: "",
      body: "",
      items: "",
      pinned: false,
    } as NewNoteDraft,
    schema: CreateNoteRequestSchema,
    toBody: newNoteBody,
    pending: create.isPending,
    send: create.mutate,
    onSaved: () => toast.success(t("notes.form.saved")),
    destination: (note) => ({ to: "/notes/$noteId", params: { noteId: note.id } }),
  });
  const isList = draft.kind === "list";
  const back = isList ? "/notes/lists" : "/notes";
  // A refused line is reported as `items.3`; the field is one.
  const itemsError = Object.entries(errors).find(([field]) => field.startsWith("items"))?.[1];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit();
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader
        title={t(isList ? "notes.form.newList" : "notes.form.newText")}
        back={{ to: back, label: t("notes.common.back") }}
      />
      <form onSubmit={onSubmit} noValidate className="flex flex-1 flex-col gap-4">
        <Tabs
          aria-label={t("notes.form.kind")}
          value={draft.kind}
          onChange={(kind: NoteKind) => set({ kind })}
          items={[
            { value: "text", label: t("notes.create.text") },
            { value: "list", label: t("notes.create.list") },
          ]}
        />
        <Card className="flex flex-col gap-4 rounded-block!">
          <Input
            label={t("notes.form.title")}
            value={draft.title}
            maxLength={NOTE_LIMITS.titleMax}
            autoComplete="off"
            error={errors.title}
            onChange={(event) => set({ title: event.target.value })}
          />
          {isList ? (
            <Textarea
              label={t("notes.form.items")}
              hint={t("notes.form.itemsHint")}
              rows={8}
              autoGrow
              value={draft.items}
              error={itemsError}
              onChange={(event) => set({ items: event.target.value })}
            />
          ) : (
            <Textarea
              label={t("notes.form.body")}
              rows={8}
              autoGrow
              maxLength={NOTE_LIMITS.bodyMax}
              value={draft.body}
              error={errors.body}
              onChange={(event) => set({ body: event.target.value })}
            />
          )}
          <Switch
            label={t("notes.form.pinned")}
            description={t("notes.form.pinnedHint")}
            checked={draft.pinned}
            onChange={(pinned) => set({ pinned })}
          />
        </Card>
        <FormBar
          submitLabel={t("notes.form.submit")}
          pending={create.isPending}
          disabledReason={reason}
          secondary={<CancelLink to={back} label={t("common.form.cancel")} />}
        />
      </form>
      <DiscardDialog guard={guard} />
    </div>
  );
}

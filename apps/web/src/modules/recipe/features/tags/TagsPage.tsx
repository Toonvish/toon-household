/**
 * TagsPage: manage the tags of the active household: create, rename, recolour, delete.
 * Deleting is admin-only (docs/API.md); the button is hidden otherwise and a 403 that
 * slips through is shown as a toast.
 */
import { useState, type ReactNode } from "react";
import { Check, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { CreateTagRequestSchema, type Tag, type TagKind } from "@toon/shared";
import {
  ActionMenu,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Skeleton,
} from "@/components/ui";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { apiFieldErrors, validate, type FieldErrors } from "@/lib/validation";
import { useActiveHousehold } from "@/lib/session";
import { isApiError } from "@/modules/recipe/lib/api";
import { hasAtLeast } from "@/lib/permissions";
import { AppLink } from "@/lib/nav";
import { TagChip, TagDot } from "./components/TagChip";
import { useCreateTag, useDeleteTag, useTags, useUpdateTag } from "./lib/queries";

/** The app's own tones as a default palette; users can type any hex value. */
const PRESET_COLORS = ["#9fdc7c", "#ffe04d", "#ffab70", "#f7a3cd", "#d7abf9", "#a7b7ff", "#6fdcdc", "#8fd6b5"] as const;

export default function TagsPage() {
  const t = useT();
  const { householdId, role } = useActiveHousehold();
  const tags = useTags(householdId);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Tag | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Tag | null>(null);

  const deleteTag = useDeleteTag(householdId);
  const updateKind = useUpdateTag(householdId);
  const toast = useToast();
  const canDelete = hasAtLeast(role, "admin");

  async function changeKind(tag: Tag, kind: TagKind) {
    if (tag.kind === kind) return;
    try {
      await updateKind.mutateAsync({ tagId: tag.id, kind });
      toast.success(t("recipe.tags.kindChangedToast"), tag.name);
    } catch (error) {
      toast.fromError(error, t("recipe.tags.kindChangeFailedToast"));
    }
  }

  function renderTagRow(tag: Tag) {
    return (
      <li key={tag.id} className="flex items-center gap-2 py-2 pr-1.5 pl-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold break-words hyphens-auto">
            <TagDot color={tag.kind === "course" ? null : tag.color} />
            <span className="min-w-0">{tag.name}</span>
          </p>
          <p className="text-sm text-fg-muted">{t("recipe.count.recipes", { count: tag.recipeCount ?? 0 })}</p>
        </div>
        <KindToggle tag={tag} onChange={(kind) => void changeKind(tag, kind)} />
        <ActionMenu
          label={t("recipe.tags.editLabel", { name: tag.name })}
          title={tag.name}
          triggerVariant="ghost"
          items={[
            {
              label: t("recipe.tags.editLabel", { name: tag.name }),
              icon: <Pencil />,
              onSelect: () => setEditing(tag),
            },
            canDelete && {
              label: t("recipe.tags.deleteLabel", { name: tag.name }),
              icon: <Trash2 />,
              variant: "danger" as const,
              onSelect: () => setPendingDelete(tag),
            },
          ]}
        />
      </li>
    );
  }

  const allTags = tags.data ?? [];
  // The split only shows once somebody has made a tag a course: an empty "Gänge" over a full "Tags" looks broken.
  const courseTags = allTags.filter((tag) => tag.kind === "course");
  const freeTags = allTags.filter((tag) => tag.kind !== "course");
  const showSplit = courseTags.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        actions={<IconButton label={t("recipe.tags.create")} icon={<Plus />} onClick={() => setCreateOpen(true)} />}
      />

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        {tags.isPending ? (
          <Card padding="md">
            <Skeleton lines={4} />
          </Card>
        ) : tags.isError ? (
          <ErrorState error={tags.error} onRetry={() => void tags.refetch()} />
        ) : allTags.length === 0 ? (
          <EmptyState
            icon={<Tags />}
            title={t("recipe.tags.emptyTitle")}
            description={t("recipe.tags.emptyDescription")}
            action={
              <Button onClick={() => setCreateOpen(true)} fullWidth leftIcon={<Plus className="size-4" />}>
                {t("recipe.tags.create")}
              </Button>
            }
            secondaryAction={<AppLink to="/recipe">{t("recipe.tags.toRecipeList")}</AppLink>}
          />
        ) : (
          <>
            {showSplit ? (
              <TagSection title={t("recipe.tags.sectionCourses")}>{courseTags.map(renderTagRow)}</TagSection>
            ) : null}
            {freeTags.length > 0 ? (
              <TagSection title={showSplit ? t("recipe.tags.sectionFree") : undefined}>
                {freeTags.map(renderTagRow)}
              </TagSection>
            ) : null}
            <p className="px-1 text-sm text-fg-muted">
              {t("recipe.tags.subtitle")} {t("recipe.tags.kindHint")}
            </p>
          </>
        )}
      </div>

      <TagDialog open={createOpen} onClose={() => setCreateOpen(false)} tag={null} />
      <TagDialog open={editing !== null} onClose={() => setEditing(null)} tag={editing} />

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        destructive
        title={t("recipe.tags.deleteConfirmTitle")}
        description={
          pendingDelete
            ? t("recipe.tags.deleteConfirmDescription", {
                name: pendingDelete.name,
                count: pendingDelete.recipeCount ?? 0,
              })
            : undefined
        }
        confirmLabel={t("household.common.delete")}
        onConfirm={async () => {
          if (!pendingDelete) return;
          try {
            await deleteTag.mutateAsync(pendingDelete.id);
            toast.success(t("recipe.tags.deletedToast"), pendingDelete.name);
          } catch (error) {
            toast.fromError(error, t("recipe.tags.deleteFailedToast"));
            throw error;
          }
        }}
      />
    </div>
  );
}

function TagSection({ title, children }: { title: string | undefined; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {title ? <h2 className="px-1 font-display text-display-md font-bold">{title}</h2> : null}
      <Card padding="none">
        <ul className="flex flex-col divide-y divide-line">{children}</ul>
      </Card>
    </section>
  );
}

/**
 * The course or free toggle: how a library adopts courses, since no migration ever guessed at somebody else's tag names.
 * Two `aria-pressed` halves of one pill, so both states show at a glance.
 */
function KindToggle({ tag, onChange }: { tag: Tag; onChange: (kind: TagKind) => void }) {
  const t = useT();
  const half = (kind: TagKind, label: string) => (
    <button
      type="button"
      aria-pressed={tag.kind === kind}
      onClick={() => onChange(kind)}
      className={cn(
        "min-h-11 rounded-full px-3.5 text-sm font-semibold transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        tag.kind === kind ? "bg-brand-soft text-brand-soft-fg" : "text-fg-muted hover:text-fg",
      )}
    >
      {label}
    </button>
  );
  return (
    <div
      role="group"
      aria-label={t("recipe.tags.kindToggleLabel", { name: tag.name })}
      className="flex shrink-0 items-center rounded-full bg-well"
    >
      {half("course", t("recipe.tags.kindCourse"))}
      {half("free", t("recipe.tags.kindFree"))}
    </div>
  );
}

/** Create + edit in one dialog: `tag === null` means "create". */
function TagDialog({ open, onClose, tag }: { open: boolean; onClose: () => void; tag: Tag | null }) {
  const t = useT();
  const { householdId } = useActiveHousehold();
  const createTag = useCreateTag(householdId);
  const updateTag = useUpdateTag(householdId);
  const toast = useToast();

  const [name, setName] = useState(tag?.name ?? "");
  const [color, setColor] = useState(tag?.color ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  // Re-seed when a different tag is opened.
  const [seededFor, setSeededFor] = useState<string | null>(tag?.id ?? null);
  if (open && seededFor !== (tag?.id ?? null)) {
    setSeededFor(tag?.id ?? null);
    setName(tag?.name ?? "");
    setColor(tag?.color ?? "");
    setErrors({});
  }

  const pending = createTag.isPending || updateTag.isPending;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validate(CreateTagRequestSchema, {
      name,
      ...(color.trim().length > 0 ? { color: color.trim() } : {}),
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    try {
      if (tag) {
        await updateTag.mutateAsync({ tagId: tag.id, ...result.data });
        toast.success(t("recipe.tags.savedToast"), result.data.name);
      } else {
        await createTag.mutateAsync(result.data);
        toast.success(t("recipe.tags.createdToast"), result.data.name);
      }
      onClose();
    } catch (error) {
      if (isApiError(error) && error.code === "tag_name_taken") {
        setErrors({ name: t("recipe.tags.nameTakenError") });
        return;
      }
      setErrors(apiFieldErrors(error));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={tag ? t("recipe.tags.editTitle") : t("recipe.tags.createTitle")}
      size="sm"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        {errors._form ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {errors._form}
          </p>
        ) : null}
        <Input
          label={t("household.common.name")}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("recipe.tags.namePlaceholder")}
          error={errors.name}
          disabled={pending}
          autoFocus
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-fg">{t("recipe.tags.colorLegend")}</legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setColor("")}
              aria-pressed={color === ""}
              aria-label={t("recipe.tags.noColorAriaLabel")}
              className="tap flex items-center justify-center rounded-full bg-well px-3 text-sm text-fg-muted"
            >
              {color === "" ? <Check aria-hidden="true" className="size-4" /> : null}
              {t("recipe.tags.noColor")}
            </button>
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setColor(preset)}
                aria-pressed={color.toLowerCase() === preset}
                aria-label={t("recipe.tags.colorAriaLabel", { hex: preset })}
                style={{ backgroundColor: preset }}
                className="flex size-11 items-center justify-center rounded-full text-on-tone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {color.toLowerCase() === preset ? <Check aria-hidden="true" className="size-5" /> : null}
              </button>
            ))}
          </div>
          <Input
            label={t("recipe.tags.customHexLabel")}
            optional
            value={color}
            onChange={(event) => setColor(event.target.value)}
            placeholder="#ffab70"
            error={errors.color}
            disabled={pending}
            autoComplete="off"
            spellCheck={false}
          />
        </fieldset>

        <div className="flex items-center gap-2">
          <span className="text-sm text-fg-muted">{t("recipe.tags.previewLabel")}</span>
          <TagChip
            tag={{
              name: name.trim().length > 0 ? name : t("recipe.tags.previewName"),
              color: color || null,
            }}
          />
        </div>

        <div className="mt-1 flex gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            fullWidth
            disabled={pending}
            leftIcon={<X className="size-4" />}
          >
            {t("household.common.cancel")}
          </Button>
          <Button type="submit" loading={pending} fullWidth>
            {tag ? t("household.common.save") : t("household.common.create")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Named export as well, for the feature barrel; the router imports the default. */
export { TagsPage };

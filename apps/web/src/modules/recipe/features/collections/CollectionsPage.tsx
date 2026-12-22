/**
 * CollectionsPage: list and create collections ("Sammlungen") of the active household.
 */
import { useState } from "react";
import { ChevronRight, FolderPlus, Library, Plus } from "lucide-react";
import { CreateCollectionRequestSchema } from "@toon/shared";
import { Button, Card, Dialog, EmptyState, ErrorState, IconButton, Input, Skeleton, Textarea } from "@/components/ui";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { apiFieldErrors, validate, type FieldErrors } from "@/lib/validation";
import { useRequiredHouseholdId } from "@/lib/session";
import { AppLink } from "@/lib/nav";
import { useCollections, useCreateCollection } from "./lib/queries";

export default function CollectionsPage() {
  const t = useT();
  const householdId = useRequiredHouseholdId();
  const collections = useCollections(householdId);
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        actions={
          <IconButton label={t("recipe.collections.create")} icon={<Plus />} onClick={() => setCreateOpen(true)} />
        }
      />

      {collections.isPending ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <li key={index}>
              <Card padding="md" className="flex flex-col gap-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-24" />
              </Card>
            </li>
          ))}
        </ul>
      ) : collections.isError ? (
        <ErrorState error={collections.error} onRetry={() => void collections.refetch()} />
      ) : (collections.data ?? []).length === 0 ? (
        <EmptyState
          icon={<Library />}
          title={t("recipe.collections.emptyTitle")}
          description={t("recipe.collections.emptyDescription")}
          action={
            <Button onClick={() => setCreateOpen(true)} fullWidth leftIcon={<FolderPlus className="size-4" />}>
              {t("recipe.collections.createFirst")}
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(collections.data ?? []).map((collection) => (
            <li key={collection.id} className="flex">
              <AppLink
                to="/recipe/collections/$collectionId"
                params={{ collectionId: collection.id }}
                className="flex w-full items-center gap-3.5 rounded-card bg-surface p-4 text-fg transition-transform duration-150 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-control bg-tone-soft text-tone-soft-fg">
                  <Library aria-hidden="true" className="size-5.5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-item font-bold break-words hyphens-auto">{collection.name}</span>
                  {collection.description ? (
                    <span className="line-clamp-2 text-sm text-fg-muted">{collection.description}</span>
                  ) : null}
                  <span className="text-sm text-fg-muted">
                    {t("recipe.count.recipes", { count: collection.recipeCount ?? 0 })}
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-fg-subtle" />
              </AppLink>
            </li>
          ))}
        </ul>
      )}

      <CreateCollectionDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}

function CreateCollectionDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const householdId = useRequiredHouseholdId();
  const createCollection = useCreateCollection(householdId);
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  function close() {
    setName("");
    setDescription("");
    setErrors({});
    onClose();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validate(CreateCollectionRequestSchema, {
      name,
      description: description.trim().length > 0 ? description : null,
      recipeIds: [],
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    try {
      const collection = await createCollection.mutateAsync(result.data);
      toast.success(t("recipe.collections.createdToast"), collection.name);
      close();
    } catch (error) {
      setErrors(apiFieldErrors(error));
    }
  }

  return (
    <Dialog open={open} onClose={close} title={t("recipe.collections.createTitle")} size="sm">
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
          placeholder={t("recipe.collections.namePlaceholder")}
          error={errors.name}
          disabled={createCollection.isPending}
          autoFocus
        />
        <Textarea
          label={t("household.common.description")}
          optional
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          error={errors.description}
          disabled={createCollection.isPending}
        />
        <div className="mt-1 flex gap-2">
          <Button type="button" variant="secondary" onClick={close} fullWidth disabled={createCollection.isPending}>
            {t("household.common.cancel")}
          </Button>
          <Button type="submit" loading={createCollection.isPending} fullWidth>
            {t("household.common.create")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Named export as well, for the feature barrel; the router imports the default. */
export { CollectionsPage };

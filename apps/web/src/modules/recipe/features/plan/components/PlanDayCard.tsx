/**
 * PlanDayCard: one day of the week plan. A row on a phone and a portrait tablet (the day on the left, the photo on the
 * right), an upright card with the photo on top from `lg`; the difference is CSS only. Today is the card in the module's
 * solid colour, an empty day an outline to tap.
 *
 * A day may carry several entries (a flatshare plans lunch AND dinner), and this is the only place any of them can be
 * moved, marked cooked or unplanned, so every entry is rendered. ONE `ActionMenu` per entry, and each of its items is
 * `canMutate && {...}`: an empty menu renders no trigger, which is all the read-only state needs.
 */
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { type MealPlanEntry, type PlanDate, type RecipeListItem } from "@toon/shared";
import { ActionMenu, Button, ConfirmDialog, Dialog, Input, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n";
import { thumbnailUrl } from "@/modules/recipe/lib/api";
import { useSession } from "@/lib/session";
import { formatDayOfMonth, formatShortWeekdayDate, formatWeekdayShort } from "@/modules/recipe/lib/format";
import { AppLink } from "@/lib/nav";
import { optionalMinutes, optionalServings } from "@/modules/recipe/features/recipes/lib/format";
import { useRecipe } from "@/modules/recipe/features/recipes/lib/queries";
import { AddRecipeToListDialog } from "@/modules/recipe/features/shopping/components/AddRecipeToListDialog";
import {
  useAddRecipeToShoppingList,
  useCreateShoppingList,
  useShoppingLists,
} from "@/modules/recipe/features/shopping/lib/queries";
import {
  usePlanEntryCooked,
  usePlanEntryCookedUndo,
  usePlanEntryCreate,
  usePlanEntryDelete,
  usePlanEntryUpdate,
} from "../lib/queries";
import { PlanRecipePicker } from "./PlanRecipePicker";
import { PlanServingsDialog } from "./PlanServingsDialog";

/**
 * Mirrors the server's `COOK_UNDO_WINDOW_MS` (`apps/api/src/services/recipes/cookLog.ts`),
 * which is not exposed to the client — there is no shared constant to import, so
 * this is the same ten minutes, kept in sync by hand. Worth a second look if the
 * server's value ever changes.
 */
const CLIENT_COOK_UNDO_WINDOW_MS = 10 * 60 * 1000;

export interface PlanDayCardProps {
  householdId: string;
  date: PlanDate;
  /** The day's entries, position-sorted. Empty for a day with nothing planned. */
  entries: MealPlanEntry[];
  isToday: boolean;
  canMutate: boolean;
  /** Why not, when `canMutate` is false: the `title` on the disabled day. */
  reason?: string;
}

/** Weekday over number, in a column of its own; one line on top of the card from `lg`. */
function DayStamp({ date, isToday, quiet = false }: { date: PlanDate; isToday: boolean; quiet?: boolean }) {
  const t = useT();
  return (
    <span
      className={cn(
        "flex w-14 shrink-0 flex-col items-center justify-center py-3 leading-tight sm:w-20",
        "lg:w-full lg:flex-row lg:items-baseline lg:justify-start lg:gap-2 lg:px-4 lg:pt-3.5 lg:pb-2.5",
        quiet && !isToday && "text-fg-subtle",
      )}
    >
      <span className="text-control">{formatWeekdayShort(date)}</span>
      <span className="font-display text-display-md font-bold tabular-nums">{formatDayOfMonth(date)}</span>
      {isToday ? <span className="sr-only">{t("recipe.plan.day.today")}</span> : null}
    </span>
  );
}

interface PlanDayEntryProps {
  householdId: string;
  entry: MealPlanEntry;
  isToday: boolean;
  canMutate: boolean;
}

/** One entry's link, its own `ActionMenu` and its dialogs. */
function PlanDayEntry({ householdId, entry, isToday, canMutate }: PlanDayEntryProps) {
  const t = useT();
  const toast = useToast();
  const { isOnline } = useSession();

  const [servingsOpen, setServingsOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveDate, setMoveDate] = useState(entry.plannedOn);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [shoppingOpen, setShoppingOpen] = useState(false);

  const updateEntry = usePlanEntryUpdate(householdId);
  const deleteEntry = usePlanEntryDelete(householdId);
  const markCooked = usePlanEntryCooked(householdId);
  const undoCooked = usePlanEntryCookedUndo(householdId);

  // The recipe used by "Zutaten zur Einkaufsliste": the plan entry only carries
  // `PlanRecipeSchema`'s slim shape (thumb, title, meta), not the ingredients
  // `AddRecipeToListDialog` needs, so the full detail is fetched on demand — only
  // once the dialog is actually opened.
  const fullRecipe = useRecipe(shoppingOpen ? householdId : null, entry.recipeId);
  const shoppingLists = useShoppingLists(shoppingOpen ? householdId : null);
  const addToShoppingList = useAddRecipeToShoppingList();
  const createShoppingList = useCreateShoppingList(householdId);

  const withinUndoWindow =
    entry.cookedAt != null && Date.now() - new Date(entry.cookedAt).getTime() < CLIENT_COOK_UNDO_WINDOW_MS;

  function runMarkCooked() {
    markCooked.mutate(
      { recipeId: entry.recipeId, mealPlanEntryId: entry.id },
      { onSuccess: () => toast.success(t("recipe.plan.toast.cooked")) },
    );
  }

  function runUndoCooked() {
    undoCooked.mutate(
      { recipeId: entry.recipeId },
      { onSuccess: () => toast.success(t("recipe.recipes.detail.cookedUndoneToast")) },
    );
  }

  function submitMove() {
    updateEntry.mutate(
      { entryId: entry.id, patch: { plannedOn: moveDate } },
      {
        onSuccess: () => {
          toast.success(t("recipe.plan.toast.moved"));
          setMoveOpen(false);
        },
        onError: (error) => toast.fromError(error, t("recipe.plan.toast.failed")),
      },
    );
  }

  async function confirmRemove() {
    try {
      await deleteEntry.mutateAsync(entry.id);
      toast.success(t("recipe.plan.toast.removed"));
    } catch (error) {
      toast.fromError(error, t("recipe.plan.toast.failed"));
      // Rethrown so ConfirmDialog keeps itself open on failure.
      throw error;
    }
  }

  const image = thumbnailUrl(entry.recipe);
  const servings = optionalServings(entry.servings ?? entry.recipe.servingsAmount, entry.recipe.servingsUnit);
  const meta = [optionalMinutes(entry.recipe.totalMinutes), servings].filter(Boolean).join(", ");

  return (
    <div className="relative flex min-w-0 flex-1 lg:flex-none">
      <AppLink
        to="/recipe/recipes/$recipeId"
        params={{ recipeId: entry.recipeId }}
        className="flex min-h-24 min-w-0 flex-1 rounded-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:min-h-28 lg:flex-col-reverse"
      >
        <span
          className={cn("flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-3 pr-3 lg:px-4", !image && "pr-14")}
        >
          <span className="text-item font-bold break-words hyphens-auto">{entry.recipe.title}</span>
          <span className={cn("text-sm", !isToday && "text-fg-muted")}>
            {meta}
            {entry.cookedAt != null ? (
              <>
                {meta ? ", " : ""}
                <Check aria-hidden="true" className="inline size-3.5 align-text-bottom" /> {t("recipe.plan.day.cooked")}
              </>
            ) : null}
          </span>
        </span>
        {image ? (
          <span className="relative w-27 shrink-0 sm:w-44 lg:h-36 lg:w-full">
            <img
              src={image}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full rounded-card bg-well object-cover"
            />
          </span>
        ) : null}
      </AppLink>
      {/* Over the photo's corner, beside the link and not in it. */}
      <ActionMenu
        label={t("recipe.plan.entry.menuLabel", { title: entry.recipe.title })}
        title={entry.recipe.title}
        triggerVariant={image ? "scrim" : "ghost"}
        triggerSize="sm"
        className="absolute top-1.5 right-1.5"
        items={[
          canMutate && {
            label: t("recipe.plan.entry.servings"),
            onSelect: () => setServingsOpen(true),
          },
          canMutate &&
            entry.cookedAt == null && {
              label: t("recipe.plan.entry.markCooked"),
              onSelect: runMarkCooked,
            },
          canMutate &&
            withinUndoWindow && {
              label: t("recipe.recipes.detail.cookedUndo"),
              onSelect: runUndoCooked,
            },
          canMutate && {
            label: t("recipe.plan.entry.move"),
            onSelect: () => {
              setMoveDate(entry.plannedOn);
              setMoveOpen(true);
            },
          },
          canMutate && {
            label: t("recipe.plan.entry.addToList"),
            onSelect: () => setShoppingOpen(true),
          },
          canMutate && {
            label: t("recipe.plan.entry.remove"),
            variant: "danger" as const,
            onSelect: () => setRemoveOpen(true),
          },
        ]}
      />

      <PlanServingsDialog
        open={servingsOpen}
        onClose={() => setServingsOpen(false)}
        householdId={householdId}
        entry={entry}
      />

      <Dialog
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        title={t("recipe.plan.move.title", { title: entry.recipe.title })}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMoveOpen(false)} fullWidth>
              {t("recipe.plan.action.cancel")}
            </Button>
            <Button onClick={submitMove} loading={updateEntry.isPending} fullWidth>
              {t("recipe.plan.move.submit")}
            </Button>
          </>
        }
      >
        <Input
          type="date"
          label={t("recipe.plan.move.dateLabel")}
          value={moveDate}
          onChange={(event) => setMoveDate(event.target.value)}
        />
      </Dialog>

      <ConfirmDialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onConfirm={confirmRemove}
        title={t("recipe.plan.remove.confirmTitle", { title: entry.recipe.title })}
        destructive
      />

      {shoppingOpen && fullRecipe.data ? (
        <AddRecipeToListDialog
          open={shoppingOpen}
          onClose={() => setShoppingOpen(false)}
          recipe={fullRecipe.data}
          initialServings={entry.servings ?? entry.recipe.servingsAmount ?? 1}
          lists={shoppingLists.data ?? []}
          listsLoading={shoppingLists.isPending}
          submitting={addToShoppingList.isPending}
          canCreateList={isOnline}
          creatingList={createShoppingList.isPending}
          onCreateList={(name) => createShoppingList.mutateAsync({ name })}
          onSubmit={async ({ listId, servings, ingredientIds }) => {
            try {
              const result = await addToShoppingList.addRecipe({
                householdId,
                listId,
                recipeId: entry.recipeId,
                servings,
                ingredientIds,
              });
              setShoppingOpen(false);
              toast.success(
                t("recipe.recipes.detail.addedToListToast"),
                t("recipe.recipes.detail.addedToListDetail", {
                  listName: result.list.name,
                  count: result.items.length,
                }),
              );
            } catch (error) {
              toast.fromError(error, t("recipe.recipes.detail.addToListFailedToast"));
            }
          }}
        />
      ) : null}
    </div>
  );
}

export function PlanDayCard({ householdId, date, entries, isToday, canMutate, reason }: PlanDayCardProps) {
  const t = useT();
  const toast = useToast();
  const [pickerOpen, setPickerOpen] = useState(false);
  const createEntry = usePlanEntryCreate(householdId);

  function selectRecipe(recipe: RecipeListItem) {
    createEntry.mutate(
      { recipeId: recipe.id, plannedOn: date },
      {
        onSuccess: () => toast.success(t("recipe.plan.toast.planned")),
        onError: (error) => toast.fromError(error, t("recipe.plan.toast.failed")),
      },
    );
  }

  if (entries.length > 0) {
    return (
      <div
        className={cn("flex min-w-0 rounded-card lg:flex-col", isToday ? "bg-tone text-on-tone" : "bg-surface text-fg")}
      >
        <DayStamp date={date} isToday={isToday} />
        <div className="flex min-w-0 flex-1 flex-col gap-1 lg:gap-2 lg:pb-1.5">
          {entries.map((entry) => (
            <PlanDayEntry
              key={entry.id}
              householdId={householdId}
              entry={entry}
              isToday={isToday}
              canMutate={canMutate}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        disabled={!canMutate}
        title={reason}
        aria-label={t("recipe.plan.day.addAriaLabel", { day: formatShortWeekdayDate(date) })}
        className={cn(
          "group flex min-w-0 rounded-card text-left disabled:cursor-not-allowed disabled:opacity-60 lg:min-h-60 lg:flex-col",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          isToday ? "bg-tone text-on-tone" : "text-fg",
        )}
      >
        <DayStamp date={date} isToday={isToday} quiet />
        <span
          className={cn(
            "flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2 text-control font-semibold transition-colors duration-150",
            isToday
              ? "pr-14 lg:pr-0"
              : "my-1.5 rounded-full border border-dashed border-line-strong group-hover:border-fg-muted lg:my-0 lg:w-full lg:flex-col lg:rounded-card",
          )}
        >
          <Plus aria-hidden="true" className="size-5" />
          {t("recipe.plan.day.empty")}
        </span>
      </button>

      <PlanRecipePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        householdId={householdId}
        date={date}
        onSelect={selectRecipe}
      />
    </>
  );
}

/** The week before its data is there, in the same shapes. */
export function PlanWeekSkeleton() {
  const t = useT();
  return (
    <div
      className="flex flex-col gap-2.5 lg:grid lg:grid-cols-4 lg:gap-3"
      aria-busy="true"
      aria-label={t("recipe.plan.loading")}
    >
      {Array.from({ length: 7 }, (_, index) => (
        <div key={index} aria-hidden="true" className="h-17 animate-skeleton rounded-card bg-skeleton lg:h-60" />
      ))}
    </div>
  );
}

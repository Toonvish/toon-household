/**
 * RecipeDetailPage.
 *
 *  - Ingredients, method, servings scaler and cook mode are `RecipeBody`, which the page behind a share link shows too.
 *  - "Gekocht" POSTs the cook log, then becomes "Rückgängig" for `COOK_UNDO_WINDOW_MS`; the success toast offers the
 *    same undo, so it survives either of them going away.
 *  - The hero owns the top edge instead of `ScreenHeader`.
 */
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ChefHat, Check, Copy, Pencil, Printer, RotateCcw, Share2, Trash2 } from "lucide-react";
import { addPlanDays, isPlanDate, planWeek, startOfPlanWeek, todayPlanDate, type RecipeDetail } from "@toon/shared";
import {
  ActionMenu,
  type ActionMenuItem,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  Dialog,
  ErrorState,
  IconButton,
  Input,
  LoadingBlock,
  buttonClasses,
  useToast,
} from "@/components/ui";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { ShareLinkDialog } from "@/components/share/ShareLinkDialog";
import { markRecipeCooked, mediaUrl } from "@/modules/recipe/lib/api";
import { invalidate } from "@/modules/recipe/lib/queries";
import { formatDayOfMonth, formatPlanDateNear, formatRelative, formatWeekdayShort } from "@/modules/recipe/lib/format";
import { storageKeys, writeStorage } from "@/lib/storage";
import { useT } from "@/lib/i18n";
import { useActiveHousehold, useCanMutate, useCurrentUser, useEmailVerificationBlock, useSession } from "@/lib/session";
import { useIsWideViewport } from "@/lib/viewport";
import "./print.css";
import { AppLink, useAppNavigate, useRouteParam } from "@/lib/nav";
import { canModifyOwn } from "./lib/permissions";
import { useRecipeReader } from "./lib/reader";
import { copyToClipboard } from "@/lib/share";
import { recipeToPlainText } from "./lib/format";
import { duplicatePayload, useCreateRecipe, recipeShareSource, useDeleteRecipe, useRecipe } from "./lib/queries";
import { RecipeBody } from "./components/RecipeBody";
import { RecipeFacts } from "./components/RecipeFacts";
import { RecipeHero } from "./components/RecipeHero";
import { AddRecipeToListDialog } from "@/modules/recipe/features/shopping/components/AddRecipeToListDialog";
import {
  useAddRecipeToShoppingList,
  useCreateShoppingList,
  useShoppingLists,
} from "@/modules/recipe/features/shopping/lib/queries";
import { useLastPlanned, usePlanEntryCreate, usePlanEntryCookedUndo } from "@/modules/recipe/features/plan/lib/queries";

/**
 * Mirrors the server's `COOK_UNDO_WINDOW_MS` (`apps/api/src/services/recipes/cookLog.ts`,
 * same duplication as `PlanDayCard.tsx` — there is no shared constant to import). Only
 * the CALLER's own most recent tap, tracked locally: the server enforces "own row"
 * independently, this just decides when the button/toast offer the undo at all.
 */
const COOK_UNDO_WINDOW_MS = 10 * 60 * 1000;

export default function RecipeDetailPage() {
  const t = useT();
  const recipeId = useRouteParam("recipeId");
  // The two mutation hooks below have to be called unconditionally (rules of
  // hooks), i.e. above the loading/error early-returns, before `recipe.id` (the
  // narrowed, guaranteed-present value) exists — this is the same route param,
  // just with the fallback the API calls already need at that point.
  const safeRecipeId = recipeId ?? "";
  const { householdId, role } = useActiveHousehold();
  const { isOnline } = useSession();
  const unverified = useEmailVerificationBlock();
  const { canMutate, reason: mutateReason } = useCanMutate();
  const user = useCurrentUser();
  const navigate = useAppNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const wide = useIsWideViewport();

  const query = useRecipe(householdId, recipeId);
  const loaded = query.data;

  const deleteRecipe = useDeleteRecipe(householdId);
  const createRecipe = useCreateRecipe(householdId);
  const undoCooked = usePlanEntryCookedUndo(householdId ?? "");
  // "Zuletzt geplant", counting today: `before` is exclusive, so ask for tomorrow.
  const today = todayPlanDate();
  const lastPlannedOn = useLastPlanned(householdId ?? null, addPlanDays(today, 1)).data?.get(safeRecipeId);
  const lastPlanned = lastPlannedOn
    ? t("recipe.plan.lastPlanned", { date: formatPlanDateNear(lastPlannedOn, today) })
    : undefined;

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shoppingOpen, setShoppingOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  // Own-tap undo window (R18): only this session's own successful "Gekocht" tap
  // offers the undo affordance — the server enforces "own row" separately.
  const [cookedJustNowAt, setCookedJustNowAt] = useState<number | null>(null);

  // "Zur Einkaufsliste" always goes through `AddRecipeToListDialog` — never a one-tap
  // add to a remembered list — so the cook can untick the salt and the olive oil
  // before anything lands on the list. Loaded up front so the dialog opens with
  // its list picker already filled.
  const shoppingLists = useShoppingLists(householdId);
  const addToShoppingList = useAddRecipeToShoppingList();
  // A household with no list at all would make "Zur Einkaufsliste" a dead end, so the
  // dialog can create the first one.
  const createShoppingList = useCreateShoppingList(householdId);

  const reader = useRecipeReader(loaded, recipeId);

  function runUndoCooked() {
    undoCooked.mutate(
      { recipeId: safeRecipeId },
      {
        onSuccess: async () => {
          setCookedJustNowAt(null);
          await invalidate.recipe(qc, householdId ?? "", safeRecipeId);
          toast.success(t("recipe.recipes.detail.cookedUndoneToast"));
        },
      },
    );
  }

  const markCooked = useMutation({
    mutationFn: () => markRecipeCooked(householdId ?? "", safeRecipeId, {}),
    onSuccess: async () => {
      setCookedJustNowAt(Date.now());
      await invalidate.recipe(qc, householdId ?? "", safeRecipeId);
      toast.toast({
        title: t("recipe.recipes.detail.cookedToast"),
        variant: "success",
        action: { label: t("recipe.recipes.detail.cookedUndo"), onClick: runUndoCooked },
      });
    },
    onError: (error) => toast.fromError(error, t("recipe.recipes.detail.cookedFailedToast")),
  });

  const cookedRecently = cookedJustNowAt != null && Date.now() - cookedJustNowAt < COOK_UNDO_WINDOW_MS;

  const backToLibrary = { to: "/recipe", label: t("recipe.recipes.action.backToList") };

  if (query.isPending) {
    return (
      <>
        <ScreenHeader back={backToLibrary} />
        <LoadingBlock label={t("recipe.recipes.detail.loading")} />
      </>
    );
  }

  if (query.isError || !loaded) {
    return (
      <div className="flex flex-col gap-4">
        <ScreenHeader back={backToLibrary} />
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          action={
            <AppLink to="/recipe" className={buttonClasses({ variant: "secondary" })}>
              {t("recipe.recipes.action.backToList")}
            </AppLink>
          }
        />
      </div>
    );
  }

  // Non-optional alias so the async callbacks below close over a narrowed value.
  const recipe: RecipeDetail = loaded;

  // Role AND a confirmed e-mail address: an unconfirmed one makes the whole
  // account read-only (lib/session.tsx), so Bearbeiten/Duplizieren/Löschen go
  // with it — offering them would only produce a 403 after the confirm dialog.
  // Deliberately NOT `useCanMutate()`, which also reports false offline: this
  // screen has always kept its edit entry point visible without a signal, and the
  // form itself is what refuses to save there.
  const canEdit = canModifyOwn(role, user.id, recipe.createdBy) && unverified === undefined;
  const image = mediaUrl(recipe.imageUrl);
  // The course already stands above the title.
  const freeTags = recipe.tags.filter((tag) => tag.kind === "free");

  const plainText = () =>
    recipeToPlainText({
      title: recipe.title,
      description: recipe.description,
      servingsAmount: reader.servings,
      servingsUnit: recipe.servingsUnit,
      totalMinutes: recipe.totalMinutes,
      ingredients: reader.ingredients,
      steps: recipe.steps,
      notes: recipe.notes,
      sourceUrl: recipe.sourceUrl,
    });

  async function copyIngredients() {
    const lines = plainText();
    const ok = await copyToClipboard(lines);
    if (ok) {
      toast.success(
        t("recipe.recipes.detail.copiedToast"),
        reader.scaled ? t("recipe.recipes.detail.copiedScaledDetail", { servings: reader.servings }) : undefined,
      );
    } else toast.error(t("recipe.recipes.detail.copyUnavailableToast"));
  }

  async function duplicate() {
    try {
      const copy = await createRecipe.mutateAsync(duplicatePayload(recipe));
      toast.success(t("recipe.recipes.detail.duplicatedToast"), copy.title);
      navigate({ to: "/recipe/recipes/$recipeId", params: { recipeId: copy.id } });
    } catch (error) {
      toast.fromError(error, t("recipe.recipes.detail.duplicateFailedToast"));
    }
  }

  const cookedDisabled = !canMutate || markCooked.isPending || undoCooked.isPending;
  const toggleCooked = cookedRecently ? runUndoCooked : () => markCooked.mutate();

  const actionMenuItems: Array<ActionMenuItem | null | false | undefined> = [
    canEdit && {
      label: t("recipe.recipes.detail.actions.edit"),
      icon: <Pencil />,
      onSelect: () => {
        void navigate({ to: "/recipe/recipes/$recipeId/edit", params: { recipeId: recipe.id } });
      },
    },
    // A tablet has room for these two beside "Kochmodus". Same `useCanMutate()` gate there (online-only writes).
    !wide && {
      label: cookedRecently ? t("recipe.recipes.detail.cookedUndo") : t("recipe.recipes.detail.markCookedAriaLabel"),
      description: canMutate ? undefined : mutateReason,
      icon: cookedRecently ? <RotateCcw /> : <Check />,
      disabled: cookedDisabled,
      onSelect: toggleCooked,
    },
    !wide && {
      label: t("recipe.recipes.detail.planDayAction"),
      description: canMutate ? undefined : mutateReason,
      icon: <CalendarDays />,
      disabled: !canMutate,
      onSelect: () => setPlanOpen(true),
    },
    {
      label: t("recipe.recipes.detail.actions.copyText"),
      icon: <Copy />,
      onSelect: () => void copyIngredients(),
    },
    {
      label: t("recipe.recipes.detail.actions.print"),
      icon: <Printer />,
      onSelect: () => window.print(),
    },
    {
      label: t("recipe.recipes.detail.actions.duplicate"),
      // The menu closes on select, so `isPending` is no longer visible —
      // disabling is what keeps a second tap from creating a second copy.
      description: createRecipe.isPending ? t("recipe.recipes.detail.actions.duplicating") : undefined,
      icon: <ChefHat />,
      disabled: createRecipe.isPending,
      onSelect: () => void duplicate(),
    },
    canEdit && {
      label: t("recipe.recipes.detail.actions.delete"),
      icon: <Trash2 />,
      variant: "danger" as const,
      onSelect: () => setConfirmDelete(true),
    },
  ];

  const notesCard = recipe.notes ? (
    <Card padding="md">
      <h2 className="mb-2 font-display text-display-md font-bold">{t("recipe.recipes.detail.notesHeading")}</h2>
      <p className="leading-relaxed whitespace-pre-line text-fg-body">{recipe.notes}</p>
    </Card>
  ) : null;

  const byline = (
    <p className="px-1 text-sm text-fg-muted">
      {/* Tag names are CONTENT; only the "von …" frame is a key. */}
      {freeTags.length > 0 ? `${freeTags.map((tag) => tag.name).join(", ")} · ` : ""}
      {t("recipe.recipes.detail.byline", { author: recipe.author.name, date: formatRelative(recipe.createdAt) })}
    </p>
  );

  return (
    <article className="recipe-print flex flex-1 flex-col gap-4">
      <RecipeHero
        title={recipe.title}
        image={image}
        imageAlt={t("recipe.recipes.detail.imageAlt", { title: recipe.title })}
        tags={recipe.tags}
        actions={
          <>
            <IconButton
              label={t("recipe.recipes.detail.actions.share")}
              icon={<Share2 />}
              variant="scrim"
              onClick={() => setSharing(true)}
            />
            <ActionMenu
              label={t("recipe.recipes.detail.actionsMenuLabel")}
              title={recipe.title}
              items={actionMenuItems}
              triggerVariant="scrim"
            />
          </>
        }
      >
        <RecipeFacts recipe={recipe} lastPlanned={lastPlanned} />
        {recipe.description ? (
          <p className="max-w-prose text-control leading-relaxed text-pretty">{recipe.description}</p>
        ) : null}
        {wide ? (
          <div data-print="hide" className="mt-2 flex flex-wrap gap-2.5">
            {recipe.steps.length > 0 ? (
              <Button size="lg" onClick={() => reader.setCooking(true)} leftIcon={<ChefHat className="size-5.5" />}>
                {t("recipe.recipes.detail.cookModeAction")}
              </Button>
            ) : null}
            <Button
              size="lg"
              variant="secondary"
              className="text-band-fg!"
              leftIcon={cookedRecently ? <RotateCcw className="size-5" /> : <Check className="size-5" />}
              disabled={cookedDisabled}
              title={mutateReason}
              onClick={toggleCooked}
            >
              {cookedRecently ? t("recipe.recipes.detail.cookedUndo") : t("recipe.recipes.detail.cookedAction")}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="text-band-fg!"
              leftIcon={<CalendarDays className="size-5" />}
              disabled={!canMutate}
              title={mutateReason}
              onClick={() => setPlanOpen(true)}
            >
              {t("recipe.recipes.detail.planDayAction")}
            </Button>
          </div>
        ) : null}
      </RecipeHero>

      <RecipeBody
        recipe={recipe}
        reader={reader}
        addToList={{ onSelect: () => setShoppingOpen(true), blocked: unverified }}
        notes={notesCard}
        byline={byline}
      />

      <AddRecipeToListDialog
        open={shoppingOpen}
        onClose={() => setShoppingOpen(false)}
        recipe={recipe}
        initialServings={reader.servings}
        lists={shoppingLists.data ?? []}
        listsLoading={shoppingLists.isPending}
        submitting={addToShoppingList.isPending}
        // Creating a list is online-only (see lib/persist.ts: only ITEM mutations are
        // queued offline), so the offer is hidden rather than shown and then failing.
        canCreateList={isOnline}
        creatingList={createShoppingList.isPending}
        onCreateList={(name) => createShoppingList.mutateAsync({ name })}
        onSubmit={async ({ listId, servings: targetServings, ingredientIds }) => {
          try {
            const result = await addToShoppingList.addRecipe({
              householdId: householdId ?? "",
              listId,
              recipeId: recipe.id,
              servings: targetServings,
              ingredientIds,
            });
            writeStorage(storageKeys.lastShoppingListId, `${householdId}:${listId}`);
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

      <ShareLinkDialog
        open={sharing}
        onClose={() => setSharing(false)}
        name={recipe.title}
        description={t("recipe.share.about")}
        source={recipeShareSource(householdId ?? "", recipe.id)}
      />

      <PlanForDayDialog
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        householdId={householdId ?? ""}
        recipeId={recipe.id}
        title={recipe.title}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        destructive
        title={t("recipe.recipes.detail.deleteConfirm.title")}
        description={t("recipe.recipes.detail.deleteConfirm.description", { title: recipe.title })}
        confirmLabel={t("recipe.recipes.detail.deleteConfirm.confirm")}
        onConfirm={async () => {
          try {
            await deleteRecipe.mutateAsync(recipe.id);
            toast.success(t("recipe.recipes.detail.deletedToast"));
            navigate({ to: "/recipe", replace: true });
          } catch (error) {
            toast.fromError(error, t("recipe.recipes.detail.deleteFailedToast"));
            throw error;
          }
        }}
      />
    </article>
  );
}

/**
 * "Für einen Tag planen" (A04 §5 header rail). No artboard covers this dialog and
 * no task in the plan owns a standalone file for it — `recipe.recipes.detail.planDialogTitle`
 * is the only key reserved for it, so the rest of its copy reuses existing `recipe.plan.*`
 * keys the same way this screen already reuses `recipe.shopping.*` ones for the list
 * target picker. The week containing today is offered as chips (the common case is
 * "some evening this week"), and the date input underneath keeps any other date one
 * tap away; both write the same `date`, so a chip lights up whenever the input lands
 * inside the week. `usePlanEntryCreate` (T7.3) is idempotent server-side (201 new /
 * 200 already planned).
 */
function PlanForDayDialog({
  open,
  onClose,
  householdId,
  recipeId,
  title,
}: {
  open: boolean;
  onClose: () => void;
  householdId: string;
  recipeId: string;
  title: string;
}) {
  const t = useT();
  const toast = useToast();
  const create = usePlanEntryCreate(householdId);
  const [date, setDate] = useState(() => todayPlanDate());
  const today = todayPlanDate();
  const week = planWeek(startOfPlanWeek(today));
  // Same rule as `/plan`'s picker: the latest day strictly before the chosen one.
  const validDate = isPlanDate(date) ? date : today;
  const lastPlanned = useLastPlanned(open ? householdId : null, validDate).data?.get(recipeId);

  // The dialog stays mounted between openings, so last time's pick would otherwise
  // be pre-selected the next time — today is the honest default every time. Reset
  // during render (React's adjust-state-on-prop-change pattern), not in an effect,
  // so the stale date is never committed to the DOM for a frame.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDate(today);
  }

  function submit() {
    create.mutate(
      { recipeId, plannedOn: date },
      {
        onSuccess: () => {
          toast.success(t("recipe.plan.toast.planned"));
          onClose();
        },
        onError: (error) => toast.fromError(error, t("recipe.plan.toast.failed")),
      },
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("recipe.recipes.detail.planDialogTitle", { title })}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={create.isPending} fullWidth>
            {t("recipe.plan.action.cancel")}
          </Button>
          <Button onClick={submit} loading={create.isPending} fullWidth>
            {t("common.confirmDialog.confirm")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-fg">{t("recipe.plan.strip.heading")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {week.map((day) => (
              <Chip
                key={day}
                label={t("recipe.plan.day.eyebrow", {
                  weekday: formatWeekdayShort(day),
                  day: formatDayOfMonth(day),
                })}
                selected={day === date}
                onSelect={() => setDate(day)}
              />
            ))}
          </div>
        </fieldset>
        <Input
          type="date"
          label={t("recipe.recipes.detail.planDialog.dateLabel")}
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
        {lastPlanned ? (
          <p className="text-sm text-fg-muted">
            {t("recipe.plan.lastPlanned", { date: formatPlanDateNear(lastPlanned, validDate) })}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

/** Named export as well, for the feature barrel; the router imports the default. */
export { RecipeDetailPage };

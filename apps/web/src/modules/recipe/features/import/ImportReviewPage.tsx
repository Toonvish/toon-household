/**
 * /import/:draftId — the review screen.
 *
 * OCR is never perfect, so this is the screen that decides whether importing is
 * pleasant or painful:
 *   - source on the left / parsed fields on the right (tabs on mobile),
 *   - "bitte prüfen" flags from the per-field confidence,
 *   - bulk fixers that turn raw lines into ingredients or steps,
 *   - autosave (~1s debounced PATCH) so a phone interruption loses nothing,
 *   - explicit German handling for every API failure.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import { Check, CircleAlert, FileText, LoaderCircle, PenLine, Save, Trash2, TriangleAlert, Users } from "lucide-react";
import type { ParsedRecipe } from "@toon/shared";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { Tabs } from "@/components/ui";
import { useT } from "@/lib/i18n";
import {
  Button,
  ConfirmDialog,
  Label,
  Select,
  readChangeValue,
  useActiveHouseholdState,
  useImportAvailability,
  useShellToast,
} from "./lib/shell";
import { useDraftIdFromRoute, useImportNavigation } from "./lib/navigation";
import { useCommitDraft, useDeleteDraft, useDraft, useHouseholdTags } from "./lib/queries";
import { useDraftAutosave } from "./lib/useAutosave";
import {
  appendIngredientFromLine,
  appendStepFromLine,
  normalizeParsedRecipe,
  validateForCommit,
} from "./lib/draftEdit";
import { CONFIDENCE_WARN, countRowsNeedingCheck, formatConfidence } from "./lib/confidence";
import { resolveDescribedError } from "./lib/importErrorText";
import SourceViewer from "./components/SourceViewer";
import ParsedRecipeEditor from "./components/ParsedRecipeEditor";
import ImportErrorPanel from "./components/ImportErrorPanel";
import { describeDraftSource } from "./components/PendingDraftsList";

export interface ImportReviewPageProps {
  /** Optional override when the route param is named differently. */
  draftId?: string;
}

type MobileTab = "source" | "form";

export default function ImportReviewPage({ draftId: draftIdProp }: ImportReviewPageProps = {}) {
  const t = useT();
  const draftId = useDraftIdFromRoute(draftIdProp);
  const navigation = useImportNavigation();
  const toast = useShellToast();
  const offline = useImportAvailability();
  const { householdId: activeHouseholdId, households, switchHousehold } = useActiveHouseholdState();

  const candidateHouseholdIds = useMemo(() => {
    const ids: string[] = [];
    if (typeof activeHouseholdId === "string" && activeHouseholdId.length > 0) ids.push(activeHouseholdId);
    for (const household of households) if (!ids.includes(household.id)) ids.push(household.id);
    return ids;
  }, [activeHouseholdId, households]);

  const draftQuery = useDraft(draftId, candidateHouseholdIds);
  const draft = draftQuery.data?.draft;
  const draftHouseholdId = draftQuery.data?.householdId;

  const tagsQuery = useHouseholdTags(draftHouseholdId);
  const tagSuggestions = useMemo(() => (tagsQuery.data ?? []).map((tag) => tag.name), [tagsQuery.data]);

  const [parsed, setParsed] = useState<ParsedRecipe | undefined>(undefined);
  const [loadedDraftId, setLoadedDraftId] = useState<string | undefined>(undefined);
  const [mobileTab, setMobileTab] = useState<MobileTab>("form");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [commitError, setCommitError] = useState<unknown>(undefined);

  // Adopt the server payload exactly once per draft, so autosave never fights typing.
  useEffect(() => {
    if (draft === undefined) return;
    if (loadedDraftId === draft.id) return;
    setParsed(normalizeParsedRecipe(draft.parsed));
    setLoadedDraftId(draft.id);
  }, [draft, loadedDraftId]);

  const autosave = useDraftAutosave({
    householdId: draftHouseholdId,
    draftId: draft?.id,
    value: parsed,
    baseline: draft?.parsed,
    enabled: draft !== undefined && draft.status === "pending",
  });

  const commit = useCommitDraft();
  const remove = useDeleteDraft();

  const validation = useMemo(
    () => (parsed === undefined ? { ok: false, problems: [], warnings: [] } : validateForCommit(parsed)),
    [parsed],
  );
  const rowChecks = useMemo(
    () => (parsed === undefined ? { ingredients: 0, steps: 0 } : countRowsNeedingCheck(parsed)),
    [parsed],
  );

  const handleSave = useCallback(async () => {
    if (parsed === undefined || draft === undefined || draftHouseholdId === undefined) return;
    setCommitError(undefined);
    const normalized = normalizeParsedRecipe(parsed);
    const check = validateForCommit(normalized);
    if (!check.ok) {
      toast({ title: check.problems[0] ?? t("recipe.import.review.toast.saveFallback"), variant: "error" });
      setMobileTab("form");
      return;
    }
    try {
      await autosave.saveNow();
      const response = await commit.mutateAsync({
        householdId: draftHouseholdId,
        draftId: draft.id,
        parsed: normalized,
        tags: normalized.tags,
      });
      toast({
        title: t("recipe.import.review.toast.saved.title"),
        description: response.recipe.title,
        variant: "success",
      });
      navigation.toRecipe(response.recipe.id, { replace: true });
    } catch (error) {
      setCommitError(error);
    }
  }, [autosave, commit, draft, draftHouseholdId, navigation, parsed, t, toast]);

  const handleDiscard = useCallback(() => {
    if (draft === undefined || draftHouseholdId === undefined) return;
    setConfirmOpen(false);
    remove.mutate(
      { householdId: draftHouseholdId, draftId: draft.id },
      {
        onSuccess: () => {
          toast({ title: t("recipe.import.review.toast.discarded.title"), variant: "info" });
          navigation.toImport({ replace: true });
        },
        onError: (error) => {
          const described = resolveDescribedError(t, error);
          toast({ title: described.title, description: described.hint, variant: "error" });
        },
      },
    );
  }, [draft, draftHouseholdId, navigation, remove, t, toast]);

  const addLineAsIngredient = useCallback((line: string) => {
    setParsed((current) => (current === undefined ? current : appendIngredientFromLine(current, line)));
  }, []);

  const addLineAsStep = useCallback((line: string) => {
    setParsed((current) => (current === undefined ? current : appendStepFromLine(current, line)));
  }, []);

  /* ------------------------------ load states ----------------------------- */

  if (draftId === undefined) {
    return (
      <PageShell>
        <ImportErrorPanel
          error={new Error(t("recipe.import.review.noDraft"))}
          actions={
            <Button type="button" variant="secondary" onClick={() => navigation.toImport()}>
              {t("recipe.import.review.toImport")}
            </Button>
          }
        />
      </PageShell>
    );
  }

  if (draftQuery.isLoading) {
    return (
      <PageShell>
        <div className="space-y-3" aria-busy="true">
          <div className="h-12 animate-pulse rounded-full bg-surface" />
          <div className="h-56 animate-pulse rounded-card bg-surface" />
          <div className="h-72 animate-pulse rounded-card bg-surface" />
        </div>
      </PageShell>
    );
  }

  if (draftQuery.isError || draft === undefined || draftHouseholdId === undefined || parsed === undefined) {
    return (
      <PageShell>
        <ImportErrorPanel
          error={draftQuery.error ?? new Error(t("recipe.import.review.loadError"))}
          onRetry={() => void draftQuery.refetch()}
          actions={
            <Button type="button" variant="secondary" onClick={() => navigation.toImport()}>
              {t("recipe.import.review.toOverview")}
            </Button>
          }
        />
      </PageShell>
    );
  }

  const overall = draft.confidence ?? parsed.confidence.overall;
  const source = describeDraftSource(draft);
  const SourceIcon = source.icon;
  const groupMismatch = activeHouseholdId !== undefined && activeHouseholdId !== draftHouseholdId;
  const householdOfDraft = households.find((household) => household.id === draftHouseholdId);
  const committed = draft.status === "reviewed" && typeof draft.recipeId === "string";

  return (
    <PageShell title={(parsed.title ?? "").trim().length > 0 ? parsed.title : undefined}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-sm text-fg-muted">
        <SourceIcon aria-hidden className="size-4.5" />
        <span>{source.label}</span>
        <span aria-hidden>·</span>
        <span>{t("recipe.import.review.quality", { value: formatConfidence(overall) })}</span>
        <span className={clsx("flex items-center gap-1.5 sm:ml-auto", autosave.state === "error" && "text-danger")}>
          {autosave.state === "saving" ? (
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
          ) : autosave.state === "saved" ? (
            <Check aria-hidden className="size-4 text-brand-text" />
          ) : autosave.state === "error" ? (
            <CircleAlert aria-hidden className="size-4" />
          ) : (
            <PenLine aria-hidden className="size-4" />
          )}
          {autosave.label}
        </span>
      </p>

      {autosave.state === "error" ? (
        <div className="rounded-card bg-danger-soft px-4 py-3 text-sm">
          <p className="font-bold text-danger-soft-fg">{t("recipe.import.review.autosaveError.title")}</p>
          <p className="mt-1 text-danger-soft-fg">{autosave.errorHint}</p>
          <Button type="button" variant="secondary" className="mt-2" onClick={() => void autosave.saveNow()}>
            {t("recipe.import.review.autosaveError.retry")}
          </Button>
        </div>
      ) : null}

      {committed ? (
        <div className="rounded-card bg-success-soft px-4 py-3 text-sm">
          <p className="font-bold text-success-soft-fg">{t("recipe.import.review.committed.title")}</p>
          <Button
            type="button"
            variant="secondary"
            className="mt-2"
            onClick={() => navigation.toRecipe(String(draft.recipeId))}
          >
            {t("recipe.import.review.committed.open")}
          </Button>
        </div>
      ) : null}

      {groupMismatch ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-warning-soft px-4 py-3 text-sm">
          <Users aria-hidden className="size-5 text-warning" />
          <span className="text-warning-soft-fg">
            {t("recipe.import.review.groupMismatch.text", {
              groupName: householdOfDraft?.name ?? t("recipe.import.review.groupMismatch.fallbackName"),
            })}
          </span>
          <Button type="button" variant="secondary" onClick={() => switchHousehold(draftHouseholdId)}>
            {t("recipe.import.review.groupMismatch.switch")}
          </Button>
        </div>
      ) : null}

      {households.length > 1 && !groupMismatch ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-surface p-3 pl-5">
          <Label htmlFor="review-group" className="text-sm font-semibold text-fg-muted">
            {t("recipe.import.common.targetGroup")}
          </Label>
          <Select
            id="review-group"
            containerClassName="min-w-40 flex-1 sm:max-w-xs"
            value={draftHouseholdId}
            options={households.map((household) => ({ value: household.id, label: household.name }))}
            onChange={(event) => {
              const next = readChangeValue(event);
              // The draft itself cannot be moved between households by the API, so we
              // only switch the app's active household and say so.
              switchHousehold(next);
              if (next !== draftHouseholdId) {
                toast({
                  title: t("recipe.import.review.groupStays.title"),
                  description: t("recipe.import.review.groupStays.description"),
                  variant: "info",
                });
              }
            }}
          />
        </div>
      ) : null}

      {overall < CONFIDENCE_WARN ? (
        <div className="flex gap-3 rounded-card bg-warning-soft px-4 py-3">
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
          <div className="text-sm text-warning-soft-fg">
            <p className="font-bold">{t("recipe.import.review.lowConfidence.title")}</p>
            <p>
              {t("recipe.import.review.lowConfidence.hint")}
              {rowChecks.ingredients + rowChecks.steps > 0
                ? ` ${t("recipe.import.review.lowConfidence.countHint", {
                    ingredients: rowChecks.ingredients,
                    steps: rowChecks.steps,
                  })}`
                : ""}
            </p>
          </div>
        </div>
      ) : null}

      <Tabs
        className="lg:hidden"
        aria-label={t("recipe.import.review.tabs.ariaLabel")}
        value={mobileTab}
        onChange={setMobileTab}
        items={[
          {
            value: "source",
            label: t("recipe.import.review.tabs.source"),
            icon: <FileText aria-hidden className="size-4" />,
          },
          {
            value: "form",
            label: t("recipe.import.review.tabs.form"),
            icon: <PenLine aria-hidden className="size-4" />,
            badge: rowChecks.ingredients + rowChecks.steps > 0 ? rowChecks.ingredients + rowChecks.steps : undefined,
          },
        ]}
      />

      {/* `min-w-0` on both panes: a grid item's automatic minimum is its content's
          min-content width, so one wide child (a form row, a long raw-text line) would
          otherwise stretch the track past the viewport instead of wrapping. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div
          className={clsx(
            "min-w-0 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-7rem)] lg:flex-col",
            mobileTab === "source" ? "block" : "hidden lg:block",
          )}
        >
          <SourceViewer draft={draft} onLineToIngredient={addLineAsIngredient} onLineToStep={addLineAsStep} />
        </div>
        <div className={clsx("min-w-0", mobileTab === "form" ? "block" : "hidden lg:block")}>
          <ParsedRecipeEditor value={parsed} onChange={setParsed} tagSuggestions={tagSuggestions} />
        </div>
      </div>

      {commitError !== undefined ? (
        <ImportErrorPanel
          error={commitError}
          onRetry={() => void handleSave()}
          retryLabel={t("recipe.import.review.retrySave")}
        />
      ) : null}

      {validation.warnings.length > 0 ? (
        <p className="px-1 text-sm text-fg-muted">{validation.warnings.join(" ")}</p>
      ) : null}

      {/* `sticky bottom-tabbar`, never `bottom-0`, which would put it under the dock where there is one. In flow, so the
          content needs no clearance of its own; the spacer keeps it at the bottom under a short draft. */}
      <div className="flex-1" />
      <div className="bar-fade sticky bottom-tabbar z-20">
        <div className="flex flex-wrap items-center gap-2 rounded-block bg-bg-elevated p-1.5 shadow-pop dark:bg-surface-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setConfirmOpen(true)}
            disabled={remove.isPending || commit.isPending}
            leftIcon={<Trash2 aria-hidden className="size-5" />}
          >
            {t("recipe.import.review.discard")}
          </Button>
          <span className="hidden min-w-0 flex-1 truncate text-sm text-fg-muted sm:block">
            {offline.enabled ? (validation.ok ? autosave.label : (validation.problems[0] ?? "")) : offline.reason}
          </span>
          <Button
            type="button"
            className="ml-auto flex-1 sm:flex-none"
            onClick={() => void handleSave()}
            // Offline the commit would fail after the whole review was typed, and
            // the autosave PATCH cannot land either — the offline support here is
            // read-only on purpose (see lib/persist.ts).
            disabled={commit.isPending || !validation.ok || !offline.enabled}
            title={offline.reason}
          >
            {commit.isPending ? (
              <LoaderCircle aria-hidden className="size-5 animate-spin" />
            ) : (
              <Save aria-hidden className="size-5" />
            )}
            {commit.isPending ? t("recipe.import.review.saving") : t("recipe.import.review.save")}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={t("recipe.import.review.discardDialog.title")}
        description={t("recipe.import.review.discardDialog.description")}
        message={t("recipe.import.review.discardDialog.message")}
        confirmLabel={t("recipe.import.review.discardDialog.confirm")}
        cancelLabel={t("recipe.import.review.discardDialog.cancel")}
        destructive
        variant="danger"
        onConfirm={handleDiscard}
        onCancel={() => setConfirmOpen(false)}
        onClose={() => setConfirmOpen(false)}
        onOpenChange={(open) => {
          if (!open) setConfirmOpen(false);
        }}
      />
    </PageShell>
  );
}

/** The two-pane source/parsed layout wants the shell's full width, so nothing narrows it. */
function PageShell({ title, children }: { title?: string; children: ReactNode }) {
  const t = useT();
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader
        title={title ?? t("recipe.import.review.title.fallback")}
        back={{ to: "/recipe/import", label: t("recipe.import.review.back") }}
      />
      {children}
    </div>
  );
}

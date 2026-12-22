/**
 * /import — the three import entry points plus the list of open drafts.
 *
 *   a) URL      -> POST /imports/url
 *   b) FOTO     -> POST /imports/image  (camera first, client-side downscale)
 *   c) DOKUMENT -> POST /imports/pdf | /imports/image (drag & drop on desktop)
 *   +) TEXT     -> POST /imports/text   (escape hatch when nothing else works)
 *
 * Every path ends in a draft and navigates to /import/<draftId> for review.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import clsx from "clsx";
import {
  Camera,
  ClipboardPaste,
  FileUp,
  Globe,
  Info,
  Link as LinkIcon,
  PenLine,
  Trash2,
  Upload,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import { isHttpUrl, MAX_UPLOAD_BYTES } from "@toon/shared";
import { ScreenHeader } from "@/components/layout/ScreenHeader";
import { IconButton, SectionHeader } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useSearchParams } from "@/lib/navigation";
import {
  Button,
  Card,
  Input,
  Label,
  Select,
  Textarea,
  readChangeValue,
  useActiveHouseholdState,
  useImportAvailability,
  useShellToast,
} from "./lib/shell";
import { useImportNavigation } from "./lib/navigation";
import { importFromText, importFromUrl, importImage, importPdf } from "./lib/importApi";
import {
  checkFileSize,
  formatBytes,
  isImageFile,
  isPdfFile,
  prepareImageForUpload,
  stitchImagesForUpload,
} from "./lib/image";
import { useDeleteDraft, useDraftList, useOcrImportAvailable, usePdfImportAvailable } from "./lib/queries";
import ImageCaptureButton from "./components/ImageCaptureButton";
import OcrProgressPanel, { type ImportPhase } from "./components/OcrProgressPanel";
import UploadProgress from "./components/UploadProgress";
import PendingDraftsList from "./components/PendingDraftsList";
import ImportErrorPanel from "./components/ImportErrorPanel";

type ImportSource = "url" | "photo" | "document" | "text";

interface JobState {
  source: ImportSource;
  phase: ImportPhase;
  fraction: number;
  subject?: string;
  mode: "ocr" | "text" | "url";
  kind: "image" | "pdf";
}

interface PickedPhoto {
  id: string;
  file: File;
  url: string;
}

/** The head of one source's card: what it is, and what happens. */
function SourceHead({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle: string }) {
  return (
    <div className="mb-4 flex items-center gap-3.5">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-tone-soft text-tone-soft-fg [&_svg]:size-6">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-display-md font-bold">{title}</h2>
        <p className="text-sm text-fg-muted">{subtitle}</p>
      </div>
    </div>
  );
}

const NOTICE = "rounded-card bg-warning-soft px-4 py-3 text-sm text-warning-soft-fg";

export default function ImportPage() {
  const t = useT();
  const { householdId, householdName, households, switchHousehold } = useActiveHouseholdState();
  const navigation = useImportNavigation();
  const toast = useShellToast();

  const [targetHouseholdId, setTargetHouseholdId] = useState<string | undefined>(householdId);
  useEffect(() => {
    setTargetHouseholdId((current) => current ?? householdId);
  }, [householdId]);
  const effectiveHouseholdId = targetHouseholdId ?? householdId;

  const [job, setJob] = useState<JobState | undefined>(undefined);
  const [error, setError] = useState<{ source: ImportSource; error: unknown } | undefined>(undefined);
  const inFlight = job !== undefined && job.phase !== "done" && job.phase !== "error";
  /**
   * Every import entry point posts to the server and OCR runs there, so NOTHING
   * here works offline. Folding that into the one flag that already disables the
   * buttons keeps the guard in a single place — the offline PWA support is
   * deliberately read-only (see lib/persist.ts).
   */
  const offline = useImportAvailability();
  const busy = inFlight || !offline.enabled;

  /* ------------------------------ url import ------------------------------ */
  const [urlValue, setUrlValue] = useState("");
  const urlTouched = urlValue.trim().length > 0;
  // The shared helper, not a local copy — it is the same rule the server applies.
  const urlValid = isHttpUrl(urlValue.trim());

  /* ----------------------------- photo import ----------------------------- */
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [photoNotice, setPhotoNotice] = useState<string | undefined>(undefined);
  const photoSectionRef = useRef<HTMLElement | null>(null);
  const [photoHighlight, setPhotoHighlight] = useState(false);

  // Revoke every preview URL on unmount (individual removals revoke in removePhoto).
  const photosRef = useRef<PickedPhoto[]>([]);
  photosRef.current = photos;
  useEffect(
    () => () => {
      for (const photo of photosRef.current) URL.revokeObjectURL(photo.url);
    },
    [],
  );

  /* --------------------------- document import ---------------------------- */
  const [documentFile, setDocumentFile] = useState<File | undefined>(undefined);
  const [documentNotice, setDocumentNotice] = useState<string | undefined>(undefined);
  const [dragActive, setDragActive] = useState(false);

  /* ----------------------------- text import ------------------------------ */
  const [textOpen, setTextOpen] = useState(false);
  const [textValue, setTextValue] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const textSectionRef = useRef<HTMLElement | null>(null);

  /* ----------------------------- pending drafts --------------------------- */
  const draftsQuery = useDraftList(effectiveHouseholdId, "pending", 20);
  /**
   * False on a lean deployment (no tesseract/poppler, IMPORT_OCR_ENABLED unset) and
   * while the capability is still unknown, so the photo and document sections are
   * simply not offered rather than failing with a 501 after an upload.
   */
  const ocrAvailable = useOcrImportAvailable();
  /**
   * PDFs are a SEPARATE capability: the small build runs photo OCR and withholds
   * PDF import, because one core cannot OCR ten scanned pages inside the server's
   * deadline. So the document section stays available for image FILES whenever
   * photo OCR is on, and only its PDF half disappears.
   */
  const pdfAvailable = usePdfImportAvailable();
  const documentAvailable = ocrAvailable || pdfAvailable;
  const deleteDraft = useDeleteDraft();
  const [deletingDraftId, setDeletingDraftId] = useState<string | undefined>(undefined);

  const finish = useCallback(
    (draftId: string) => {
      setJob(undefined);
      navigation.toDraft(draftId);
    },
    [navigation],
  );

  const fail = useCallback((source: ImportSource, cause: unknown) => {
    setJob(undefined);
    setError({ source, error: cause });
  }, []);

  const requireHousehold = useCallback((): string | undefined => {
    if (typeof effectiveHouseholdId === "string" && effectiveHouseholdId.length > 0) return effectiveHouseholdId;
    toast({
      title: t("recipe.import.page.toast.noGroup.title"),
      description: t("recipe.import.page.toast.noGroup.description"),
      variant: "error",
    });
    return undefined;
  }, [effectiveHouseholdId, t, toast]);

  /* -------------------------------- actions ------------------------------- */

  const runUrlImport = useCallback(async () => {
    const household = requireHousehold();
    if (household === undefined || !urlValid) return;
    setError(undefined);
    setJob({ source: "url", phase: "processing", fraction: 1, mode: "url", kind: "image", subject: urlValue.trim() });
    try {
      const draft = await importFromUrl(household, urlValue.trim());
      finish(draft.id);
    } catch (cause) {
      fail("url", cause);
    }
  }, [fail, finish, requireHousehold, urlValid, urlValue]);

  const runPhotoImport = useCallback(async () => {
    const household = requireHousehold();
    if (household === undefined || photos.length === 0) return;
    setError(undefined);
    const files = photos.map((photo) => photo.file);
    setJob({
      source: "photo",
      phase: "preparing",
      fraction: 0,
      mode: "ocr",
      kind: "image",
      subject:
        files.length === 1 ? files[0]!.name : t("recipe.import.page.photo.subjectCount", { count: files.length }),
    });
    try {
      const prepared = files.length === 1 ? await prepareImageForUpload(files[0]!) : await stitchImagesForUpload(files);
      const sizeProblem = checkFileSize(prepared.file);
      if (sizeProblem !== null) {
        setJob(undefined);
        setPhotoNotice(sizeProblem);
        return;
      }
      setJob((current) =>
        current === undefined ? current : { ...current, phase: "uploading", subject: prepared.file.name },
      );
      const draft = await importImage(household, prepared.file, {
        onProgress: (fraction) => setJob((current) => (current === undefined ? current : { ...current, fraction })),
        onUploadComplete: () =>
          setJob((current) => (current === undefined ? current : { ...current, phase: "processing" })),
      });
      finish(draft.id);
    } catch (cause) {
      fail("photo", cause);
    }
  }, [fail, finish, photos, requireHousehold, t]);

  const runDocumentImport = useCallback(async () => {
    const household = requireHousehold();
    if (household === undefined || documentFile === undefined) return;
    setError(undefined);
    const pdf = isPdfFile(documentFile);
    setJob({
      source: "document",
      phase: pdf ? "uploading" : "preparing",
      fraction: 0,
      mode: pdf ? "text" : "ocr",
      kind: pdf ? "pdf" : "image",
      subject: documentFile.name,
    });
    try {
      const file = pdf ? documentFile : (await prepareImageForUpload(documentFile)).file;
      const sizeProblem = checkFileSize(file);
      if (sizeProblem !== null) {
        setJob(undefined);
        setDocumentNotice(sizeProblem);
        return;
      }
      setJob((current) => (current === undefined ? current : { ...current, phase: "uploading" }));
      const handle = {
        onProgress: (fraction: number) =>
          setJob((current) => (current === undefined ? current : { ...current, fraction })),
        onUploadComplete: () =>
          setJob((current) => (current === undefined ? current : { ...current, phase: "processing" })),
      };
      const draft = pdf ? await importPdf(household, file, handle) : await importImage(household, file, handle);
      finish(draft.id);
    } catch (cause) {
      fail("document", cause);
    }
  }, [documentFile, fail, finish, requireHousehold]);

  const runTextImport = useCallback(async () => {
    const household = requireHousehold();
    if (household === undefined || textValue.trim().length === 0) return;
    setError(undefined);
    setJob({
      source: "text",
      phase: "processing",
      fraction: 1,
      mode: "url",
      kind: "image",
      subject: t("recipe.import.page.text.subject"),
    });
    try {
      const draft = await importFromText(
        household,
        textValue,
        textTitle.trim().length > 0 ? textTitle.trim() : undefined,
      );
      finish(draft.id);
    } catch (cause) {
      fail("text", cause);
    }
  }, [fail, finish, requireHousehold, t, textTitle, textValue]);

  /* ------------------------------ file helpers ---------------------------- */

  const addPhotos = useCallback(
    (files: File[]) => {
      setPhotoNotice(undefined);
      const accepted: PickedPhoto[] = [];
      for (const file of files) {
        if (!isImageFile(file)) {
          setPhotoNotice(t("recipe.import.page.photo.invalidFile", { filename: file.name }));
          continue;
        }
        const problem = checkFileSize(file);
        if (problem !== null) {
          setPhotoNotice(problem);
          continue;
        }
        accepted.push({
          id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          url: URL.createObjectURL(file),
        });
      }
      if (accepted.length > 0) setPhotos((current) => [...current, ...accepted].slice(0, 10));
    },
    [t],
  );

  const removePhoto = useCallback((id: string) => {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id);
      if (target !== undefined) URL.revokeObjectURL(target.url);
      return current.filter((photo) => photo.id !== id);
    });
  }, []);

  const pickDocument = useCallback(
    (files: File[]) => {
      setDocumentNotice(undefined);
      const file = files[0];
      if (file === undefined) return;
      // A PDF dropped on an image-only server is caught here rather than at the 501:
      // the server is the enforcement, this is only what saves the upload.
      if (isPdfFile(file) && !pdfAvailable) {
        setDocumentNotice(t("recipe.import.page.document.pdfUnavailable"));
        return;
      }
      if (!isPdfFile(file) && !isImageFile(file)) {
        setDocumentNotice(
          t(pdfAvailable ? "recipe.import.page.document.invalid" : "recipe.import.page.document.invalidImageOnly"),
        );
        return;
      }
      const problem = checkFileSize(file);
      if (problem !== null) {
        setDocumentNotice(problem);
        return;
      }
      setDocumentFile(file);
    },
    [pdfAvailable, t],
  );

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    pickDocument(Array.from(event.dataTransfer.files ?? []));
  };

  const pasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim().length > 0) setUrlValue(text.trim());
      else setPhotoNotice(undefined);
    } catch {
      toast({
        title: t("recipe.import.page.clipboard.unreadable.title"),
        description: t("recipe.import.page.clipboard.unreadable.description"),
        variant: "info",
      });
    }
  }, [t, toast]);

  const clipboardSupported = typeof navigator !== "undefined" && typeof navigator.clipboard?.readText === "function";

  const jumpToPhoto = useCallback(() => {
    setPhotoHighlight(true);
    photoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => setPhotoHighlight(false), 2400);
  }, []);

  /* The create sheet names its source: `?from=link` starts in the address field, `?from=photo` at the photo card, which
     only appears once the server has said it can read photos. Once per visit. */
  const { from } = useSearchParams();
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current) return;
    if (from === "link") {
      arrived.current = true;
      document.getElementById("import-url")?.focus();
    } else if (from === "photo" && ocrAvailable) {
      arrived.current = true;
      jumpToPhoto();
    }
  }, [from, jumpToPhoto, ocrAvailable]);

  const jumpToText = useCallback(() => {
    setTextOpen(true);
    setTimeout(() => textSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }, []);

  const householdOptions = useMemo(
    () => households.map((household) => ({ value: household.id, label: household.name })),
    [households],
  );

  const totalPhotoBytes = photos.reduce((sum, photo) => sum + photo.file.size, 0);

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        title={t("recipe.import.page.title")}
        description={ocrAvailable ? t("recipe.import.page.subtitle.ocr") : t("recipe.import.page.subtitle.noOcr")}
        back={{ to: "/recipe", label: t("recipe.recipes.action.backToList") }}
      />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        {offline.enabled ? null : (
          <p role="status" className={clsx("flex items-start gap-2.5", NOTICE)}>
            <WifiOff aria-hidden className="mt-0.5 size-4.5 shrink-0" />
            <span>{ocrAvailable ? t("recipe.import.page.offline.ocr") : t("recipe.import.page.offline.url")}</span>
          </p>
        )}

        {households.length > 1 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-surface p-3 pl-5">
            <Users aria-hidden className="size-5 text-fg-muted" />
            <Label htmlFor="import-group" className="text-sm font-semibold text-fg-muted">
              {t("recipe.import.common.targetGroup")}
            </Label>
            <Select
              id="import-group"
              containerClassName="min-w-40 flex-1"
              value={effectiveHouseholdId ?? ""}
              options={householdOptions}
              onChange={(event) => {
                const next = readChangeValue(event);
                setTargetHouseholdId(next);
                switchHousehold(next);
              }}
            />
          </div>
        ) : householdName !== undefined ? (
          <p className="px-1 text-sm text-fg-muted">
            {t("recipe.import.page.savingToGroup", { groupName: householdName })}
          </p>
        ) : null}

        {/* ----------------------------- a) URL ------------------------------ */}
        <Card>
          <SourceHead
            icon={<Globe aria-hidden />}
            title={t("recipe.import.page.url.heading")}
            subtitle={t("recipe.import.page.url.subtitle")}
          />

          <div className="flex flex-col items-start gap-3">
            <div className="flex w-full gap-2">
              <Input
                id="import-url"
                containerClassName="flex-1"
                type="url"
                inputMode="url"
                value={urlValue}
                placeholder={t("recipe.import.page.url.placeholder")}
                aria-label={t("recipe.import.page.url.ariaLabel")}
                aria-invalid={urlTouched && !urlValid}
                autoComplete="off"
                onChange={(event) => setUrlValue(readChangeValue(event))}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && urlValid && !busy) {
                    event.preventDefault();
                    void runUrlImport();
                  }
                }}
              />
              {clipboardSupported ? (
                <IconButton
                  label={t("recipe.import.page.url.pasteLabel")}
                  icon={<ClipboardPaste />}
                  variant="surface"
                  onClick={() => void pasteFromClipboard()}
                  disabled={busy}
                  className="size-12! shrink-0"
                />
              ) : null}
            </div>

            {urlTouched && !urlValid ? (
              <p className="text-sm text-warning">{t("recipe.import.page.url.invalid")}</p>
            ) : null}

            {/* The sentence is ONE flex item: loose text runs would each become one and wrap on their own. */}
            <p className="flex items-start gap-2 text-sm text-fg-muted">
              <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>{t("recipe.import.page.url.hint", { first: "chefkoch.de", second: "biancazapatka.com" })}</span>
            </p>

            <Button
              type="button"
              onClick={() => void runUrlImport()}
              disabled={!urlValid || busy}
              className="w-full sm:w-auto"
              leftIcon={<LinkIcon aria-hidden className="size-5" />}
            >
              {t("recipe.import.page.url.submit")}
            </Button>

            {job?.source === "url" ? <OcrProgressPanel phase={job.phase} mode="url" subject={job.subject} /> : null}

            {error?.source === "url" ? (
              <ImportErrorPanel
                error={error.error}
                onRetry={() => void runUrlImport()}
                actions={
                  <>
                    {ocrAvailable ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={jumpToPhoto}
                        leftIcon={<Camera aria-hidden className="size-4.5" />}
                      >
                        {t("recipe.import.page.url.retryPhoto")}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={jumpToText}
                      leftIcon={<PenLine aria-hidden className="size-4.5" />}
                    >
                      {t("recipe.import.page.url.retryText")}
                    </Button>
                  </>
                }
              />
            ) : null}
          </div>
        </Card>

        {/* ----------------------------- b) FOTO -----------------------------
          Only when the server can actually do OCR (see useOcrImportAvailable). A plain section, not `Card`: it is
          scrolled to, and `Card` takes no ref. */}
        {ocrAvailable ? (
          <section
            ref={photoSectionRef}
            className={clsx(
              "on-surface rounded-card bg-surface p-5 transition-shadow duration-300",
              photoHighlight && "ring-3 ring-ring",
            )}
          >
            <SourceHead
              icon={<Camera aria-hidden />}
              title={t("recipe.import.page.photo.heading")}
              subtitle={t("recipe.import.page.photo.subtitle")}
            />

            <ImageCaptureButton onFiles={addPhotos} disabled={busy} />

            <p className="mt-3 text-sm text-fg-muted">{t("recipe.import.page.photo.tip")}</p>

            {photos.length > 0 ? (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-fg-muted">
                  <span>
                    {t("recipe.import.page.photo.count", { count: photos.length, bytes: formatBytes(totalPhotoBytes) })}
                  </span>
                  {photos.length > 1 ? <span>{t("recipe.import.page.photo.merge")}</span> : null}
                </div>
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {photos.map((photo, index) => (
                    <li key={photo.id} className="relative overflow-hidden rounded-xl bg-well">
                      <img
                        src={photo.url}
                        alt={t("recipe.import.page.photo.altSelected", { index: index + 1 })}
                        className="aspect-square w-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-micro font-bold text-white">
                        {index + 1}
                      </span>
                      <IconButton
                        label={t("recipe.import.page.photo.remove", { index: index + 1 })}
                        icon={<X />}
                        variant="scrim"
                        onClick={() => removePhoto(photo.id)}
                        className="absolute top-1 right-1"
                      />
                    </li>
                  ))}
                </ul>
                <Button type="button" onClick={() => void runPhotoImport()} disabled={busy} className="w-full">
                  <Upload aria-hidden className="size-5" />
                  {t("recipe.import.page.photo.submit", { count: photos.length })}
                </Button>
              </div>
            ) : null}

            {photoNotice !== undefined ? (
              <p className="mt-3 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-soft-fg">{photoNotice}</p>
            ) : null}

            {job?.source === "photo" ? (
              <div className="mt-3 space-y-3">
                {job.phase === "uploading" ? (
                  <UploadProgress fraction={job.fraction} fileName={job.subject} kind="image" />
                ) : null}
                <OcrProgressPanel phase={job.phase} mode="ocr" subject={job.subject} />
              </div>
            ) : null}

            {error?.source === "photo" ? (
              <ImportErrorPanel className="mt-3" error={error.error} onRetry={() => void runPhotoImport()} />
            ) : null}
          </section>
        ) : null}

        {/* --------------------------- c) DOKUMENT --------------------------- */}
        {documentAvailable ? (
          <Card>
            <SourceHead
              icon={<FileUp aria-hidden />}
              title={t(
                pdfAvailable ? "recipe.import.page.document.heading" : "recipe.import.page.document.headingImageOnly",
              )}
              subtitle={t(
                pdfAvailable ? "recipe.import.page.document.subtitle" : "recipe.import.page.document.subtitleImageOnly",
              )}
            />

            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={onDrop}
              className={clsx(
                "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition",
                dragActive ? "border-brand-text bg-tone-soft" : "border-line-strong",
              )}
            >
              <p className="hidden text-sm text-fg-muted sm:block">{t("recipe.import.page.document.dragHint")}</p>
              <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-well px-5 text-control font-semibold text-fg hover:bg-line">
                <FileUp aria-hidden className="size-5" />
                {t("recipe.import.page.document.pick")}
                <input
                  type="file"
                  accept={pdfAvailable ? "application/pdf,image/*" : "image/*"}
                  className="hidden"
                  disabled={busy}
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    pickDocument(files);
                  }}
                />
              </label>
              <p className="text-sm text-fg-muted">
                {t(
                  pdfAvailable ? "recipe.import.page.document.formats" : "recipe.import.page.document.formatsImageOnly",
                  {
                    size: formatBytes(MAX_UPLOAD_BYTES),
                  },
                )}
              </p>
            </div>

            {documentFile !== undefined ? (
              <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-well py-1.5 pr-1.5 pl-4">
                <FileUp aria-hidden className="size-5 shrink-0 text-fg-muted" />
                <span className="min-w-0 flex-1 truncate text-sm text-fg">
                  {documentFile.name}
                  <span className="text-fg-muted"> · {formatBytes(documentFile.size)}</span>
                </span>
                <IconButton
                  label={t("recipe.import.page.document.remove")}
                  icon={<Trash2 />}
                  onClick={() => setDocumentFile(undefined)}
                />
              </div>
            ) : null}

            {documentNotice !== undefined ? (
              <p className="mt-3 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-soft-fg">{documentNotice}</p>
            ) : null}

            {documentFile !== undefined ? (
              <Button type="button" className="mt-3 w-full" onClick={() => void runDocumentImport()} disabled={busy}>
                <Upload aria-hidden className="size-5" />
                {t("recipe.import.page.document.submit")}
              </Button>
            ) : null}

            {job?.source === "document" ? (
              <div className="mt-3 space-y-3">
                {job.phase === "uploading" ? (
                  <UploadProgress fraction={job.fraction} fileName={job.subject} kind={job.kind} />
                ) : null}
                <OcrProgressPanel phase={job.phase} mode={job.mode} subject={job.subject} />
              </div>
            ) : null}

            {error?.source === "document" ? (
              <ImportErrorPanel
                className="mt-3"
                error={error.error}
                onRetry={() => void runDocumentImport()}
                actions={
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={jumpToPhoto}
                    leftIcon={<Camera aria-hidden className="size-4.5" />}
                  >
                    {t("recipe.import.page.document.retryPhoto")}
                  </Button>
                }
              />
            ) : null}
          </Card>
        ) : null}

        {/* +) TEXT: a plain section like the photo card, for its ref. */}
        <section ref={textSectionRef} className="on-surface rounded-card bg-surface p-5">
          <button
            type="button"
            onClick={() => setTextOpen((open) => !open)}
            aria-expanded={textOpen}
            className="flex w-full items-center gap-3.5 text-left"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-tone-soft text-tone-soft-fg">
              <PenLine aria-hidden className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-display-md font-bold">
                {t("recipe.import.page.text.heading")}
              </span>
              <span className="block text-sm text-fg-muted">{t("recipe.import.page.text.subtitle")}</span>
            </span>
            <span className="shrink-0 text-sm font-semibold text-brand-text">
              {textOpen ? t("recipe.import.page.text.toggleClose") : t("recipe.import.page.text.toggleOpen")}
            </span>
          </button>

          {textOpen ? (
            <div className="mt-4 space-y-3">
              <Input
                value={textTitle}
                placeholder={t("recipe.import.page.text.titlePlaceholder")}
                aria-label={t("recipe.import.page.text.titleLabel")}
                onChange={(event) => setTextTitle(readChangeValue(event))}
              />
              <Textarea
                rows={8}
                value={textValue}
                aria-label={t("recipe.import.page.text.bodyLabel")}
                placeholder={t("recipe.import.page.text.bodyPlaceholder")}
                onChange={(event) => setTextValue(readChangeValue(event))}
              />
              <Button
                type="button"
                className="w-full"
                onClick={() => void runTextImport()}
                disabled={busy || textValue.trim().length === 0}
              >
                {t("recipe.import.page.text.submit")}
              </Button>
              {job?.source === "text" ? <OcrProgressPanel phase={job.phase} mode="url" subject={job.subject} /> : null}
              {error?.source === "text" ? (
                <ImportErrorPanel error={error.error} onRetry={() => void runTextImport()} />
              ) : null}
            </div>
          ) : null}
        </section>

        {/* --------------------------- pending drafts ------------------------ */}
        {(draftsQuery.data?.items.length ?? 0) > 0 || draftsQuery.isLoading || draftsQuery.error != null ? (
          <section className="mt-2 flex flex-col gap-2">
            <SectionHeader
              title={t("recipe.import.page.drafts.heading")}
              count={(draftsQuery.data?.total ?? 0) > 0 ? draftsQuery.data?.total : undefined}
            />
            <p className="px-1 text-sm text-fg-muted">{t("recipe.import.page.drafts.hint")}</p>
            <PendingDraftsList
              drafts={draftsQuery.data?.items ?? []}
              isLoading={draftsQuery.isLoading}
              error={draftsQuery.error ?? undefined}
              deletingDraftId={deletingDraftId}
              onOpen={(draftId) => navigation.toDraft(draftId)}
              onDelete={(draftId) => {
                const household = effectiveHouseholdId;
                if (household === undefined) return;
                setDeletingDraftId(draftId);
                deleteDraft.mutate(
                  { householdId: household, draftId },
                  {
                    onSettled: () => setDeletingDraftId(undefined),
                    onError: () =>
                      toast({
                        title: t("recipe.import.page.drafts.deleteError.title"),
                        description: t("recipe.import.page.drafts.deleteError.description"),
                        variant: "error",
                      }),
                  },
                );
              }}
            />
          </section>
        ) : null}
      </div>
    </div>
  );
}

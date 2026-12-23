/**
 * The photos of a contract's or a device's papers: small squares, each opens in a dialog (where it can be deleted), then the
 * camera and the gallery. Two inputs, because `capture` opens the camera directly and Android's picker offers no camera
 * without it.
 */
import { CONTRACT_LIMITS, MAX_UPLOAD_BYTES, type ContractPhoto } from "@toon/shared";
import { Camera, ImagePlus } from "lucide-react";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { Button, ConfirmDialog, Dialog, Spinner, useToast } from "@/components/ui";
import { mediaUrl } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useCanMutate } from "@/lib/session";
import type { PhotoOwner } from "@/modules/contracts/lib/api";
import { useAddPhotos, useDeletePhoto } from "@/modules/contracts/lib/queries";

const TILE =
  "flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-55";

export function PhotoStrip({
  title,
  photos,
  householdId,
  owner,
}: {
  title: string;
  photos: readonly ContractPhoto[];
  householdId: string;
  owner: PhotoOwner;
}) {
  const t = useT();
  const toast = useToast();
  const headingId = useId();
  const { canMutate } = useCanMutate();
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const add = useAddPhotos(householdId, owner);
  const remove = useDeletePhoto(householdId, owner);
  const openIndex = photos.findIndex((photo) => photo.id === openId);
  const open = photos[openIndex];

  function onPicked(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    // Reset, so that picking the same file twice still fires a change event.
    event.target.value = "";
    const tooLarge = files.find((file) => file.size > MAX_UPLOAD_BYTES);
    if (tooLarge) {
      toast.error(t("contracts.photos.tooLarge", { name: tooLarge.name, size: formatBytes(tooLarge.size) }));
      return;
    }
    if (files.length > 0) add.mutate(files, { onError: (error) => toast.fromError(error) });
  }

  function deleteOpen() {
    if (!open) return;
    remove.mutate(open.id, { onError: (error) => toast.fromError(error) });
    setOpenId(null);
  }

  return (
    <section aria-labelledby={headingId} className="on-surface flex flex-col gap-3 rounded-block bg-surface p-5">
      <h2 id={headingId} className="font-bold">
        {title}
      </h2>
      <div className="flex flex-wrap gap-2.5">
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            className={TILE}
            aria-label={t("contracts.photos.open", { number: index + 1 })}
            onClick={() => setOpenId(photo.id)}
          >
            <img src={mediaUrl(photo.thumbnailUrl ?? photo.url)} alt="" className="size-full object-cover" />
          </button>
        ))}
        {photos.length < CONTRACT_LIMITS.photosMax ? (
          add.isPending ? (
            <span className={`${TILE} border border-dashed border-line-strong`}>
              <Spinner />
            </span>
          ) : (
            <>
              <button
                type="button"
                className={`${TILE} border border-dashed border-line-strong text-fg-muted`}
                aria-label={t("contracts.photos.camera")}
                title={t("contracts.photos.camera")}
                disabled={!canMutate}
                onClick={() => cameraRef.current?.click()}
              >
                <Camera aria-hidden="true" className="size-6" />
              </button>
              <button
                type="button"
                className={`${TILE} border border-dashed border-line-strong text-fg-muted`}
                aria-label={t("contracts.photos.gallery")}
                title={t("contracts.photos.gallery")}
                disabled={!canMutate}
                onClick={() => galleryRef.current?.click()}
              >
                <ImagePlus aria-hidden="true" className="size-6" />
              </button>
            </>
          )
        ) : null}
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onPicked} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={onPicked} />

      <Dialog
        open={open !== undefined && !confirming}
        onClose={() => setOpenId(null)}
        title={t("contracts.photos.photo", { number: openIndex + 1 })}
        size="lg"
        footer={
          <Button variant="secondary" fullWidth disabled={!canMutate} onClick={() => setConfirming(true)}>
            {t("contracts.common.delete")}
          </Button>
        }
      >
        {open ? (
          <a href={mediaUrl(open.url)} target="_blank" rel="noreferrer">
            <img
              src={mediaUrl(open.url)}
              alt={t("contracts.photos.photo", { number: openIndex + 1 })}
              className="mx-auto max-h-[60dvh] rounded-xl object-contain"
            />
          </a>
        ) : null}
      </Dialog>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={deleteOpen}
        title={t("contracts.photos.deleteConfirm")}
        confirmLabel={t("contracts.common.delete")}
        destructive
      />
    </section>
  );
}

/**
 * Image preprocessing with `Bun.Image` (ADR 0019). Tesseract's accuracy on phone photos of
 * cookbook pages depends far more on this step than on any engine parameter:
 *
 *   autoOrient    honour the EXIF orientation (phones store portrait as EXIF)
 *   saturation 0  colour is noise for OCR
 *   resize(2000)  Tesseract wants ~300 dpi; upscaling tiny images helps, and
 *                 downscaling huge ones saves seconds per page
 *   png()         lossless hand-off, no JPEG ringing around glyphs
 *
 * There is no contrast stretch: `Bun.Image` has none, and Tesseract binarises with a threshold of its own (Otsu), so
 * dim and low-contrast pages read the same with and without one.
 */
import { Effect, Predicate } from "effect";
import { MAX_INPUT_PIXELS } from "../../../../core/services/media/thumbnails.ts";
import { UnsupportedMediaType } from "../../../../lib/errors.ts";

/** Target width in pixels — the sweet spot for a full A5/A4 cookbook page. */
export const TARGET_WIDTH = 2000;
/** Below this width the source is upscaled instead of left alone. */
export const MIN_WIDTH = 1000;

export interface PreprocessResult {
  /** PNG bytes ready for the OCR engine. */
  bytes: Uint8Array;
  width: number;
  height: number;
  /** Input format as detected from the bytes ("jpeg", "png", …). */
  inputFormat: string;
}

/**
 * Normalises an arbitrary photo for OCR (docs/EFFECT.md E7; plan `docs/plans/e3-recipe-services.md` P11: a service-free
 * effect, R = never).
 *
 * Fails with `UnsupportedMediaType` (415) and an actionable message when the input cannot be decoded. HEIC/HEIF is the
 * realistic case: `Bun.Image` has no decoder for it on Linux (nor for AVIF and TIFF), so the user is told to
 * convert/re-shoot instead of getting a generic 500.
 */
export const preprocessImage = Effect.fnUntraced(function* (
  input: Uint8Array,
): Effect.fn.Return<PreprocessResult, UnsupportedMediaType> {
  return yield* Effect.tryPromise({
    try: async () => {
      const image = new Bun.Image(input, { maxPixels: MAX_INPUT_PIXELS, autoOrient: true });
      const metadata = await image.metadata();
      // The target is decided from the longest edge, so a portrait and a landscape photo of one page end up alike.
      const longestEdge = Math.max(metadata.width, metadata.height);
      if (longestEdge > TARGET_WIDTH) image.resize(TARGET_WIDTH, undefined, { withoutEnlargement: true });
      else if (longestEdge < MIN_WIDTH) image.resize(MIN_WIDTH, undefined, { filter: "lanczos3" });
      const bytes = await image.modulate({ saturation: 0 }).png({ compressionLevel: 6 }).bytes();
      return { bytes, width: image.width, height: image.height, inputFormat: metadata.format };
    },
    catch: (error) => decodeError(error, input),
  });
});

/** True for ISO-BMFF containers with a HEIC/HEIF brand. */
function looksLikeHeic(input: Uint8Array): boolean {
  if (input.length < 12) return false;
  let ftyp = "";
  for (let index = 4; index < 8; index += 1) ftyp += String.fromCharCode(input[index]!);
  if (ftyp !== "ftyp") return false;
  let brand = "";
  for (let index = 8; index < 12; index += 1) brand += String.fromCharCode(input[index]!);
  return /^(heic|heix|hevc|hevx|mif1|msf1|heim|heis)$/i.test(brand);
}

function decodeError(error: unknown, input: Uint8Array): UnsupportedMediaType {
  const message = Predicate.isError(error) ? error.message : String(error);
  // Asked of the bytes, never of the message: Bun's text names HEIC for an unsupported AVIF or TIFF too.
  if (looksLikeHeic(input)) {
    return new UnsupportedMediaType({ text: "server.ocr.heicUnsupported" });
  }
  return new UnsupportedMediaType({
    text: { key: "server.ocr.imageUnreadable", values: { message: message.slice(0, 120) } },
  });
}

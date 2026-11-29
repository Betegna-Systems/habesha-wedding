import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const PHOTO_WIDTHS = [1200, 600] as const;
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp", "heif"]); // heif covers AVIF
const MAX_INPUT_PIXELS = 60_000_000; // ~60 MP; rejects decompression bombs

export type Crop = { x: number; y: number; width: number; height: number };
export class InvalidImageError extends Error {}

/**
 * Validates an uploaded image by decoding it (never trusting the file name or MIME type),
 * applies EXIF orientation, crops, and produces WebP variants. Output carries no metadata,
 * so GPS location and camera details from phones are removed.
 */
export async function processPhoto(input: Buffer, crop?: Crop | null) {
  if (input.byteLength === 0 || input.byteLength > MAX_UPLOAD_BYTES) throw new InvalidImageError("size");

  let meta;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    throw new InvalidImageError("decode");
  }
  if (!meta.format || !ACCEPTED_FORMATS.has(meta.format) || !meta.width || !meta.height) throw new InvalidImageError("format");

  // Dimensions after EXIF rotation, which is what the user saw when cropping.
  const rotated = (meta.orientation ?? 1) >= 5;
  const W = rotated ? meta.height : meta.width;
  const H = rotated ? meta.width : meta.height;

  let region: Crop | null = null;
  if (crop) {
    const r = {
      x: Math.max(0, Math.round(crop.x)),
      y: Math.max(0, Math.round(crop.y)),
      width: Math.round(crop.width),
      height: Math.round(crop.height),
    };
    r.width = Math.min(r.width, W - r.x);
    r.height = Math.min(r.height, H - r.y);
    if (r.width < 50 || r.height < 50) throw new InvalidImageError("crop");
    region = r;
  }

  const base = () => {
    let p = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).rotate();
    if (region) p = p.extract({ left: region.x, top: region.y, width: region.width, height: region.height });
    return p;
  };

  const variants = await Promise.all(
    PHOTO_WIDTHS.map(async (w) => {
      const { data, info } = await base()
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      return { width: w, data, actualWidth: info.width, actualHeight: info.height };
    }),
  );
  const largest = variants[0];
  return { variants, width: largest.actualWidth, height: largest.actualHeight };
}

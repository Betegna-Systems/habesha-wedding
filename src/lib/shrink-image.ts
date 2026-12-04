/**
 * Shrinks a large photo in the browser before upload: the longest side becomes at most
 * `maxSide` px, re-encoded as JPEG. Phone photos are often 4–10 MB; this sends ~1 MB instead,
 * which matters on mobile data and keeps uploads under hosting body limits (Vercel: 4.5 MB).
 * Re-encoding also drops EXIF (including GPS location). We only ever serve up to 1200 px, so
 * 2400 px loses nothing visible.
 *
 * Returns the original file when it's already small, or when the browser can't decode it
 * (e.g. HEIC outside Safari) — the server validates and processes it either way.
 */
export async function shrinkImage(file: File, { maxSide = 2400, quality = 0.85, skipBelowBytes = 1_500_000 } = {}): Promise<File> {
  if (file.size <= skipBelowBytes || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // transparent PNGs become white rather than black in JPEG
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}

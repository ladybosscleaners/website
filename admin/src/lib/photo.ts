// Browser replacement for the Python API's validate_and_normalize_photo():
// accepts JPG/PNG/WebP up to 5 MB and 20 megapixels, fixes orientation,
// shrinks to at most 1200x1200 and re-encodes as JPEG (quality 0.88).

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTO_PIXELS = 20_000_000;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export class PhotoError extends Error {}

export async function normalizePhoto(file: File): Promise<Blob> {
  if (!file.size || file.size > MAX_PHOTO_BYTES) {
    throw new PhotoError("Choose an image no larger than 5 MB.");
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new PhotoError("Choose a JPG, PNG, or WebP image up to 20 megapixels.");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError("Choose a readable JPG, PNG, or WebP image.");
  }
  try {
    if (bitmap.width * bitmap.height > MAX_PHOTO_PIXELS) {
      throw new PhotoError("Choose a JPG, PNG, or WebP image up to 20 megapixels.");
    }
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new PhotoError("This browser could not process the image.");
    ctx.fillStyle = "#ffffff"; // flatten transparency like PIL's convert("RGB")
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    if (!blob) throw new PhotoError("This browser could not process the image.");
    return blob;
  } finally {
    bitmap.close();
  }
}

export function randomHex(bytes = 16): string {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (b) => b.toString(16).padStart(2, "0")).join("");
}

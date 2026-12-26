import type { Photo } from "./types";

export const MAX_SIDE = 1024;

/** The size that fits within `max` on its longer side, never enlarging. */
export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Reads a chosen file, applies its camera rotation, shrinks it and returns a JPEG. Done in the
 * browser so the upload stays small (the API has a payload limit) and nothing of the original,
 * such as its location data, is ever sent.
 */
export const MAX_FILE_BYTES = 30_000_000;

const isHeic = (file: File) => /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

export async function preparePhoto(file: File): Promise<Photo> {
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("That isn’t a photo. Please choose an image (JPEG or PNG).");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("That file is too big (over 30 MB). Please choose a smaller photo.");
  }
  if (file.size === 0) throw new Error("That file is empty. Please choose another photo.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(
      isHeic(file)
        ? "This browser can’t open HEIC photos. Choose a JPEG or PNG instead, or use Take a selfie."
        : "That image couldn’t be read. Try a JPEG or PNG photo.",
    );
  }
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Your browser couldn’t process that image.");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const url = canvas.toDataURL("image/jpeg", 0.88);
  return { mime_type: "image/jpeg", data: url.split(",")[1], url };
}

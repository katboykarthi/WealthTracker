import { argbFromRgb, hexFromArgb, QuantizerCelebi, Score } from "@material/material-color-utilities";

export function seedFromPixels(rgba) {
  const colors = [];
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    colors.push(argbFromRgb(rgba[i], rgba[i + 1], rgba[i + 2]));
  }
  if (!colors.length) throw new Error("Choose an image with visible colors.");
  const counts = QuantizerCelebi.quantize(colors, 32);
  // For grey images, use an actual image color instead of the library's default blue.
  const [dominant] = [...counts].sort((a, b) => b[1] - a[1])[0];
  return hexFromArgb(Score.score(counts, { desired: 1, fallbackColorARGB: dominant })[0]);
}

export async function seedFromFile(file) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("Choose a PNG, JPEG or WebP image up to 10 MB.");
  }
  let bitmap;
  let pixels;
  try {
    bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 96 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  } catch {
    throw new Error("Couldn’t read this image. Try another file or enter a color.");
  } finally {
    bitmap?.close();
  }
  return seedFromPixels(pixels);
}

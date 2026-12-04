/**
 * Shared PNG export for every rasterized preview (carousel slides and
 * social cards). One place, one behavior, so every call site frames and
 * scales identically.
 *
 * Why the export stage exists: html-to-image copies each element's computed
 * style (font sizes already resolved to pixels at the on screen size) onto a
 * clone, so asking it for a bigger canvas only ever produced the on screen
 * layout in the corner of an empty picture, or a soft upscaled one. The fix
 * is to render the slide at its real export size, 1080 by 1080, in an
 * offscreen stage (see components/ExportStage.tsx) and capture that node
 * one to one. The file is then exactly 1080 by 1080 with crisp text.
 */

/** The square every slide and card exports at. */
export const EXPORT_SIZE = 1080;

/** Rasterize an element laid out at EXPORT_SIZE to a PNG data URL, one device pixel per CSS pixel. */
export async function elementToPngDataUrl(el: HTMLElement): Promise<string> {
  // html-to-image uses SVG foreignObject, the browser's own renderer, so it
  // handles object-fit, container queries, and layout naturally.
  const { toPng } = await import("html-to-image");
  await document.fonts?.ready;
  return toPng(el, {
    width: EXPORT_SIZE,
    height: EXPORT_SIZE,
    pixelRatio: 1,
    cacheBust: true,
    // The on screen preview has rounded corners and a thin frame line. In the
    // file those corners would be transparent, and TikTok, Instagram, and the
    // rest fill transparent pixels with white. The export squares them off and
    // drops the line, so the image reaches every edge of its box.
    style: { borderRadius: "0", border: "none", boxShadow: "none", outline: "none", opacity: "1", width: `${EXPORT_SIZE}px`, height: `${EXPORT_SIZE}px` },
  });
}

/** Rasterize an element to a PNG Blob at export resolution. */
export async function elementToPngBlob(el: HTMLElement): Promise<Blob> {
  const dataUrl = await elementToPngDataUrl(el);
  const res = await fetch(dataUrl);
  return res.blob();
}

/** Trigger a single blob download via a temporary anchor. */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Rasterize an element and download it as `filename`. */
export async function downloadElementPng(el: HTMLElement, filename: string): Promise<void> {
  const blob = await elementToPngBlob(el);
  triggerBlobDownload(blob, filename);
}

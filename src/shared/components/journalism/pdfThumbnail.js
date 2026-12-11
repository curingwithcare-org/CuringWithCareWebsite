// Draws the first page of a PDF in the browser and returns it as a small JPEG, for the card
// thumbnail. pdf.js is loaded only when a PDF is picked, so the manage page stays light.
// The worker is bundled from node_modules (no CDN). The wasm decoders are off because their
// files are not bundled, so a JPEG 2000 image inside a PDF comes out blank in the preview.
// Anything that fails returns null and the post simply shows a PDF icon instead.

import { MAX_THUMB_BYTES, THUMB_MIME } from "../../journalism";

const WIDTH = 640;
const MAX_HEIGHT = 1024; // a letter page fits; an absurdly tall page is cropped instead of allocating a huge canvas
const TIMEOUT_MS = 20_000; // past this the form goes on without a preview rather than sit on "Preparing"

let loading = null;
function pdfjs() {
  if (!loading) {
    loading = import("pdfjs-dist")
      .then((lib) => {
        lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        return lib;
      })
      .catch((err) => {
        loading = null; // a failed load (flaky network, stale chunk) can be retried on the next pick
        throw err;
      });
  }
  return loading;
}

const toBlob = (canvas, quality) => new Promise((resolve) => canvas.toBlob(resolve, THUMB_MIME, quality));

/** A JPEG File of the first page, or null if the PDF cannot be rendered in time. */
export function renderPdfThumbnail(file) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      console.warn("journalism: no PDF preview: took too long");
      resolve(null);
    }, TIMEOUT_MS);
  });
  return Promise.race([render(file), timeout]).finally(() => clearTimeout(timer));
}

async function render(file) {
  try {
    const lib = await pdfjs();
    const data = new Uint8Array(await file.arrayBuffer());
    const task = lib.getDocument({ data, useWasm: false });
    try {
      const doc = await task.promise;
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: WIDTH / base.width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.min(Math.round(viewport.height), MAX_HEIGHT);
      const ctx = canvas.getContext("2d", { alpha: false });
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      // Dense pages can run large; drop the quality before giving up.
      for (const quality of [0.82, 0.6, 0.4]) {
        const blob = await toBlob(canvas, quality);
        if (blob && blob.size <= MAX_THUMB_BYTES) return new File([blob], "thumbnail.jpg", { type: THUMB_MIME });
      }
      return null;
    } finally {
      await task.destroy();
    }
  } catch (err) {
    console.warn("journalism: no PDF preview:", err?.message || err);
    return null;
  }
}

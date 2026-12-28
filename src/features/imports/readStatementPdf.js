import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/build/pdf.mjs";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { parsePdfPages } from "./pdfTable";

GlobalWorkerOptions.workerSrc = workerUrl;

export async function readStatementPdf(file, password) {
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), password, isEvalSupported: false,
    disableFontFace: true, useSystemFonts: false, stopAtErrors: true });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 50) throw Object.assign(Error("Choose a PDF with up to 50 pages."), { code: "pdf-statement" });
    const pages = [];
    let count = 0;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const { items } = await page.getTextContent();
      count += items.length;
      if (page.rotate || count > 60000) throw Error("Unsupported layout");
      pages.push(items);
      page.cleanup();
    }
    return parsePdfPages(pages);
  } finally {
    await task.destroy();
  }
}

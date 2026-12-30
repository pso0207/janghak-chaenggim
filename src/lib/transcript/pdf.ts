import type { PDFDocumentProxy } from "pdfjs-dist";
import { pageToLines, type TextItem } from "./layout";

const MAX_PAGES = 10;

export async function documentLines(pdf: PDFDocumentProxy): Promise<string[]> {
  const lines: string[] = [];
  for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const text: TextItem[] = items.flatMap((i) =>
      "str" in i ? [{ text: i.str, x: i.transform[4], y: i.transform[5], width: i.width, height: i.height || Math.abs(i.transform[3]) }] : [],
    );
    lines.push(...pageToLines(text));
  }
  return lines;
}

/** 파일은 이 브라우저 안에서만 연다. 서버로 보내지 않는다. */
export async function readPdf(data: ArrayBuffer): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data, cMapUrl: "/cmaps/", cMapPacked: true });
  try {
    return await documentLines(await task.promise);
  } finally {
    await task.destroy();
  }
}

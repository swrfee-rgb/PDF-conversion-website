import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
  type PDFPageProxy,
} from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { JPEG_QUALITY } from "./constants";
import { withJpegDpi } from "./jpeg-dpi";
import {
  describeSheet,
  formatPixels,
  pixelSizeForDpi,
  type SheetSize,
} from "./sheet";

GlobalWorkerOptions.workerSrc = pdfWorker;

export type ConvertedPage = {
  pageNumber: number;
  blob: Blob;
  objectUrl: string;
  fileName: string;
  sheet: SheetSize;
  widthPx: number;
  heightPx: number;
  dpi: number;
  pixelLabel: string;
};

export type PdfSummary = {
  fileName: string;
  pageCount: number;
  pages: SheetSize[];
};

export type ConvertProgress = {
  current: number;
  total: number;
};

const PDF_POINTS_PER_INCH = 72;

export async function loadPdfSummary(file: File): Promise<{
  pdf: PDFDocumentProxy;
  summary: PdfSummary;
}> {
  const data = new Uint8Array(await file.arrayBuffer());
  const base = import.meta.env.BASE_URL;
  const pdf = await getDocument({
    data,
    cMapUrl: `${base}pdfjs/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${base}pdfjs/standard_fonts/`,
  }).promise;
  const pages: SheetSize[] = [];

  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i);
    pages.push(sheetFromPage(page));
  }

  return {
    pdf,
    summary: {
      fileName: file.name,
      pageCount: pdf.numPages,
      pages,
    },
  };
}

export async function convertPdfToJpegs(
  pdf: PDFDocumentProxy,
  fileName: string,
  dpi: number,
  onProgress?: (progress: ConvertProgress) => void,
): Promise<ConvertedPage[]> {
  const baseName = stripExtension(fileName);
  const results: ConvertedPage[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    onProgress?.({ current: pageNumber, total: pdf.numPages });
    const page = await pdf.getPage(pageNumber);
    const converted = await renderPageToJpeg(page, pageNumber, dpi, baseName);
    results.push(converted);
  }

  return results;
}

export function revokeConvertedPages(pages: ConvertedPage[]): void {
  for (const page of pages) {
    URL.revokeObjectURL(page.objectUrl);
  }
}

async function renderPageToJpeg(
  page: PDFPageProxy,
  pageNumber: number,
  dpi: number,
  baseName: string,
): Promise<ConvertedPage> {
  const sheet = sheetFromPage(page);
  const { widthPx, heightPx } = pixelSizeForDpi(sheet.widthIn, sheet.heightIn, dpi);
  const scale = dpi / PDF_POINTS_PER_INCH;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    throw new Error("Could not create a 2D canvas context");
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    viewport,
    intent: "print",
    background: "#ffffff",
  }).promise;

  const actualWidth = canvas.width || widthPx;
  const actualHeight = canvas.height || heightPx;
  const blob = await canvasToJpegBlob(canvas, dpi);
  canvas.width = 0;
  canvas.height = 0;

  const objectUrl = URL.createObjectURL(blob);
  const fileName = `${baseName}-page-${String(pageNumber).padStart(3, "0")}.jpg`;

  return {
    pageNumber,
    blob,
    objectUrl,
    fileName,
    sheet,
    widthPx: actualWidth,
    heightPx: actualHeight,
    dpi,
    pixelLabel: formatPixels(actualWidth, actualHeight, dpi),
  };
}

function sheetFromPage(page: PDFPageProxy): SheetSize {
  const base = page.getViewport({ scale: 1 });
  return describeSheet(base.width, base.height);
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, dpi: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error("JPEG encoding failed"));
          return;
        }
        try {
          const tagged = withJpegDpi(new Uint8Array(await blob.arrayBuffer()), dpi);
          const copy = new ArrayBuffer(tagged.byteLength);
          new Uint8Array(copy).set(tagged);
          resolve(new Blob([copy], { type: "image/jpeg" }));
        } catch (error) {
          reject(error);
        }
      },
      "image/jpeg",
      JPEG_QUALITY,
    );
  });
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "") || "page";
}

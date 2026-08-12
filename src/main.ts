import JSZip from "jszip";
import {
  convertPdfToJpegs,
  loadPdfSummary,
  revokeConvertedPages,
  type ConvertedPage,
  type PdfSummary,
} from "./converter";
import { DEFAULT_DPI, DPI_OPTIONS, type DpiOption } from "./constants";
import { formatPixels, pixelSizeForDpi } from "./sheet";

type AppState = {
  file: File | null;
  summary: PdfSummary | null;
  pdf: Awaited<ReturnType<typeof loadPdfSummary>>["pdf"] | null;
  dpi: DpiOption;
  converting: boolean;
  error: string | null;
  pages: ConvertedPage[];
};

const state: AppState = {
  file: null,
  summary: null,
  pdf: null,
  dpi: DEFAULT_DPI,
  converting: false,
  error: null,
  pages: [],
};

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("Missing #app root");
}

app.innerHTML = `
  <div class="shell">
    <header class="mast">
      <p class="mark">Sheetpress</p>
      <p class="kicker">PDF → JPEG</p>
    </header>

    <section class="hero">
      <h1>Same sheet. Chosen resolution.</h1>
      <p class="lede">
        Convert every PDF page to a JPEG that keeps the original paper size.
        Pick 150, 300, 450, or 600 DPI — pixel dimensions scale, the sheet does not.
      </p>
    </section>

    <div class="stage">
      <div class="drop" id="drop-zone" tabindex="0" role="button" aria-label="Drop a PDF here or click to choose a file">
        <input id="file-input" type="file" accept="application/pdf,.pdf" />
        <span class="drop-rule"></span>
        <span class="drop-title">Drop a PDF here</span>
        <span class="drop-hint">or click to choose a file · one document, all pages</span>
        <button type="button" class="sample" id="sample-btn">Load sample Letter page</button>
        <span class="drop-file" id="file-meta" hidden></span>
      </div>

      <aside class="panel">
        <div class="panel-block">
          <h2>Resolution</h2>
          <p class="panel-note">Physical size stays locked to the PDF page. Higher DPI adds pixels.</p>
          <div class="dpi-grid" id="dpi-grid" role="radiogroup" aria-label="Output resolution"></div>
        </div>
        <div class="panel-block" id="size-preview">
          <h2>Output size</h2>
          <p class="empty-line">Load a PDF to see sheet size and pixel count.</p>
        </div>
        <div class="actions">
          <button type="button" class="primary" id="convert-btn" disabled>Convert to JPEG</button>
          <p class="status" id="status" hidden></p>
        </div>
      </aside>
    </div>

    <p class="error" id="error" hidden></p>

    <section class="results" id="results" hidden>
      <div class="results-head">
        <h2>Pages</h2>
        <button type="button" class="ghost" id="zip-btn">Download all as ZIP</button>
      </div>
      <ol class="page-grid" id="page-grid"></ol>
    </section>

    <footer class="colophon">
      <p>Files stay in this browser. JPEGs are tagged with the selected DPI so print size matches the PDF sheet.</p>
    </footer>
  </div>
`;

const dropZone = document.querySelector<HTMLDivElement>("#drop-zone")!;
const fileInput = document.querySelector<HTMLInputElement>("#file-input")!;
const fileMeta = document.querySelector<HTMLSpanElement>("#file-meta")!;
const dpiGrid = document.querySelector<HTMLDivElement>("#dpi-grid")!;
const sizePreview = document.querySelector<HTMLDivElement>("#size-preview")!;
const convertBtn = document.querySelector<HTMLButtonElement>("#convert-btn")!;
const statusEl = document.querySelector<HTMLParagraphElement>("#status")!;
const errorEl = document.querySelector<HTMLParagraphElement>("#error")!;
const results = document.querySelector<HTMLElement>("#results")!;
const pageGrid = document.querySelector<HTMLOListElement>("#page-grid")!;
const zipBtn = document.querySelector<HTMLButtonElement>("#zip-btn")!;
const sampleBtn = document.querySelector<HTMLButtonElement>("#sample-btn")!;

function renderDpiOptions(): void {
  dpiGrid.innerHTML = DPI_OPTIONS.map((dpi) => {
    const selected = dpi === state.dpi;
    return `
      <button
        type="button"
        class="dpi-chip${selected ? " is-selected" : ""}"
        role="radio"
        aria-checked="${selected}"
        data-dpi="${dpi}"
      >
        <span class="dpi-value">${dpi}</span>
        <span class="dpi-unit">DPI</span>
      </button>
    `;
  }).join("");
}

function renderSizePreview(): void {
  if (!state.summary) {
    sizePreview.innerHTML = `
      <h2>Output size</h2>
      <p class="empty-line">Load a PDF to see sheet size and pixel count.</p>
    `;
    return;
  }

  const first = state.summary.pages[0];
  const mixed = state.summary.pages.some(
    (page) =>
      Math.abs(page.widthIn - first.widthIn) > 0.01 ||
      Math.abs(page.heightIn - first.heightIn) > 0.01,
  );
  const { widthPx, heightPx } = pixelSizeForDpi(
    first.widthIn,
    first.heightIn,
    state.dpi,
  );

  sizePreview.innerHTML = `
    <h2>Output size</h2>
    <p class="sheet-name">${escapeHtml(first.label)}</p>
    <p class="sheet-pixels">${escapeHtml(formatPixels(widthPx, heightPx, state.dpi))}</p>
    <p class="sheet-count">
      ${state.summary.pageCount} page${state.summary.pageCount === 1 ? "" : "s"}
      ${mixed ? " · mixed sheet sizes" : ""}
    </p>
  `;
}

function renderFileMeta(): void {
  if (!state.file || !state.summary) {
    fileMeta.hidden = true;
    fileMeta.textContent = "";
    dropZone.classList.remove("has-file");
    return;
  }

  dropZone.classList.add("has-file");
  fileMeta.hidden = false;
  fileMeta.textContent = `${state.file.name} · ${state.summary.pageCount} page${
    state.summary.pageCount === 1 ? "" : "s"
  }`;
}

function renderError(): void {
  if (!state.error) {
    errorEl.hidden = true;
    errorEl.textContent = "";
    return;
  }
  errorEl.hidden = false;
  errorEl.textContent = state.error;
}

function renderResults(): void {
  if (state.pages.length === 0) {
    results.hidden = true;
    pageGrid.innerHTML = "";
    return;
  }

  results.hidden = false;
  pageGrid.innerHTML = state.pages
    .map(
      (page) => `
        <li class="page-card">
          <figure>
            <img src="${page.objectUrl}" alt="Page ${page.pageNumber}" />
          </figure>
          <div class="page-meta">
            <p class="page-index">Page ${page.pageNumber}</p>
            <p>${escapeHtml(page.sheet.label)}</p>
            <p>${escapeHtml(page.pixelLabel)}</p>
            <a class="download" href="${page.objectUrl}" download="${escapeHtml(page.fileName)}">Download JPEG</a>
          </div>
        </li>
      `,
    )
    .join("");
}

function renderStatus(message: string | null): void {
  if (!message) {
    statusEl.hidden = true;
    statusEl.textContent = "";
    return;
  }
  statusEl.hidden = false;
  statusEl.textContent = message;
}

function refreshChrome(): void {
  renderDpiOptions();
  renderSizePreview();
  renderFileMeta();
  renderError();
  convertBtn.disabled = !state.pdf || state.converting;
  convertBtn.textContent = state.converting ? "Converting…" : "Convert to JPEG";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function handleFile(file: File): Promise<void> {
  if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    state.error = "Please choose a PDF file.";
    refreshChrome();
    return;
  }

  state.error = null;
  state.converting = false;
  revokeConvertedPages(state.pages);
  state.pages = [];
  renderResults();
  renderStatus(null);

  try {
    const loaded = await loadPdfSummary(file);
    await state.pdf?.destroy();
    state.file = file;
    state.pdf = loaded.pdf;
    state.summary = loaded.summary;
  } catch (error) {
    state.file = null;
    state.pdf = null;
    state.summary = null;
    state.error =
      error instanceof Error
        ? `Could not read that PDF. ${error.message}`
        : "Could not read that PDF.";
  }

  refreshChrome();
}

dpiGrid.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-dpi]");
  if (!button) return;
  const dpi = Number(button.dataset.dpi) as DpiOption;
  if (!DPI_OPTIONS.includes(dpi)) return;
  state.dpi = dpi;
  refreshChrome();
});

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) void handleFile(file);
});

dropZone.addEventListener("click", (event) => {
  if ((event.target as HTMLElement).closest("#sample-btn, #file-input")) return;
  fileInput.click();
});

dropZone.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  fileInput.click();
});

sampleBtn.addEventListener("click", async (event) => {
  event.preventDefault();
  event.stopPropagation();
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}sample-letter.pdf`);
    if (!response.ok) {
      throw new Error("Sample PDF is missing");
    }
    const blob = await response.blob();
    const file = new File([blob], "sample-letter.pdf", { type: "application/pdf" });
    await handleFile(file);
  } catch (error) {
    state.error =
      error instanceof Error ? error.message : "Could not load the sample PDF.";
    refreshChrome();
  }
});

["dragenter", "dragover"].forEach((type) => {
  dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    dropZone.classList.add("is-over");
  });
});

["dragleave", "drop"].forEach((type) => {
  dropZone.addEventListener(type, (event) => {
    event.preventDefault();
    dropZone.classList.remove("is-over");
  });
});

dropZone.addEventListener("drop", (event) => {
  const file = event.dataTransfer?.files[0];
  if (file) void handleFile(file);
});

convertBtn.addEventListener("click", async () => {
  if (!state.pdf || !state.file || state.converting) return;

  state.converting = true;
  state.error = null;
  revokeConvertedPages(state.pages);
  state.pages = [];
  renderResults();
  refreshChrome();

  try {
    const pages = await convertPdfToJpegs(
      state.pdf,
      state.file.name,
      state.dpi,
      ({ current, total }) => {
        renderStatus(`Rendering page ${current} of ${total} at ${state.dpi} DPI`);
      },
    );
    state.pages = pages;
    renderResults();
    renderStatus(`Done · ${pages.length} JPEG${pages.length === 1 ? "" : "s"} at ${state.dpi} DPI`);
  } catch (error) {
    state.error =
      error instanceof Error
        ? `Conversion failed. ${error.message}`
        : "Conversion failed.";
    renderStatus(null);
  } finally {
    state.converting = false;
    refreshChrome();
  }
});

zipBtn.addEventListener("click", async () => {
  if (state.pages.length === 0 || !state.file) return;
  zipBtn.disabled = true;
  zipBtn.textContent = "Packing ZIP…";

  try {
    const zip = new JSZip();
    for (const page of state.pages) {
      zip.file(page.fileName, page.blob);
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const base = state.file.name.replace(/\.pdf$/i, "");
    link.href = url;
    link.download = `${base}-${state.dpi}dpi.jpg.zip`;
    link.click();
    URL.revokeObjectURL(url);
  } finally {
    zipBtn.disabled = false;
    zipBtn.textContent = "Download all as ZIP";
  }
});

renderDpiOptions();
refreshChrome();

# Sheetpress — PDF to JPEG

A small website that turns each PDF page into a JPEG at **the same physical sheet size**, with a chosen print resolution:

- 150 DPI
- 300 DPI
- 450 DPI
- 600 DPI

Files never leave the browser. Each JPEG is tagged with the selected DPI so the printed page matches the original PDF sheet.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

## Use

1. Drop a PDF onto the page, or click to choose one.
2. Pick a resolution. The sheet size stays locked; only the pixel count changes.
3. Convert. Download pages one by one, or all of them as a ZIP.

A US Letter page (8.5 × 11 in) becomes:

| DPI | Pixels        |
| --- | ------------- |
| 150 | 1275 × 1650   |
| 300 | 2550 × 3300   |
| 450 | 3825 × 4950   |
| 600 | 5100 × 6600   |

## Scripts

```bash
npm test        # unit tests for sheet size and JPEG DPI tags
npm run build   # production bundle in dist/
npm run preview # serve the production build
```

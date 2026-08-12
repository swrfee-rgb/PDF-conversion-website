export type PaperMatch = {
  name: string;
  widthIn: number;
  heightIn: number;
};

const STANDARD_SHEETS: PaperMatch[] = [
  { name: "A0", widthIn: 33.11, heightIn: 46.81 },
  { name: "A1", widthIn: 23.39, heightIn: 33.11 },
  { name: "A2", widthIn: 16.54, heightIn: 23.39 },
  { name: "A3", widthIn: 11.69, heightIn: 16.54 },
  { name: "A4", widthIn: 8.27, heightIn: 11.69 },
  { name: "A5", widthIn: 5.83, heightIn: 8.27 },
  { name: "Letter", widthIn: 8.5, heightIn: 11 },
  { name: "Legal", widthIn: 8.5, heightIn: 14 },
  { name: "Tabloid", widthIn: 11, heightIn: 17 },
];

const POINTS_PER_INCH = 72;
const MATCH_TOLERANCE_IN = 0.04;

export type SheetSize = {
  widthPt: number;
  heightPt: number;
  widthIn: number;
  heightIn: number;
  widthMm: number;
  heightMm: number;
  label: string;
  orientation: "portrait" | "landscape" | "square";
};

export function pointsToInches(points: number): number {
  return points / POINTS_PER_INCH;
}

export function inchesToMm(inches: number): number {
  return inches * 25.4;
}

export function pixelSizeForDpi(
  widthIn: number,
  heightIn: number,
  dpi: number,
): { widthPx: number; heightPx: number } {
  return {
    widthPx: Math.round(widthIn * dpi),
    heightPx: Math.round(heightIn * dpi),
  };
}

function orientationOf(
  width: number,
  height: number,
): SheetSize["orientation"] {
  if (Math.abs(width - height) < 0.01) return "square";
  return width > height ? "landscape" : "portrait";
}

function matchStandardSheet(widthIn: number, heightIn: number): string | null {
  const short = Math.min(widthIn, heightIn);
  const long = Math.max(widthIn, heightIn);

  for (const sheet of STANDARD_SHEETS) {
    const sheetShort = Math.min(sheet.widthIn, sheet.heightIn);
    const sheetLong = Math.max(sheet.widthIn, sheet.heightIn);
    if (
      Math.abs(short - sheetShort) <= MATCH_TOLERANCE_IN &&
      Math.abs(long - sheetLong) <= MATCH_TOLERANCE_IN
    ) {
      return sheet.name;
    }
  }

  return null;
}

export function describeSheet(widthPt: number, heightPt: number): SheetSize {
  const widthIn = pointsToInches(widthPt);
  const heightIn = pointsToInches(heightPt);
  const orientation = orientationOf(widthIn, heightIn);
  const standard = matchStandardSheet(widthIn, heightIn);
  const sizeText = `${widthIn.toFixed(2)} × ${heightIn.toFixed(2)} in`;
  const label = standard
    ? `${standard} ${orientation === "square" ? "" : orientation} · ${sizeText}`.replace(
        /\s+/g,
        " ",
      ).trim()
    : `Custom · ${sizeText}`;

  return {
    widthPt,
    heightPt,
    widthIn,
    heightIn,
    widthMm: inchesToMm(widthIn),
    heightMm: inchesToMm(heightIn),
    label,
    orientation,
  };
}

export function formatPixels(widthPx: number, heightPx: number, dpi: number): string {
  return `${widthPx.toLocaleString()} × ${heightPx.toLocaleString()} px · ${dpi} DPI`;
}

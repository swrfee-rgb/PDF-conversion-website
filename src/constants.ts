export const DPI_OPTIONS = [150, 300, 450, 600] as const;

export type DpiOption = (typeof DPI_OPTIONS)[number];

export const DEFAULT_DPI: DpiOption = 300;
export const JPEG_QUALITY = 0.92;

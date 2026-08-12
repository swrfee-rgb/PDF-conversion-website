/**
 * Embed print density in a JPEG so the image keeps the PDF page's
 * physical sheet size when opened or printed.
 *
 * Canvas-exported JPEGs are often tagged at 72 DPI. This rewrites (or
 * inserts) a JFIF APP0 segment with the requested dots-per-inch.
 */
export function withJpegDpi(jpeg: Uint8Array, dpi: number): Uint8Array {
  if (jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) {
    throw new Error("Not a JPEG image");
  }
  if (!Number.isInteger(dpi) || dpi < 1 || dpi > 65535) {
    throw new Error("DPI must be an integer between 1 and 65535");
  }

  const jfif = findJfifSegment(jpeg);
  if (jfif) {
    const next = new Uint8Array(jpeg);
    next[jfif.densityOffset] = 1; // 1 = dots per inch
    writeUint16(next, jfif.densityOffset + 1, dpi);
    writeUint16(next, jfif.densityOffset + 3, dpi);
    return next;
  }

  return insertJfifApp0(jpeg, dpi);
}

type JfifSegment = {
  densityOffset: number;
};

function findJfifSegment(jpeg: Uint8Array): JfifSegment | null {
  let offset = 2;
  while (offset + 4 < jpeg.length) {
    if (jpeg[offset] !== 0xff) return null;
    const marker = jpeg[offset + 1];
    if (marker === 0xda || marker === 0xd9) return null; // SOS / EOI
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    const length = readUint16(jpeg, offset + 2);
    if (length < 2 || offset + 2 + length > jpeg.length) return null;

    if (marker === 0xe0 && isJfifIdentifier(jpeg, offset + 4)) {
      // APP0 JFIF: identifier (5) + version (2) + density units (1)
      const densityOffset = offset + 4 + 5 + 2;
      if (densityOffset + 5 > offset + 2 + length) return null;
      return { densityOffset };
    }

    offset += 2 + length;
  }
  return null;
}

function isJfifIdentifier(bytes: Uint8Array, offset: number): boolean {
  return (
    bytes[offset] === 0x4a &&
    bytes[offset + 1] === 0x46 &&
    bytes[offset + 2] === 0x49 &&
    bytes[offset + 3] === 0x46 &&
    bytes[offset + 4] === 0x00
  );
}

function insertJfifApp0(jpeg: Uint8Array, dpi: number): Uint8Array {
  const app0 = new Uint8Array(18);
  app0[0] = 0xff;
  app0[1] = 0xe0;
  app0[2] = 0x00;
  app0[3] = 0x10; // length including these two bytes
  app0[4] = 0x4a; // J
  app0[5] = 0x46; // F
  app0[6] = 0x49; // I
  app0[7] = 0x46; // F
  app0[8] = 0x00;
  app0[9] = 0x01; // version 1.2
  app0[10] = 0x02;
  app0[11] = 1; // density in DPI
  writeUint16(app0, 12, dpi);
  writeUint16(app0, 14, dpi);
  app0[16] = 0; // no thumbnail
  app0[17] = 0;

  const next = new Uint8Array(jpeg.length + app0.length);
  next.set(jpeg.subarray(0, 2), 0);
  next.set(app0, 2);
  next.set(jpeg.subarray(2), 2 + app0.length);
  return next;
}

function readUint16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function writeUint16(bytes: Uint8Array, offset: number, value: number): void {
  bytes[offset] = (value >> 8) & 0xff;
  bytes[offset + 1] = value & 0xff;
}

export function readJpegDpi(jpeg: Uint8Array): number | null {
  const jfif = findJfifSegment(jpeg);
  if (!jfif) return null;
  const units = jpeg[jfif.densityOffset];
  const x = readUint16(jpeg, jfif.densityOffset + 1);
  if (units === 1) return x;
  if (units === 2) return Math.round(x * 2.54);
  return null;
}

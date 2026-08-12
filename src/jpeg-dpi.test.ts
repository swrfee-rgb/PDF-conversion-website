import { describe, expect, it } from "vitest";
import { readJpegDpi, withJpegDpi } from "../src/jpeg-dpi";

function makeJpegWithJfif(dpi = 72): Uint8Array {
  const jpeg = new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xe0, 0x00, 0x10, // APP0 + length 16
    0x4a, 0x46, 0x49, 0x46, 0x00, // JFIF
    0x01, 0x02, // version
    0x01, // DPI units
    (dpi >> 8) & 0xff,
    dpi & 0xff,
    (dpi >> 8) & 0xff,
    dpi & 0xff,
    0x00, 0x00, // thumbnail
    0xff, 0xd9, // EOI
  ]);
  return jpeg;
}

function makeJpegWithoutJfif(): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // dummy APP1
    0xff, 0xd9,
  ]);
}

describe("withJpegDpi", () => {
  it("rewrites an existing JFIF density to the requested DPI", () => {
    const tagged = withJpegDpi(makeJpegWithJfif(72), 300);
    expect(readJpegDpi(tagged)).toBe(300);
  });

  it("inserts a JFIF APP0 segment when the JPEG has none", () => {
    const tagged = withJpegDpi(makeJpegWithoutJfif(), 600);
    expect(readJpegDpi(tagged)).toBe(600);
    expect(tagged[2]).toBe(0xff);
    expect(tagged[3]).toBe(0xe0);
  });

  it("keeps 150, 300, 450, and 600 as exact integer densities", () => {
    for (const dpi of [150, 300, 450, 600]) {
      expect(readJpegDpi(withJpegDpi(makeJpegWithJfif(), dpi))).toBe(dpi);
    }
  });

  it("rejects non-JPEG input", () => {
    expect(() => withJpegDpi(new Uint8Array([0, 1, 2, 3]), 300)).toThrow(/Not a JPEG/);
  });
});

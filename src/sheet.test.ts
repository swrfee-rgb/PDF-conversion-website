import { describe, expect, it } from "vitest";
import { describeSheet, pixelSizeForDpi, pointsToInches } from "../src/sheet";

describe("sheet size", () => {
  it("converts PDF points to inches at 72 pt per inch", () => {
    expect(pointsToInches(612)).toBe(8.5);
    expect(pointsToInches(792)).toBe(11);
  });

  it("labels US Letter and A4 from MediaBox points", () => {
    const letter = describeSheet(612, 792);
    expect(letter.label).toMatch(/Letter portrait/);
    expect(letter.widthIn).toBeCloseTo(8.5);
    expect(letter.heightIn).toBeCloseTo(11);

    const a4 = describeSheet(595.28, 841.89);
    expect(a4.label).toMatch(/A4 portrait/);
  });

  it("keeps physical sheet size while scaling pixels with DPI", () => {
    const widthIn = 8.5;
    const heightIn = 11;
    expect(pixelSizeForDpi(widthIn, heightIn, 150)).toEqual({
      widthPx: 1275,
      heightPx: 1650,
    });
    expect(pixelSizeForDpi(widthIn, heightIn, 300)).toEqual({
      widthPx: 2550,
      heightPx: 3300,
    });
    expect(pixelSizeForDpi(widthIn, heightIn, 450)).toEqual({
      widthPx: 3825,
      heightPx: 4950,
    });
    expect(pixelSizeForDpi(widthIn, heightIn, 600)).toEqual({
      widthPx: 5100,
      heightPx: 6600,
    });
  });

  it("detects landscape orientation without changing the sheet name", () => {
    const landscape = describeSheet(792, 612);
    expect(landscape.orientation).toBe("landscape");
    expect(landscape.label).toMatch(/Letter landscape/);
  });
});

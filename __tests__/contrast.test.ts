import { contrastRatio, TEXT_PAIRS } from "../src/constants/brand";

describe("every text colour pair on screen meets WCAG 2.2 AA (4.5:1)", () => {
  it.each(TEXT_PAIRS)("%s", (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("the checker itself agrees with known values", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  });
});

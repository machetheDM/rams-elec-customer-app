/**
 * Brand colours and fonts.
 *
 * SOURCE: the website repository's brand rules (master prompt, section 3b, and the website's
 * CLAUDE.md), read on 28 December 2026. The logo is frontend/public/brand/re-logo.svg on branch
 * feat/public-site-redesign at a35a8f1, rasterised without change to assets/brand/re-logo.png.
 *
 * Rules: gold is for text and accents on dark grounds only, never gold on white. Red belongs to the
 * logo and to danger states only. Every text pair used on screen is checked for contrast in
 * __tests__/contrast.test.ts (WCAG 2.2, 4.5:1 for body text).
 */
export const colours = {
  ground: "#12131B",
  card: "#222736",
  text: "#FFFFFF",
  secondary: "#A5AEBE",
  gold: "#FFC529",
  /** Text on a gold button. */
  onGold: "#12131B",
  danger: "#E31B38",
  /** A danger message's text: white on a dark card, with a red edge. Red text fails contrast on the card. */
  border: "#3A4154",
} as const;

export const fonts = {
  body: "Inter_400Regular",
  bodyStrong: "Inter_600SemiBold",
  heading: "Archivo_700Bold",
} as const;

/** The pairs of text and background colour the screens use. Each must reach 4.5:1. */
export const TEXT_PAIRS: readonly (readonly [string, string, string])[] = [
  ["body text on the ground", colours.text, colours.ground],
  ["body text on a card", colours.text, colours.card],
  ["secondary text on the ground", colours.secondary, colours.ground],
  ["secondary text on a card", colours.secondary, colours.card],
  ["gold on the ground", colours.gold, colours.ground],
  ["gold on a card", colours.gold, colours.card],
  ["button text on gold", colours.onGold, colours.gold],
];

function channel(hex: string, i: number): number {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance contrast ratio between two #RRGGBB colours. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

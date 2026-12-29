/**
 * Turns a colour taken from a cover into the player's own dark shades. The hue comes from the
 * artwork; the lightness is fixed, so white text stays readable whatever the cover looks like.
 */
export function playerTint(rgb: string | null): Record<string, string> {
  const parts = rgb?.split(" ").map(Number) ?? [];
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return {};
  const [r = 0, g = 0, b = 0] = parts.map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const chroma = Math.min(Math.hypot(x, y), 0.11);
  const shade = (light: number, strength: number) => `oklch(${light} ${(chroma * strength).toFixed(3)} ${hue.toFixed(1)})`;
  return {
    "--background": shade(0.24, 0.7),
    "--surface": shade(0.29, 0.85),
    "--elevated": shade(0.34, 1),
    "--secondary": shade(0.42, 1),
    "--muted-foreground": shade(0.84, 0.3),
    "--secondary-foreground": shade(0.9, 0.2),
  };
}

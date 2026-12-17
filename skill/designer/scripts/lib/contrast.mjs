// WCAG 2 contrast. Colours are [r, g, b, a] with r, g, b in 0..255 and a in 0..1.

const lin = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// `top` painted over the opaque colour `bottom`.
const over = ([r, g, b, a = 1], bottom) => [r, g, b].map((c, i) => c * a + bottom[i] * (1 - a));

// Text colour against its background layers (topmost first), on white if none is opaque.
export function textContrast(fg, layers) {
  const bg = layers.reduceRight((acc, layer) => over(layer, acc), [255, 255, 255]);
  return contrastRatio(over(fg, bg), bg);
}

// AA: 4.5:1, or 3:1 for large text. Large = 18pt (24px) bold or 24pt (32px), in stage px.
export const minRatio = (px, weight) => (px >= 32 || (px >= 24 && weight >= 700) ? 3 : 4.5);

/**
 * The exact outline of the glass in the console painting. The frame has cut
 * corners and notches in every side, so tint and scanlines follow this polygon
 * instead of a plain rectangle. Pure geometry: no engine, unit tested.
 */
export interface Pt {
  x: number;
  y: number;
}

/** Size of assets/v1/console_display.jpg. */
export const CONSOLE_ART = { w: 2519, h: 1080 };
/** Parts of the frame art that keep their shape when it is stretched to fit. */
export const CONSOLE_SLICE = { x: 500, y: 220 };

/** Glass corners in art pixels, clockwise from the top-left cut corner. */
const OUTLINE: readonly (readonly [number, number])[] = [
  [186, 127], [947, 127], [994, 147], [1528, 147], [1573, 127], [2333, 127],
  [2380, 170], [2380, 370], [2364, 397], [2364, 686], [2380, 713], [2380, 910], [2335, 954],
  [1570, 954], [1528, 934], [992, 934], [948, 954], [184, 954],
  [137, 910], [137, 715], [153, 688], [153, 397], [137, 370], [137, 171],
];

/** Where an art coordinate lands once a 9-slice of `art` is drawn at `size`. */
function sliced(v: number, art: number, size: number, edge: number): number {
  if (v <= edge) return v;
  if (v >= art - edge) return size - (art - v);
  return edge + ((v - edge) * (size - edge * 2)) / (art - edge * 2);
}

/** Glass polygon for a console drawn at `width` x `height` (9-sliced, or plainly stretched). */
export function glassOutline(width: number, height: number, nineSlice = true): Pt[] {
  return OUTLINE.map(([x, y]) => nineSlice
    ? { x: sliced(x, CONSOLE_ART.w, width, CONSOLE_SLICE.x), y: sliced(y, CONSOLE_ART.h, height, CONSOLE_SLICE.y) }
    : { x: (x * width) / CONSOLE_ART.w, y: (y * height) / CONSOLE_ART.h });
}

/** Horizontal runs of row `y` that lie inside the polygon, as [from, to] pairs. */
export function rowSpans(poly: readonly Pt[], y: number): [number, number][] {
  const xs: number[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    if (a.y <= y !== b.y <= y) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
  });
  xs.sort((p, q) => p - q);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i]!, xs[i + 1]!]);
  return out;
}

/** The part of the polygon between two heights (the picture opening from a line). */
export function clipRows(poly: readonly Pt[], top: number, bottom: number): Pt[] {
  const cut = (pts: readonly Pt[], limit: number, inside: (y: number) => boolean): Pt[] => {
    const out: Pt[] = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length]!;
      if (inside(a.y)) out.push(a);
      if (inside(a.y) !== inside(b.y)) out.push({ x: a.x + ((limit - a.y) * (b.x - a.x)) / (b.y - a.y), y: limit });
    });
    return out;
  };
  return cut(cut(poly, top, (y) => y >= top), bottom, (y) => y <= bottom);
}

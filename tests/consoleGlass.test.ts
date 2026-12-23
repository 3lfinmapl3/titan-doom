import { describe, expect, it } from 'vitest';
import { clipRows, glassOutline, rowSpans } from '../src/ui/consoleGlass';

describe('console glass outline', () => {
  it.each([[1920, 1080], [2400, 1080], [1920, 1440]])('follows the frame at %ix%i', (w, h) => {
    const glass = glassOutline(w, h);
    // The sides of the top edge are glass; the notch in the middle is frame.
    expect(rowSpans(glass, 137)).toHaveLength(2);
    expect(rowSpans(glass, h - 136)).toHaveLength(2);
    expect(rowSpans(glass, h / 2)).toHaveLength(1);
    expect(rowSpans(glass, 120)).toHaveLength(0);
    expect(rowSpans(glass, h - 120)).toHaveLength(0);
    const [from, to] = rowSpans(glass, h / 2)[0]!;
    expect(from).toBeCloseTo(153);
    expect(to).toBeCloseTo(w - 155);
    // Cut corners.
    expect(rowSpans(glass, 140)[0]![0]).toBeGreaterThan(rowSpans(glass, 200)[0]![0]);
  });

  it('opens from the middle without leaving the glass', () => {
    const part = clipRows(glassOutline(1920, 1080), 500, 580);
    expect(Math.min(...part.map((p) => p.y))).toBe(500);
    expect(Math.max(...part.map((p) => p.y))).toBe(580);
    expect(Math.min(...part.map((p) => p.x))).toBeCloseTo(153);
  });
});

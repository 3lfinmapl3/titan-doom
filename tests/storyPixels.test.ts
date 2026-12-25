import { describe, expect, it } from 'vitest';
import { PixelGrid, posterize } from '../src/story/pixel/PixelGrid';
import { drawText, wrapText } from '../src/story/pixel/font';
import { drawHoffman, talkingFace } from '../src/story/pixel/hoffman';
import { MOTHERSHIP, drawMothership } from '../src/story/pixel/mothership';

const lit = (text: string): number => {
  let n = 0;
  drawText(text, 0, 0, () => n++);
  return n;
};
const area = (g: PixelGrid): number => g.data.filter((v, i) => i % 4 === 3 && v > 0).length;

describe('pixel grid', () => {
  it('ignores drawing outside the grid', () => {
    const g = new PixelGrid(4, 4);
    g.line(-5, -5, 9, 9, 0xffffff);
    expect(area(g)).toBe(4);
  });

  it('mirrors the left half onto the right', () => {
    const g = new PixelGrid(6, 1);
    g.set(1, 0, 0x102030);
    g.mirror();
    expect(g.filled(4, 0)).toBe(true);
    expect(area(g)).toBe(2);
  });

  it('posterizes to the given colour steps and hard edges', () => {
    const data = new Uint8ClampedArray([130, 10, 250, 60, 130, 10, 250, 200]);
    posterize(data, 2, 2);
    expect([...data].every((v) => v === 0 || v === 255)).toBe(true);
    expect([data[3], data[7]]).toEqual([0, 255]);
  });
});

describe('pixel font', () => {
  it('has a glyph for every character used in dialogue', () => {
    for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?'-:") expect(lit(ch), ch).toBeGreaterThan(0);
    expect(lit('a')).toBe(lit('A'));
    expect(lit(' ')).toBe(0);
  });

  it('wraps on words without losing any', () => {
    const line = 'Falcon, come in. Identify yourself, cadet, if that is really you.';
    const rows = wrapText(line, 20);
    expect(rows.every((r) => r.length <= 20)).toBe(true);
    expect(rows.join(' ')).toBe(line);
  });
});

describe('story art', () => {
  it('changes Hoffman with mood, speech and blinking', () => {
    const key = (...f: Parameters<typeof drawHoffman>): string => drawHoffman(...f).data.join();
    const stern = key({ mood: 'stern', mouth: 0, blink: false });
    expect(key({ mood: 'grief', mouth: 0, blink: false })).not.toBe(stern);
    expect(key({ mood: 'stern', mouth: 2, blink: false })).not.toBe(stern);
    expect(key({ mood: 'stern', mouth: 0, blink: true })).not.toBe(stern);
  });

  it('keeps his mouth shut when he is not speaking', () => {
    for (let t = 0; t < 4; t += 0.05) expect(talkingFace(t, false, 'stern').mouth).toBe(0);
  });

  it('blows a hole only in the damaged mothership', () => {
    const { x, y } = MOTHERSHIP.unit;
    expect(drawMothership(false).filled(x + 8, y)).toBe(true);
    expect(drawMothership(true).filled(x + 8, y)).toBe(false);
  });
});

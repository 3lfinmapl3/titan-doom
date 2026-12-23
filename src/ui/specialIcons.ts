/** Line-art icons for specials, drawn as light so they fit the holograms and the HUD alike. */
import type Phaser from 'phaser';
import type { SpecialIcon } from '../config/specials';

type Pen = { line: (...p: number[]) => void; ring: (x: number, y: number, r: number) => void; dot: (x: number, y: number, r: number) => void; arc: (r: number, a: number, b: number) => void };

const spokes = (n: number, fn: (c: number, s: number) => void, from = -Math.PI / 2): void => {
  for (let i = 0; i < n; i++) fn(Math.cos(from + (i / n) * Math.PI * 2), Math.sin(from + (i / n) * Math.PI * 2));
};

/** Each icon fits a circle of radius 1. */
const ICONS: Record<SpecialIcon, (p: Pen) => void> = {
  missiles: (p) => [-0.55, 0, 0.55].forEach((x, i) => {
    const y = i === 1 ? -0.25 : 0.05;
    p.line(x - 0.14, y + 0.6, x - 0.14, y - 0.3, x, y - 0.6, x + 0.14, y - 0.3, x + 0.14, y + 0.6, x - 0.14, y + 0.6);
  }),
  dash: (p) => {
    p.line(-0.1, -0.7, 0.6, 0, -0.1, 0.7);
    p.line(-0.6, -0.7, 0.1, 0, -0.6, 0.7);
  },
  laser: (p) => {
    p.line(0, -0.95, 0, 0.35);
    p.line(-0.3, 0.05, 0, 0.35, 0.3, 0.05);
    p.ring(0, 0.45, 0.4);
  },
  wave: (p) => [0.3, 0.6, 0.9].forEach((r) => p.ring(0, 0, r)),
  ghost: (p) => {
    p.line(0, -0.6, 0.45, 0.5, 0, 0.25, -0.45, 0.5, 0, -0.6);
    p.arc(0.92, -2.5, -0.6);
    p.arc(0.92, 0.6, 2.5);
  },
  nova: (p) => {
    p.dot(0, 0, 0.18);
    spokes(8, (c, s) => p.line(c * 0.38, s * 0.38, c * 0.9, s * 0.9));
  },
  freeze: (p) => spokes(6, (c, s) => {
    p.line(0, 0, c * 0.9, s * 0.9);
    p.line(c * 0.55 - s * 0.2, s * 0.55 + c * 0.2, c * 0.75, s * 0.75, c * 0.55 + s * 0.2, s * 0.55 - c * 0.2);
  }),
  blast: (p) => {
    const pts: number[] = [];
    for (let i = 0; i <= 16; i++) {
      const r = i % 2 ? 0.45 : 0.92;
      pts.push(Math.cos((i / 16) * Math.PI * 2) * r, Math.sin((i / 16) * Math.PI * 2) * r);
    }
    p.line(...pts);
    p.dot(0, 0, 0.16);
  },
  shells: (p) => [[-0.5, -0.45], [0.1, -0.7], [0.55, -0.2]].forEach(([x, y]) => {
    p.line(x! + 0.25, y! - 0.25, x!, y!);
    p.dot(x! - 0.08, y! + 0.12, 0.16);
    p.line(x! - 0.4, 0.8, x! + 0.2, 0.8);
  }),
  mines: (p) => {
    p.ring(0, 0, 0.45);
    p.dot(0, 0, 0.14);
    spokes(8, (c, s) => p.line(c * 0.45, s * 0.45, c * 0.78, s * 0.78));
  },
  fort: (p) => {
    p.line(-0.65, -0.65, 0, -0.9, 0.65, -0.65, 0.6, 0.2, 0, 0.9, -0.6, 0.2, -0.65, -0.65);
    p.line(0, -0.45, 0, 0.4);
    p.line(-0.32, -0.1, 0.32, -0.1);
  },
  blades: (p) => {
    p.dot(0, 0, 0.16);
    for (const a of [0, Math.PI]) {
      p.arc(0.75, a + 0.2, a + 2.3);
      p.dot(Math.cos(a + 0.05) * 0.75, Math.sin(a + 0.05) * 0.75, 0.18);
    }
  },
  drop: (p) => {
    p.line(-0.28, -0.85, -0.28, 0.1, 0, 0.5, 0.28, 0.1, 0.28, -0.85, -0.28, -0.85);
    p.line(-0.8, 0.45, -0.45, 0.8, 0.45, 0.8, 0.8, 0.45);
  },
  fire: (p) => {
    p.line(0, -0.9, 0.35, -0.3, 0.6, 0.2, 0.4, 0.75, -0.4, 0.75, -0.6, 0.2, -0.3, -0.05, -0.15, -0.4, 0, -0.9);
    p.line(0, 0.05, 0.22, 0.45, 0, 0.75, -0.22, 0.45, 0, 0.05);
  },
  beam: (p) => {
    p.dot(0, 0.75, 0.16);
    for (const x of [-0.75, -0.38, 0, 0.38, 0.75]) p.line(x * 0.3, 0.45, x, -0.8 + Math.abs(x) * 0.35);
  },
  leech: (p) => {
    p.line(0, 0.8, -0.8, -0.05, -0.65, -0.6, -0.25, -0.65, 0, -0.3, 0.25, -0.65, 0.65, -0.6, 0.8, -0.05, 0, 0.8);
    p.line(0, -0.05, 0, 0.35);
    p.line(-0.2, 0.15, 0.2, 0.15);
  },
  skull: (p) => {
    p.line(-0.35, 0.8, -0.35, 0.45, -0.7, 0.15, -0.7, -0.4, -0.35, -0.8, 0.35, -0.8, 0.7, -0.4, 0.7, 0.15, 0.35, 0.45, 0.35, 0.8, -0.35, 0.8);
    p.dot(-0.3, -0.12, 0.17);
    p.dot(0.3, -0.12, 0.17);
    p.line(0, 0.5, 0, 0.8);
  },
  hole: (p) => {
    p.dot(0, 0, 0.2);
    for (let k = 0; k < 3; k++) {
      const pts: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const a = (k / 3) * Math.PI * 2 + i * 0.24;
        const r = 0.92 - i * 0.07;
        pts.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      p.line(...pts);
    }
  },
  bolt: (p) => p.line(0.2, -0.95, -0.45, 0.1, -0.02, 0.1, -0.2, 0.95, 0.5, -0.2, 0.05, -0.2, 0.2, -0.95),
};

export function drawSpecialIcon(g: Phaser.GameObjects.Graphics, icon: SpecialIcon, x: number, y: number, r: number, color: number, alpha = 1): void {
  // A soft wide pass under a thin bright one.
  for (const [w, a] of [[r * 0.26, 0.18], [Math.max(2, r * 0.085), 1]] as const) {
    g.lineStyle(w, color, a * alpha);
    g.fillStyle(color, a * alpha);
    ICONS[icon]({
      line: (...p) => {
        g.beginPath();
        g.moveTo(x + p[0]! * r, y + p[1]! * r);
        for (let i = 2; i < p.length; i += 2) g.lineTo(x + p[i]! * r, y + p[i + 1]! * r);
        g.strokePath();
      },
      ring: (cx, cy, rr) => g.strokeCircle(x + cx * r, y + cy * r, rr * r),
      dot: (cx, cy, rr) => g.fillCircle(x + cx * r, y + cy * r, rr * r),
      arc: (rr, a0, a1) => {
        g.beginPath();
        g.arc(x, y, rr * r, a0, a1);
        g.strokePath();
      },
    });
  }
}

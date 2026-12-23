/**
 * Fills the console display after a level: grouped, aligned readouts, the
 * level score and where the pilot stands on the rank ladder. Buttons are
 * passed in by the HUD, which owns what they do.
 */
import type Phaser from 'phaser';
import { COLORS } from '../config/display';
import { SCORE_WEIGHTS, type SkillPart } from '../config/ranks';
import type { Profile } from '../platform/profile';
import { rankInfo, requirements, taskStatus } from '../sim/director/rank';
import type { World } from '../sim/World';
import { CONSOLE_W, type ConsoleDisplay } from './ConsoleDisplay';
import { makeMedal } from './Medal';
import { MetalButton } from './MetalButton';
import { text } from './screen';

export interface ResultsButton {
  label: string;
  accent: number;
  onClick: () => void;
  /** Sound for the press, in place of the normal click. */
  sound?: () => void;
}

export interface ResultsOptions {
  title: string;
  good: boolean;
  /** 0..3, or null to leave the stars out. */
  stars: number | null;
  buttons: ResultsButton[];
}

type Row = [label: string, value: string, color?: string];

const GOOD = '#7dffb0';
const BAD = '#ff7a7a';
const num = (n: number): string => Math.round(n).toLocaleString('en-US');
const pct = (n: number): string => `${Math.round(n * 100)}%`;
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const PART_NAMES: Readonly<Record<SkillPart, string>> = {
  survival: 'SURVIVAL', accuracy: 'GUNNERY', evasion: 'EVASION', tempo: 'TEMPO', threat: 'TARGETS', composure: 'COMPOSURE', discipline: 'DISCIPLINE', teamwork: 'TEAMWORK',
};

export function fillResults(scene: Phaser.Scene, screen: ConsoleDisplay, world: World, profile: Profile, o: ResultsOptions): void {
  const left = -CONSOLE_W / 2 + 40;
  const right = CONSOLE_W / 2 - 40;
  const accent = o.good ? GOOD : BAD;
  const lineColor = o.good ? 0x3dffc5 : 0xff5466;

  screen.type(text(scene, left, -355, o.title, 54, accent).setOrigin(0, 0.5));
  if (o.stars !== null) screen.add(text(scene, right, -355, '★'.repeat(o.stars) + '☆'.repeat(3 - o.stars), 54, COLORS.warn).setOrigin(1, 0.5));
  const rules = screen.add(scene.add.graphics());
  rules.lineStyle(2, lineColor, 0.6).lineBetween(left, -310, right, -310);

  groups(world, profile).forEach(([head, rows], i, all) => {
    const gap = 44;
    const w = (right - left - gap * (all.length - 1)) / all.length;
    const x = left + i * (w + gap);
    screen.type(text(scene, x, -278, head, 25, accent).setOrigin(0, 0.5));
    rules.lineStyle(1, lineColor, 0.35).lineBetween(x, -256, x + w, -256);
    rows.forEach(([label, value, color], r) => {
      const y = -228 + r * 40;
      screen.type(text(scene, x, y, label, 19, COLORS.uiDim).setOrigin(0, 0.5));
      // Right-aligned so every column of figures lines up on its last digit.
      screen.add(text(scene, x + w, y, value, 22, color ?? COLORS.uiText).setOrigin(1, 0.5));
    });
  });

  rules.lineStyle(2, lineColor, 0.35).lineBetween(left, 22, right, 22);
  if (world.result && !world.endless) standing(scene, screen, world, left, right, accent);

  const n = o.buttons.length;
  const bw = Math.min(360, (right - left - 24 * (n - 1)) / n);
  o.buttons.forEach((b, i) => {
    screen.add(new MetalButton(scene, (i - (n - 1) / 2) * (bw + 24), 330, b.label, b.onClick, { width: bw, height: 76, fontSize: 23, accent: b.accent, sound: b.sound }));
  });
}

function groups(world: World, profile: Profile): [string, Row[]][] {
  const s = world.stats;
  const t = world.team;
  const p = world.player;
  const accuracy = s.shotsFired > 0 ? Math.min(s.shotsHit, s.shotsFired) / s.shotsFired : 0;
  const lost = t.lost + s.shipsLost;
  const out: [string, Row[]][] = [
    ['COMBAT', [
      ['KILLS', num(s.kills)],
      ['ACCURACY', pct(accuracy)],
      ['BEST CHAIN', num(s.bestMultiKill)],
      ['WAVES', num(world.wave.number)],
      ['TIME', clock(world.time - s.startTime)],
    ]],
    ['SURVIVAL', [
      ['HULL LEFT', pct(Math.max(0, p.hull / p.maxHull))],
      ['DAMAGE TAKEN', num(s.damageTaken)],
      ['HITS TAKEN', num(s.hitsTaken)],
      ['SHOTS DODGED', num(s.dodges)],
      ['REVIVES USED', num(s.revivesUsed), s.revivesUsed > 0 ? COLORS.warn : undefined],
    ]],
  ];
  if (t.squadSize > 0) {
    out.push(['SQUAD', [
      ['WELL-TIMED CALLS', num(t.goodCalls)],
      ['LATE CALLS', num(t.lateCalls), t.lateCalls > 0 ? COLORS.warn : undefined],
      ['JOINT KILLS', num(t.jointKills)],
      ['WINGMEN SAVED', num(t.rescued), t.rescued > 0 ? GOOD : undefined],
      ['SHIPS LOST', num(lost), lost > 0 ? BAD : undefined],
    ]]);
  }
  out.push(['REWARDS', [
    ['EXP EARNED', `+${num(s.expEarned)}`, GOOD],
    ['ALIEN TECH FOUND', `+${num(s.techEarned)}`, GOOD],
    ['SPENT ON REVIVES', s.techSpent > 0 ? `-${num(s.techSpent)}` : '0', s.techSpent > 0 ? BAD : undefined],
    ['TOTAL EXP', num(profile.exp)],
    ['TOTAL ALIEN TECH', num(profile.tech)],
  ]]);
  return out;
}

/** Medal, level score split by skill, and what the ladder made of it. */
function standing(scene: Phaser.Scene, screen: ConsoleDisplay, world: World, left: number, right: number, accent: string): void {
  const { report, verdict } = world.result!;
  const r = world.director.record.rank;
  screen.add(makeMedal(scene, r.index, 215).setPosition(left + 100, 150));
  const x = left + 225;
  screen.type(text(scene, x, 66, rankInfo(r.index).label.toUpperCase(), 32, COLORS.warn).setOrigin(0, 0.5));
  const next = nextLine(world);
  screen.type(text(scene, x, 110, next.text, 19, next.color).setOrigin(0, 0.5).setWordWrapWidth(560));
  screen.add(text(scene, x, 170, 'LEVEL SCORE', 19, COLORS.uiDim).setOrigin(0, 0.5));
  screen.add(text(scene, x, 214, pct(report.score), 50, accent).setOrigin(0, 0.5));
  if (verdict.review === 'opened') screen.add(text(scene, x + 175, 214, 'UNDER REVIEW', 24, COLORS.warn).setOrigin(0, 0.5));

  // Skill bars, two columns.
  const g = screen.add(scene.add.graphics());
  const keys = Object.keys(SCORE_WEIGHTS) as SkillPart[];
  const bx = 60;
  const colW = (right - bx - 40) / 2;
  keys.forEach((key, i) => {
    const v = report.parts[key];
    const cx = bx + (i % 2) * (colW + 40);
    const y = 66 + Math.floor(i / 2) * 50;
    screen.add(text(scene, cx, y, PART_NAMES[key], 18, COLORS.uiDim).setOrigin(0, 0.5));
    const barX = cx + 150;
    const barW = colW - 150 - 66;
    g.fillStyle(0x000000, 0.55).fillRect(barX, y - 7, barW, 14);
    if (v !== null) g.fillStyle(v >= 0.7 ? 0x3dffc5 : v >= 0.45 ? 0xffcf3c : 0xff5466, 0.9).fillRect(barX, y - 7, barW * v, 14);
    screen.add(text(scene, cx + colW, y, v === null ? 'SOLO' : pct(v), 18).setOrigin(1, 0.5));
  });
}

/** One line on what happens next with the pilot's rank. */
function nextLine(world: World): { text: string; color: string } {
  const { report, verdict } = world.result!;
  const r = world.director.record.rank;
  if (!report.ranked) return { text: 'Learner levels do not count toward rank.', color: COLORS.uiDim };
  if (verdict.review === 'cleared') return { text: 'Review closed. Your rank is safe.', color: GOOD };
  if (r.review > 0) return { text: `Fly well in the next ${r.review} level${r.review === 1 ? '' : 's'} or lose this rank.`, color: COLORS.warn };
  if (verdict.change?.kind === 'demoted') return { text: 'Rank lost. Orders you finished still count toward winning it back.', color: COLORS.warn };
  if (verdict.change) return { text: 'New rank, harder opposition. New orders are in the Fleet.', color: COLORS.comm };
  const tasks = taskStatus(r);
  const reqs = requirements(r);
  if (reqs.length === 0) return { text: 'There is nothing above you, pilot.', color: COLORS.comm };
  const doneReqs = reqs.filter((q) => q.met).length;
  const orders = tasks.length > 0 ? `   ·   ORDERS ${tasks.filter((t) => t.done).length}/${tasks.length}` : '';
  return { text: `NEXT RANK:  STANDARDS ${doneReqs}/${reqs.length}${orders}`, color: COLORS.uiText };
}

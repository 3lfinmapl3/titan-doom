/**
 * Fills the console display after a level: grouped, aligned readouts, the
 * level score and where the pilot stands on the rank ladder. Buttons are
 * passed in by the HUD, which owns what they do.
 */
import type Phaser from 'phaser';
import { COLORS } from '../config/display';
import { SCORE_WEIGHTS, type SkillPart } from '../config/ranks';
import { bestMoment, closestGoal } from '../meta/goals';
import type { OrderState } from '../meta/orders';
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
  /** The one most players want: bigger than the rest. */
  primary?: boolean;
}

export interface ResultsOptions {
  title: string;
  good: boolean;
  /** 0..3, or null to leave the stars out. */
  stars: number | null;
  buttons: ResultsButton[];
  /** How the picked order ended. */
  order?: OrderState | null;
  /** A story mission: its own rewards and a medal in place of the rank. */
  story?: { rewards: Row[]; medal: string; head: string; line: string; profile?: readonly (readonly [string, string])[] };
}

export type Row = [label: string, value: string, color?: string];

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

  highlights(scene, screen, world, profile, o, right);

  groups(world, profile, o.story?.rewards, o.good).forEach(([head, rows], i, all) => {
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
  if (o.story) storyMedal(scene, screen, o.story, left, accent);
  else if (world.result) standing(scene, screen, world, left, right, accent);

  buttons(scene, screen, o.buttons, left, right);
}

/** Quiet buttons on the left; the main one large, on the right where the thumb is. */
function buttons(scene: Phaser.Scene, screen: ConsoleDisplay, all: ResultsButton[], left: number, right: number): void {
  const main = all.find((b) => b.primary);
  const rest = all.filter((b) => b !== main);
  if (main) screen.add(new MetalButton(scene, right - 260, 322, main.label, main.onClick, { width: 520, height: 116, fontSize: 44, accent: main.accent, sound: main.sound }));
  const room = main ? right - 560 - left : right - left;
  const w = Math.min(330, (room - 18 * (rest.length - 1)) / Math.max(1, rest.length));
  const from = main ? left : -((w + 18) * rest.length - 18) / 2;
  rest.forEach((b, i) => {
    screen.add(new MetalButton(scene, from + w / 2 + i * (w + 18), 336, b.label, b.onClick, { width: w, height: 70, fontSize: 21, accent: b.accent, sound: b.sound }));
  });
}

/** The best moment of the run, the order, and the next thing worth having. */
function highlights(scene: Phaser.Scene, screen: ConsoleDisplay, world: World, profile: Profile, o: ResultsOptions, right: number): void {
  const { order } = o;
  const best = bestMoment(world.stats);
  const second = order?.done ? { text: `ORDER DONE   +${order.order.exp} EXP`, color: COLORS.warn } : { text: closestGoal(profile), color: COLORS.comm };
  const x = right - (o.stars === null ? 0 : 230);
  if (best) screen.type(text(scene, x, -374, best, 26, COLORS.uiText).setOrigin(1, 0.5));
  if (second.text) screen.type(text(scene, x, -338, second.text, 21, second.color).setOrigin(1, 0.5));
}

function storyMedal(scene: Phaser.Scene, screen: ConsoleDisplay, story: NonNullable<ResultsOptions['story']>, left: number, accent: string): void {
  screen.add(scene.add.image(left + 100, 145, story.medal).setDisplaySize(215, 215));
  const x = left + 240;
  if (!story.profile) {
    screen.type(text(scene, x, 110, story.head, 38, accent).setOrigin(0, 0.5));
    screen.type(text(scene, x, 165, story.line, 24).setOrigin(0, 0.5));
    return;
  }
  // Someone to get to know.
  screen.type(text(scene, x, 58, story.head, 34, accent).setOrigin(0, 0.5));
  screen.type(text(scene, CONSOLE_W / 2 - 40, 58, story.line, 22, COLORS.uiDim).setOrigin(1, 0.5));
  story.profile.forEach(([label, value], i) => {
    const y = 100 + i * 30;
    screen.type(text(scene, x, y, label, 17, COLORS.uiDim).setOrigin(0, 0.5));
    screen.type(text(scene, x + 150, y, value, 20).setOrigin(0, 0.5));
  });
}

function groups(world: World, profile: Profile, storyRewards?: Row[], won = true): [string, Row[]][] {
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
      storyRewards ? ['KILLS BY DEBRIS', num(s.trapKills)] : ['WAVES', num(world.wave.number)],
      ['TIME', clock(world.time - s.startTime)],
    ]],
    ['SURVIVAL', [
      ['HULL LEFT', pct(Math.max(0, p.hull / p.maxHull))],
      ['DAMAGE TAKEN', num(s.damageTaken)],
      ['HITS TAKEN', num(s.hitsTaken)],
      ['SHOTS DODGED', num(s.dodges)],
      storyRewards ? ['KNOCKS TAKEN', num(world.hazards.bumps)] : ['REVIVES USED', num(s.revivesUsed), s.revivesUsed > 0 ? COLORS.warn : undefined],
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
  out.push([won || !storyRewards ? 'REWARDS' : 'NEXT TRY', storyRewards ?? [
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

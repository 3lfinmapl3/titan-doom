/**
 * Level and wave pacing.
 *
 * - A level has `waves` regular waves, plus a boss wave if the Threat
 *   Director scheduled a boss.
 * - Within a level the next wave is queued once 75% of the current one is
 *   dead (no dead time).
 * - Before a boss wave there's a break with supply drops; the player presses
 *   ADVANCE when ready.
 * - When the final wave is wiped out: slow-motion victory beat, then the
 *   results (phase 'complete'). ADVANCE starts the next level.
 * - The Threat Director judges each wave segment when the next one starts.
 */
import { ALIENS, type AlienDef } from '../../config/aliens';
import { NEXT_WAVE_AT_KILLED, WAVE_GAP_SECONDS } from '../../config/arena';
import { BOSSES, type BossId } from '../../config/bosses';
import { alienDamageScale, alienHullScale, TRAINING_WAVES, EXP_LEVEL_CLEAR, TECH_LEVEL_CLEAR, VICTORY_SLOWMO, waveBudget } from '../../config/levels';
import { HARDNESS } from '../../config/ranks';
import { forgeBoss } from '../factory';
import { buildWave } from '../waves';
import type { StepContext, System, World } from '../World';
import { PortalSpawner } from './spawnDirector';

const scaled = new Map<string, AlienDef>();
/** An alien's stats at a level and pilot rank (tougher with both). Cached per type, level, rank and boss tier. */
function scaledDef(def: AlienDef, level: number, rankSteps: number): AlienDef {
  const key = `${def.id}:${def.boss?.id ?? ''}:${def.boss?.tier ?? 0}:${level}:${rankSteps}`;
  let out = scaled.get(key);
  if (!out) {
    out = {
      ...def,
      hull: Math.round(def.hull * alienHullScale(level) * (1 + HARDNESS.hull * rankSteps)),
      damage: def.damage * alienDamageScale(level) * (1 + HARDNESS.damage * rankSteps),
      ...(def.projectileSpeed ? { projectileSpeed: def.projectileSpeed * (1 + HARDNESS.shotSpeed * rankSteps) } : {}),
    };
    if (scaled.size > 500) scaled.clear();
    scaled.set(key, out);
  }
  return out;
}

export class LevelSystem implements System {
  private readonly portals = new PortalSpawner();
  private announced = false;
  private lastKill = { x: 0, y: 0 };
  private unsubscribe: (() => void) | null = null;

  update(world: World, { dt, view }: StepContext): void {
    if (!this.unsubscribe) {
      this.unsubscribe = world.bus.on('alienKilled', (e) => {
        this.lastKill = { x: e.x, y: e.y };
      });
    }
    const level = world.level;
    const wave = world.wave;

    if (!this.announced) {
      this.announced = true;
      world.bus.emit('levelStarted', { level: level.number, waves: level.waves, boss: level.boss ? BOSSES[level.boss.id as BossId].name : null });
      world.bus.emit('comm', { text: `LEVEL ${level.number}. ${level.waves} WAVES${level.boss ? ' + BOSS' : ''}. GOOD HUNTING.`, priority: 'info' });
    }

    this.portals.update(world, dt, view);

    if (level.phase === 'victory') {
      level.timer -= dt;
      if (level.timer <= 0) {
        level.phase = 'complete';
        this.announced = false;
        world.bus.emit('levelComplete', { level: level.number });
      }
      return;
    }
    if (level.phase !== 'combat') return;

    // Countdown to the next wave.
    if (wave.gapTimer >= 0) {
      if (world.training && world.trainingHold) return;
      wave.gapTimer -= dt;
      if (wave.gapTimer < 0) this.startWave(world);
      return;
    }

    const finalWave = wave.number >= this.totalWaves(world);
    const allDead = !this.portals.busy && world.aliens.every((a) => !a.alive);

    if (finalWave) {
      if (allDead && wave.number > 0) this.victory(world);
      return;
    }

    const bossNext = level.boss !== null && wave.number === level.waves;
    if (bossNext) {
      // Clear the field, then break before the boss.
      if (allDead) this.startBreak(world);
      return;
    }

    // 75% rule.
    if (!wave.advanced && wave.total > 0 && wave.killed / wave.total >= NEXT_WAVE_AT_KILLED) {
      wave.advanced = true;
      wave.gapTimer = WAVE_GAP_SECONDS;
    }
    if (allDead && wave.number > 0 && !wave.advanced) {
      wave.advanced = true;
      wave.gapTimer = WAVE_GAP_SECONDS;
    }
  }

  private totalWaves(world: World): number {
    return world.level.waves + (world.level.boss ? 1 : 0);
  }

  private startWave(world: World): void {
    const level = world.level;
    const wave = world.wave;
    this.judge(world);

    wave.number += 1;
    wave.killed = 0;
    wave.advanced = false;
    wave.gapTimer = -1;

    const isBossWave = level.boss !== null && wave.number === level.waves + 1;
    const rankSteps = world.director.hardness;
    const budget = waveBudget(level.number, wave.number) * world.director.budgetMultiplier * (1 + HARDNESS.budget * rankSteps);
    let defs;
    if (isBossWave && level.boss) {
      const b = BOSSES[level.boss.id as BossId];
      defs = [forgeBoss(b.id, level.boss.tier), ...b.escorts.map((id) => ALIENS[id])].map((d) => scaledDef(d, level.number, rankSteps));
      world.bus.emit('bossArrived', { name: b.name, intro: b.intro });
      world.bus.emit('comm', { text: b.intro, priority: 'alert' });
    } else if (world.training) {
      defs = (TRAINING_WAVES[wave.number - 1] ?? []).map((id) => ALIENS[id]);
      world.trainingHold = world.tutorGuided;
    } else {
      defs = buildWave(level.number, budget, world.rng).map((id) => scaledDef(ALIENS[id], level.number, rankSteps));
      defs.sort((a, b) => a.id.localeCompare(b.id));
      world.bus.emit('comm', { text: `INCOMING: ${defs.length} HOSTILES. WAVE ${wave.number} OF ${this.totalWaves(world)}`, priority: 'alert' });
    }
    wave.total = defs.length;
    this.portals.enqueue(defs, wave.number);

    const seg = world.director;
    seg.beginSegment(defs.length, budget, world.player.maxHull);
    seg.current.bigAliens = defs.filter((d) => d.big).length;
    seg.current.medicsPresent = defs.filter((d) => d.heal).length;
    world.bus.emit('waveStarted', { wave: wave.number, count: defs.length });
  }

  private startBreak(world: World): void {
    this.judge(world);
    world.level.phase = 'break';
    world.level.breakReason = 'boss';
    // Supply drop: two repair capsules near the player.
    for (let i = 0; i < 2; i++) {
      const a = world.rng.range(0, Math.PI * 2);
      const id = world.newId();
      const x = world.player.x + Math.cos(a) * 200;
      const y = world.player.y + Math.sin(a) * 200;
      world.drops.push({ id, kind: 'repair', x, y, life: 60 });
      world.bus.emit('dropSpawned', { id, kind: 'repair', x, y });
    }
    world.bus.emit('breakStarted', { reason: 'boss' });
    world.bus.emit('comm', { text: 'SECTOR CLEAR. SUPPLY DROP INBOUND. ADVANCE WHEN READY.', priority: 'info' });
  }

  private victory(world: World): void {
    this.judge(world);
    const level = world.level;
    level.phase = 'victory';
    level.timer = VICTORY_SLOWMO;
    world.stats.expEarned += EXP_LEVEL_CLEAR(level.number);
    world.stats.techEarned += TECH_LEVEL_CLEAR(level.number);
    world.tech += TECH_LEVEL_CLEAR(level.number);
    world.director.onLevelComplete(level.number, level.boss?.id ?? null);
    world.closeLevel('cleared');
    const shipKey = world.player.def.id;
    world.director.record.shipLevels[shipKey] = (world.director.record.shipLevels[shipKey] ?? 0) + 1;
    world.bus.emit('killCam', { x: this.lastKill.x, y: this.lastKill.y, reason: 'lastKill' });
    world.bus.emit('waveCleared', { wave: world.wave.number });
    world.bus.emit('comm', { text: `LEVEL ${level.number} CLEARED. ALL WINGS, RETURN TO FORMATION.`, priority: 'info' });
  }

  /** Close the current segment and let the director judge it. */
  private judge(world: World): void {
    if (world.wave.number === 0) return;
    world.director.judgeSegment();
  }
}

/**
 * Battle sound director: listens to simulation events and plays the matching
 * sounds, runs the player's engine hum, and picks the music track.
 *
 * Sounds far from the camera are quieter; anything well off-screen is skipped.
 */
import { specialById } from '../config/specials';
import { drift } from '../sim/systems/flight';
import type { World } from '../sim/World';
import { audio } from './AudioEngine';
import { BossSighting, CriticalCue, type Rect } from './cues';
import { music } from './Music';
import { samples } from './Samples';
import * as sfx from './sounds';

const HEAR_RANGE = 1500;

export class BattleAudio {
  private readonly offs: (() => void)[] = [];
  private osc: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private gain: GainNode | null = null;
  private engineShip = '';
  private chargeWasFull = false;
  private readonly leaving = new Set<number>();
  private readonly critical = new CriticalCue();
  private readonly sighting = new BossSighting();

  /** `ownMusic`: false when the scene chooses the music itself (story missions). */
  constructor(private readonly world: World, private readonly view: () => Rect, ownMusic = true) {
    const bus = world.bus;
    const near = (x: number, y: number): number => {
      const v = this.view();
      const d = Math.hypot(x - v.x - v.width / 2, y - v.y - v.height / 2);
      return d > HEAR_RANGE ? 0 : 1 - (d / HEAR_RANGE) * 0.7;
    };
    this.offs.push(
      bus.on('shotFired', (e) => {
        if (e.team === 'hero') {
          const ship = world.ships.find((s) => s.id === e.shipId);
          if (!ship || near(e.x, e.y) <= 0) return;
          if (e.load) sfx.thunderCannon(e.load, ship === world.player);
          else sfx.heroShot(ship.def.weapon.kind, ship === world.player);
        } else if (near(e.x, e.y) > 0 && (e.kind === 'spore' || e.kind === 'laser' || e.kind === 'saw' || e.kind === 'hook')) {
          sfx.alienShot(e.kind);
        }
      }),
      bus.on('heavyFired', (e) => sfx.heavyShot(e.kind)),
      bus.on('alienHit', (e) => near(e.x, e.y) > 0 && sfx.alienHit(e.shielded)),
      bus.on('alienKilled', (e) => {
        const k = near(e.x, e.y);
        if (k > 0 || e.boss) sfx.alienDeath(e.type, e.boss, Math.max(0.3, k));
      }),
      bus.on('explosion', (e) => near(e.x, e.y) > 0 && sfx.explosion(e.radius)),
      bus.on('rockHit', (e) => near(e.x, e.y) > 0 && sfx.rockChip()),
      bus.on('rockBroken', (e) => near(e.x, e.y) > 0 && sfx.rockBreak(e.radius)),
      bus.on('turretWoken', (e) => near(e.x, e.y) > 0 && sfx.turretWoken(e.side === 'hero')),
      bus.on('hooked', (e) => near(e.x, e.y) > 0 && sfx.hooked()),
      bus.on('cableCut', (e) => near(e.x, e.y) > 0 && sfx.cableCut()),
      bus.on('looted', (e) => near(e.x, e.y) > 0 && sfx.looted()),
      bus.on('rockThrown', (e) => near(e.x, e.y) > 0 && sfx.rockThrown()),
      bus.on('swallowed', (e) => near(e.x, e.y) > 0 && sfx.swallowed()),
      bus.on('alienBerserk', () => sfx.berserk()),
      bus.on('shipHit', (e) => sfx.shipHit(e.id === world.player.id)),
      bus.on('shipDestroyed', () => sfx.shipDestroyed()),
      bus.on('shipCalled', () => sfx.inbound()),
      bus.on('pickedUp', (e) => sfx.pickup(e.kind === 'tech')),
      bus.on('specialUsed', (e) => {
        const def = specialById(e.id);
        if (def) sfx.special(def.icon);
      }),
      bus.on('supplyUsed', () => sfx.pickup(false)),
      bus.on('powerUpEnded', () => sfx.powerDown()),
      bus.on('signalWarning', () => sfx.alarm()),
      bus.on('comm', (e) => {
        if (e.priority === 'alert') sfx.radio();
      }),
      bus.on('moment', () => sfx.killCamWhoosh()),
      // The boss's own sound waits until the player can see it (update()).
      bus.on('bossArrived', (e) => music.play(e.id === 'titan' ? 'titan' : 'boss')),
      bus.on('waveStarted', () => sfx.waveIncoming()),
    );
    if (!ownMusic) return;
    this.offs.push(bus.on('levelStarted', () => music.play('battle')));
    music.play('battle');
  }

  /** Call every frame: hull alarm, boss sightings, charge-ready ping, and the engine hum that follows the player's speed. */
  update(dt: number, paused: boolean): void {
    const p = this.world.player;
    // Only while actually flying: silent when paused, between levels, behind the doors or away from battle.
    const phase = this.world.level.phase;
    const flying = !paused && p.status === 'active' && p.alive && this.world.outcome === 'running' && (phase === 'combat' || phase === 'break');

    const alarm = this.critical.update(dt, p.hull / p.maxHull, flying);
    if (alarm === 'stop') sfx.criticalOver();
    else if (alarm) sfx.critical(alarm === 'remind');

    const view = this.view();
    for (const a of this.world.aliens) {
      if (!a.alive || !a.def.boss) continue;
      if (this.sighting.check(a.id, a.x, a.y, a.def.radius * a.def.drawScale, view)) sfx.bossSighted(a.def.boss.id === 'titan');
    }

    if (p.charge >= 1 && !this.chargeWasFull) sfx.chargeReady();
    this.chargeWasFull = p.charge >= 1;
    // Sent-back ships: one whoosh each as they light the afterburner.
    for (const s of this.world.ships) {
      if (!s.depart) this.leaving.delete(s.id);
      else if (!this.leaving.has(s.id)) {
        this.leaving.add(s.id);
        sfx.departing();
      }
    }

    const ctx = audio.ctx;
    if (!ctx) return;
    if (!this.osc || this.engineShip !== p.def.id) this.startEngine();
    const spec = sfx.ENGINE[p.def.id];
    const speed = Math.min(1, Math.hypot(p.vx, p.vy) / p.def.speed);
    const slide = drift(p); // the engines strain against a slide
    const on = flying ? 1 : 0;
    const t = ctx.currentTime;
    this.osc!.frequency.setTargetAtTime(spec.freq * (1 + speed * 0.15 + slide * 0.12), t, 0.2);
    this.filter!.frequency.setTargetAtTime(spec.cutoff * (0.6 + speed * 0.3 + slide * 0.8), t, 0.12);
    // A low background rumble: about a tenth of the old level.
    this.gain!.gain.setTargetAtTime(on * (0.004 + speed * 0.005 + slide * 0.007), t, on ? 0.25 : 0.05);
  }

  /** Cuts the engine hum and the battle's long clips (scene asleep, doors closing). */
  silence(): void {
    samples.fadeStage();
    if (this.gain && audio.ctx) this.gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.03);
  }

  destroy(): void {
    samples.fadeStage();
    this.offs.forEach((off) => off());
    this.stopEngine();
  }

  private startEngine(): void {
    this.stopEngine();
    const ctx = audio.ctx!;
    const spec = sfx.ENGINE[this.world.player.def.id];
    this.engineShip = this.world.player.def.id;
    this.osc = ctx.createOscillator();
    this.osc.type = spec.type;
    this.osc.frequency.value = spec.freq;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = spec.cutoff;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.osc.connect(this.filter).connect(this.gain).connect(audio.sfx);
    this.osc.start();
  }

  private stopEngine(): void {
    if (!this.osc) return;
    try {
      this.osc.stop();
    } catch {
      /* already stopped */
    }
    this.osc.disconnect();
    this.gain?.disconnect();
    this.osc = null;
  }
}

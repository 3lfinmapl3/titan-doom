/**
 * Battle sound director: listens to simulation events and plays the matching
 * sounds, runs the player's engine hum, and picks the music track.
 *
 * Sounds far from the camera are quieter; anything well off-screen is skipped.
 */
import type { World } from '../sim/World';
import { audio } from './AudioEngine';
import { music } from './Music';
import * as sfx from './sounds';

const HEAR_RANGE = 1500;

export class BattleAudio {
  private readonly offs: (() => void)[] = [];
  private osc: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private gain: GainNode | null = null;
  private engineShip = '';
  private chargeWasFull = false;

  constructor(private readonly world: World, private readonly listener: () => { x: number; y: number }) {
    const bus = world.bus;
    const near = (x: number, y: number): number => {
      const l = this.listener();
      const d = Math.hypot(x - l.x, y - l.y);
      return d > HEAR_RANGE ? 0 : 1 - (d / HEAR_RANGE) * 0.7;
    };
    this.offs.push(
      bus.on('shotFired', (e) => {
        if (e.team === 'hero') {
          const ship = world.ships.find((s) => s.id === e.shipId);
          if (ship && near(e.x, e.y) > 0) sfx.heroShot(ship.def.weapon.kind, ship === world.player);
        } else if (near(e.x, e.y) > 0 && (e.kind === 'spore' || e.kind === 'laser')) {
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
      bus.on('alienBerserk', () => sfx.berserk()),
      bus.on('shipHit', (e) => sfx.shipHit(e.id === world.player.id)),
      bus.on('shipDestroyed', () => sfx.shipDestroyed()),
      bus.on('shipCalled', () => sfx.inbound()),
      bus.on('pickedUp', (e) => sfx.pickup(e.kind === 'tech')),
      bus.on('supplyUsed', () => sfx.pickup(false)),
      bus.on('powerUpEnded', () => sfx.powerDown()),
      bus.on('signalWarning', () => sfx.alarm()),
      bus.on('comm', (e) => {
        if (e.priority === 'alert') sfx.radio();
      }),
      bus.on('killCam', () => sfx.killCamWhoosh()),
      bus.on('bossArrived', () => {
        sfx.bossArrival();
        music.play('boss');
      }),
      bus.on('levelStarted', () => music.play(world.endless ? 'endless' : 'battle')),
    );
    music.play(world.endless ? 'endless' : 'battle');
  }

  /** Call every frame: engine hum follows the player's ship and speed; charge-ready ping. */
  update(paused: boolean): void {
    const p = this.world.player;
    if (p.charge >= 1 && !this.chargeWasFull) sfx.chargeReady();
    this.chargeWasFull = p.charge >= 1;
    // Sent-back ships: whoosh when they light the afterburner.
    for (const s of this.world.ships) if (s.status === 'returning' && s.depart && s.depart.age < 0.02) sfx.departing();

    const ctx = audio.ctx;
    if (!ctx) return;
    if (!this.osc || this.engineShip !== p.def.id) this.startEngine();
    const spec = sfx.ENGINE[p.def.id];
    const speed = Math.min(1, Math.hypot(p.vx, p.vy) / p.def.speed);
    // Only while actually flying: silent when paused, between levels, behind the doors or away from battle.
    const phase = this.world.level.phase;
    const flying = !paused && p.status === 'active' && this.world.outcome === 'running' && (phase === 'combat' || phase === 'break');
    const on = flying ? 1 : 0;
    const t = ctx.currentTime;
    this.osc!.frequency.setTargetAtTime(spec.freq * (1 + speed * 0.15), t, 0.2);
    this.filter!.frequency.setTargetAtTime(spec.cutoff * (0.6 + speed * 0.3), t, 0.2);
    // A low background rumble: about a tenth of the old level.
    this.gain!.gain.setTargetAtTime(on * (0.004 + speed * 0.005), t, on ? 0.25 : 0.05);
  }

  /** Cuts the engine hum at once (scene asleep, doors closing). */
  silence(): void {
    if (this.gain && audio.ctx) this.gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.03);
  }

  destroy(): void {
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

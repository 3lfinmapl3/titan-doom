/**
 * Mission 1, "Sole Survivor": the playable half of the opening.
 *
 * The Falcon has just escaped the mothership. Hoffman calls, the player gives
 * a name, and the controls arrive one at a time: stick, then trigger, then the
 * charged salvo. The script below is the whole mission, in order.
 *
 * Engine-free. The scene steps the world, calls `step` for every simulation
 * step and `update` once per frame in real time (so slow motion doesn't slow
 * the dialogue), and reads the public fields to know what to show.
 */
import { ALIENS, type AlienDef } from '../config/aliens';
import { killAlien } from '../sim/combat';
import type { Alien, ControlIntent } from '../sim/types';
import type { World } from '../sim/World';
import { DebrisField } from './DebrisField';
import { Dialogue } from './Dialogue';
import type { CommLayout } from './pixel/commPanel';
import type { Mood } from './pixel/hoffman';
import { ScriptRunner, until, wait, type Script, type Wait } from './script';

export const MISSION_TITLE = 'SOLE SURVIVOR';

/** What the player is being shown how to do. */
export type Hint = 'steer' | 'fire' | 'charge';
/** What the scene should play underneath. */
export type Score = 'call' | 'drift' | 'hunted';

/** Enough hull that the player sees a health bar run down. */
const HUNTER: AlienDef = { ...ALIENS.stinger, hull: 170, damage: 4, speed: 520, dashSpeed: 720, flees: false, techChance: 0 };
/** Too tough for the cannons, until the salvo breaks them. */
const PACK_HULL = 420;
const PACK_SIZE = 7;
const PACK_SLOWMO = 0.22;
const BEHIND = 1150;
/**
 * A ship flying tight circles can keep hunters orbiting just out of gun range
 * for ever, so after a while they are drawn in: seconds until it starts, how
 * near they get, and how the pull (units/s) grows.
 */
const STANDOFF = { after: 8, reach: 480, growth: 45, max: 320 } as const;
const PACK_AHEAD = 1300;
/** While the salvo is being taught, the pack hovers this far from the ship, wherever it flies. */
const PACK_NEAR = 270;
const PACK_FAR = 310;
const PACK_RING = 72;
/** Nobody is shot down while still learning which button fires: the hull never drops below this share. */
const HULL_FLOOR = 0.35;

export class OpeningMission {
  readonly dialogue = new Dialogue();
  readonly field: DebrisField;
  /** Controls the player has been given. */
  readonly controls = { stick: false, fire: false };
  hint: Hint | null = null;
  /** The opening call: nothing to fly yet, and the big comms panel is in use. */
  calling = true;
  /** The name screen should be open. */
  naming = false;
  score: Score = 'call';
  /** Time scale the scene should hold, or null for normal. */
  slowTo: number | null = null;

  private readonly runner: ScriptRunner;
  private readonly pack: Alien[] = [];
  /** Centre of the hovering pack; null while it moves freely. */
  private hover: { x: number; y: number } | null = null;
  private readonly packDef: AlienDef = { ...HUNTER, hull: PACK_HULL, speed: 260 };
  private readonly offs: (() => void)[];
  private kills = 0;
  private salvo = false;
  /** Holding FIRE charges the salvo. */
  private charging = false;
  private flown = 0;
  private hunterAge = 0;
  private clock = 0;
  /** 0..1: how much of the autopilot is still flying. */
  private autopilot = 1;

  /** `name` is null for a pilot who hasn't been asked yet. */
  constructor(private readonly world: World, private name: string | null) {
    this.field = new DebrisField(world);
    this.runner = new ScriptRunner(this.script());
    world.player.angle = world.player.aim = -Math.PI / 2;
    world.player.vy = -world.player.def.speed * 0.6;
    this.offs = [
      world.bus.on('alienKilled', () => this.kills++),
      world.bus.on('heavyFired', () => (this.salvo = true)),
    ];
  }

  destroy(): void {
    this.offs.forEach((off) => off());
  }

  /** The player has typed a name. */
  setName(name: string): void {
    this.name = name;
    this.naming = false;
  }

  get pilotName(): string {
    return this.name ?? 'CADET';
  }

  /** What the ship does with the player's input: autopilot at first, then only the controls handed over. */
  steer(input: ControlIntent): ControlIntent {
    const sway = Math.sin(this.clock * 0.8) * 0.16;
    const a = this.controls.stick ? 0 : this.autopilot;
    return {
      moveX: this.controls.stick ? input.moveX : sway * a,
      moveY: this.controls.stick ? input.moveY : -0.6 * a,
      fire: this.controls.fire && input.fire,
    };
  }

  /** After every simulation step. */
  step(dt: number): void {
    const { world } = this;
    const p = world.player;
    this.clock += dt;
    this.field.update(dt);
    if (this.controls.stick && Math.hypot(p.thrustX, p.thrustY) > 0.2) this.flown += Math.hypot(p.vx, p.vy) * dt;
    if (p.status === 'active') p.hull = Math.max(p.hull, p.maxHull * HULL_FLOOR);
    // Nothing to collect in this mission, and the pack holds its fire.
    world.drops.length = 0;
    for (const a of this.pack) a.attackTimer = 9;
    this.endStandoff(dt);
    if (this.hover) this.holdPack(this.hover, dt);
    // The salvo is its own lesson, later: until then holding FIRE only fires the cannons.
    if (!this.charging) p.charge = 0;
  }

  /** Once per frame, in real seconds. */
  update(dt: number): void {
    this.dialogue.update(dt);
    this.runner.update(dt);
  }

  // ---------------------------------------------------------------- the mission

  private *script(): Script {
    const { controls, field } = this;

    // The call.
    yield wait(1.8);
    yield this.hoffman('alert', 'Falcon, this is Command. Do you read?', 'call');
    yield wait(3);
    yield this.hoffman('stern', 'Falcon, this is Commander Hoffman. Identify yourself.', 'call');
    if (this.name === null) {
      this.naming = true;
      yield until(() => !this.naming);
      yield wait(0.5);
    }
    yield this.pilot(`Cadet ${this.pilotName}, sir. I am clear of the mothership and returning to base.`, 'call');
    yield wait(0.8);
    yield this.hoffman('grief', 'Copy, cadet. Yours is the only signal on our board. The rest of your squad is gone.', 'call');
    yield this.hoffman('grief', 'I have no one left to send. You will have to bring her home alone. Command out.', 'call');
    yield wait(1);

    // The stick.
    this.score = 'drift';
    this.calling = false;
    controls.stick = true;
    this.hint = 'steer';
    void this.pilot('Autopilot is offline. Switching to manual control.');
    this.flown = 0;
    yield until(() => this.flown > 420);
    this.hint = null;
    yield this.pilot('Manual control confirmed. She is damaged, but she responds.');
    yield wait(3);

    // The wreck field, and the mine nobody can avoid.
    field.start();
    void this.pilot('Debris field ahead. Adjusting course.');
    yield wait(3);
    field.addMine(true);
    yield until(() => field.tripped > 0);
    yield wait(1.6);
    void this.pilot('Proximity mine! The hull is holding. I will keep my distance from the rest.');
    this.flown = 0;
    for (let i = 0; i < 4; i++) {
      field.addMine(false, 1300 + i * 260, 0.5);
      yield until(() => this.flown > 750 * (i + 1), 6);
    }
    field.stop();
    yield wait(1);

    // Hunters from behind: the trigger.
    this.score = 'hunted';
    yield this.hoffman('alert', 'Cadet, be advised. Two hostiles closing from behind you.');
    this.hunters(2);
    void this.pilot('I have them on scope. Targeting online. Guns are hot.');
    controls.fire = true;
    this.hint = 'fire';
    this.kills = 0;
    yield until(() => this.kills >= 1);
    this.hint = null;
    yield until(() => this.kills >= 2);
    void this.pilot('Two down. Two more on approach.');
    this.hunters(2);
    yield until(() => this.kills >= 4);
    yield wait(1.4);

    // The pack: the charged salvo.
    this.gatherPack();
    yield until(() => this.packDistance() < PACK_FAR + 40, 9);
    this.hover = this.packCentre();
    this.slowTo = PACK_SLOWMO;
    this.world.player.heavyCooldown = 0;
    this.charging = true;
    this.salvo = false;
    this.hint = 'charge';
    void this.pilot("No, you don't. Charging the Hellfire salvo.");
    yield until(() => this.salvo);
    this.hint = null;
    this.slowTo = null;
    this.hover = null;
    this.packDef.speed = 45;
    for (const a of this.pack) a.hull = Math.min(a.hull, 12);
    yield wait(0.35);
    this.world.bus.emit('killCam', { ...this.packCentre(), reason: 'story' });
    yield until(() => this.pack.every((a) => !a.alive), 2.2);
    // Whatever the missiles missed goes up with the rest.
    for (const a of this.pack) {
      if (!a.alive) continue;
      this.world.bus.emit('explosion', { x: a.x, y: a.y, radius: 120, color: a.def.color, friendly: true });
      killAlien(this.world, a, this.world.player.id);
      yield wait(0.12);
    }
    yield wait(1.6);

    // Home.
    controls.fire = false;
    yield this.hoffman('stern', 'Good work, cadet. You are out of the threat area. Return to base.');
    yield this.pilot('Copy, Command. Coming home.');
    controls.stick = false;
    this.world.level.phase = 'victory';
    this.world.level.timer = 1;
  }

  // ---------------------------------------------------------------- lines and enemies

  private hoffman(mood: Mood, text: string, layout: CommLayout = 'field'): Wait {
    return until(this.dialogue.say({ speaker: { who: 'hoffman', mood }, text, layout }));
  }

  private pilot(text: string, layout: CommLayout = 'field'): Wait {
    return until(this.dialogue.say({ speaker: { who: 'pilot' }, text, layout }));
  }

  /** Stingers that come up from behind the ship, off screen. */
  private hunters(count: number): void {
    const p = this.world.player;
    this.hunterAge = 0;
    const speed = Math.hypot(p.vx, p.vy);
    const back = (speed > 40 ? Math.atan2(p.vy, p.vx) : p.angle) + Math.PI;
    for (let i = 0; i < count; i++) {
      const a = back + (i - (count - 1) / 2) * 0.35;
      this.world.spawnAlien(HUNTER, p.x + Math.cos(a) * BEHIND, p.y + Math.sin(a) * BEHIND, { waveId: null, warping: false, angle: a + Math.PI });
    }
  }

  private endStandoff(dt: number): void {
    const { player: p, aliens } = this.world;
    this.hunterAge += dt;
    const pull = Math.min(STANDOFF.max, (this.hunterAge - STANDOFF.after) * STANDOFF.growth);
    if (pull <= 0) return;
    for (const a of aliens) {
      const d = Math.hypot(p.x - a.x, p.y - a.y);
      if (a.def !== HUNTER || !a.alive || d <= STANDOFF.reach) continue;
      a.x += ((p.x - a.x) / d) * pull * dt;
      a.y += ((p.y - a.y) / d) * pull * dt;
    }
  }

  /** A tight bunch, straight ahead. */
  private gatherPack(): void {
    const { player: p } = this.world;
    const at = this.field.ahead(PACK_AHEAD, 0);
    const heading = Math.atan2(p.y - at.y, p.x - at.x);
    for (let i = 0; i < PACK_SIZE; i++) {
      const ring = i === 0 ? 0 : PACK_RING;
      const a = (i / (PACK_SIZE - 1)) * Math.PI * 2;
      this.pack.push(this.world.spawnAlien(this.packDef, at.x + Math.cos(a) * ring, at.y + Math.sin(a) * ring, { waveId: null, warping: false, angle: heading }));
    }
  }

  /** Keeps the pack bunched up in sight: never on top of the ship, never out of reach. */
  private holdPack(c: { x: number; y: number }, dt: number): void {
    const p = this.world.player;
    const dx = c.x - p.x;
    const dy = c.y - p.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const want = d < PACK_NEAR ? PACK_NEAR : Math.max(Math.min(d, PACK_FAR), d - 1400 * dt);
    c.x = p.x + (dx / d) * want;
    c.y = p.y + (dy / d) * want;
    this.pack.forEach((a, i) => {
      const ring = i === 0 ? 0 : PACK_RING + Math.sin(this.clock * 6 + i * 2) * 8;
      const at = (i / (PACK_SIZE - 1)) * Math.PI * 2 + this.clock * 0.5;
      a.x = c.x + Math.cos(at) * ring;
      a.y = c.y + Math.sin(at) * ring;
      a.vx = a.vy = 0;
    });
  }

  private packCentre(): { x: number; y: number } {
    const n = Math.max(1, this.pack.length);
    return { x: this.pack.reduce((s, a) => s + a.x, 0) / n, y: this.pack.reduce((s, a) => s + a.y, 0) / n };
  }

  private packDistance(): number {
    const { player: p } = this.world;
    const c = this.packCentre();
    return Math.hypot(c.x - p.x, c.y - p.y);
  }
}

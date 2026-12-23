/**
 * Watches how the player works with their wingmen: when they call for help,
 * how close they fly, and whether badly hurt wingmen make it home. Kills are
 * credited in combat.ts. Results go to `world.team` for the level report.
 */
import type { World, StepContext, System } from '../World';

/** A wingman below this hull fraction is in danger. */
const DANGER = 0.4;
const FORMATION_RANGE = 750;
/** A call below this hull fraction was left too late. */
const LATE_HULL = 0.3;
/** Enemies on the field (or one big one) that justify calling for help. */
const WORTH_CALLING = 8;

export class TeamworkSystem implements System {
  private attached = false;
  private readonly inDanger = new Set<number>();

  update(world: World, { dt }: StepContext): void {
    if (!this.attached) this.attach(world);
    const team = world.team;
    const p = world.player;
    for (const s of world.ships) {
      if (s === p) {
        this.inDanger.delete(s.id); // the player took this ship over
        continue;
      }
      if (s.status === 'active') {
        team.fieldedSeconds += dt;
        if (p.status === 'active' && Math.hypot(s.x - p.x, s.y - p.y) < FORMATION_RANGE) team.formationSeconds += dt;
        if (s.hull < s.maxHull * DANGER) this.inDanger.add(s.id);
      }
    }
  }

  /** The field is clear: badly hurt wingmen still flying count as saved. */
  settle(world: World): void {
    world.team.rescued += this.inDanger.size;
    this.inDanger.clear();
  }

  private attach(world: World): void {
    this.attached = true;
    world.bus.on('shipCalled', (e) => {
      if (world.level.phase !== 'combat') return;
      const threats = world.aliens.filter((a) => a.alive);
      if (e.emergency || world.player.hull < world.player.maxHull * LATE_HULL) world.team.lateCalls++;
      else if (threats.length >= WORTH_CALLING || threats.some((a) => a.def.big)) world.team.goodCalls++;
      else world.team.idleCalls++;
    });
    world.bus.on('shipDocked', (e) => {
      if (this.inDanger.delete(e.id)) world.team.rescued++;
    });
    world.bus.on('shipDestroyed', (e) => {
      if (e.player) return;
      this.inDanger.delete(e.id);
      world.team.lost++;
    });
  }
}

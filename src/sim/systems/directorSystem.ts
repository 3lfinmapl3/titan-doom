/**
 * Feeds the Threat Director: 10-second pressure samples, and per-second
 * movement behaviour (fleeing vs kiting) for the composure score.
 */
import { dist } from '../../core/math';
import type { StepContext, System, World } from '../World';

/** Rolling 10 s window of player damage taken and kills. */
export class DirectorSystem implements System {
  private damage = 0;
  private kills = 0;
  private attached = false;
  private dealtRecently = 0;

  update(world: World, { dt }: StepContext): void {
    if (!this.attached) {
      this.attached = true;
      world.bus.on('shipHit', (e) => {
        if (e.id === world.player.id) this.damage += e.damage;
      });
      world.bus.on('alienKilled', () => this.kills++);
      world.bus.on('alienHit', () => (this.dealtRecently = 1));
    }
    if (world.level.phase !== 'combat') return;

    this.trackMovement(world, dt);
    world.director.update(dt, () => {
      const p = world.player;
      const sample = { hullFraction: p.hull / p.maxHull, damageTaken: this.damage, kills: this.kills };
      this.damage = 0;
      this.kills = 0;
      return sample;
    });
  }

  /** Moving away from the nearest threat: kiting if still dealing damage, fleeing if not. */
  private trackMovement(world: World, dt: number): void {
    const p = world.player;
    if (p.status !== 'active') return;
    this.dealtRecently = Math.max(0, this.dealtRecently - dt);
    let nearest = null;
    let best = 700;
    for (const a of world.aliens) {
      if (!a.alive || a.phase !== 'active') continue;
      const d = dist(a.x, a.y, p.x, p.y);
      if (d < best) [best, nearest] = [d, a];
    }
    if (!nearest || Math.hypot(p.vx, p.vy) < 120) return;
    const away = (p.x - nearest.x) * p.vx + (p.y - nearest.y) * p.vy > 0;
    if (!away) return;
    if (this.dealtRecently > 0 && p.firing) world.director.current.kiteSeconds += dt;
    else world.director.current.fleeSeconds += dt;
  }
}

/**
 * Comms-range boundary.
 *
 * There are no walls in space. Instead the player's ship must stay within
 * COMMS_RANGE of the home station. Out of range, a SIGNAL LOST countdown runs;
 * back in range cancels it. At zero the ship is lost: it's scrapped for good
 * (revives don't apply), two pursuing aliens are lost with it, and the
 * strongest companion takes the lead. With no companion left, the mission fails.
 */
import { COMMS_RANGE, SIGNAL_LOST_SECONDS } from '../../config/arena';
import type { StepContext, System, World } from '../World';

const CHASERS_LOST = 2;

export class CommsRangeSystem implements System {
  update(world: World, { dt }: StepContext): void {
    const s = world.player;
    const sig = world.signal;
    if (s.status !== 'active') {
      sig.secondsLeft = null;
      return;
    }
    const out = Math.hypot(s.x, s.y) > COMMS_RANGE;

    if (!out) {
      if (sig.secondsLeft !== null) {
        sig.secondsLeft = null;
        world.bus.emit('signalRestored', {});
        world.bus.emit('comm', { text: 'SIGNAL RESTORED', priority: 'info' });
      }
      return;
    }

    if (sig.secondsLeft === null) {
      sig.secondsLeft = SIGNAL_LOST_SECONDS;
      world.bus.emit('comm', { text: 'WARNING: LEAVING COMMS RANGE. TURN BACK.', priority: 'alert' });
    }
    const before = Math.ceil(sig.secondsLeft);
    sig.secondsLeft -= dt;
    const after = Math.ceil(sig.secondsLeft);
    if (after !== before) world.bus.emit('signalWarning', { secondsLeft: Math.max(0, after) });

    if (sig.secondsLeft <= 0) {
      sig.secondsLeft = null;
      // The training range never costs the recruit their only ship: tow it back instead.
      if (world.training) {
        s.x = 0;
        s.y = 0;
        s.vx = 0;
        s.vy = 0;
        world.bus.emit('comm', { text: 'TOWED BACK TO THE RANGE. OUT THERE, THAT SHIP WOULD BE GONE.', priority: 'alert' });
        return;
      }
      this.loseShip(world);
    }
  }

  private loseShip(world: World): void {
    const s = world.player;
    s.status = 'scrapped';
    s.alive = false;
    s.firing = false;
    world.stats.shipsLost++;
    world.bus.emit('shipLost', { id: s.id, x: s.x, y: s.y });
    world.bus.emit('comm', { text: `SIGNAL LOST. ${s.def.name.toUpperCase()} IS GONE.`, priority: 'alert' });

    const chasers = world.aliens
      .filter((a) => a.alive && a.phase === 'active' && !a.def.boss)
      .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))
      .slice(0, CHASERS_LOST);
    for (const a of chasers) {
      a.alive = false;
      if (a.waveId === world.wave.number) world.wave.killed++;
    }

    const next = world.strongestAvailable();
    if (next) world.takeOver(next);
    else world.fail();
  }
}

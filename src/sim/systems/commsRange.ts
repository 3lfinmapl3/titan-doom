/**
 * Comms-range boundary.
 *
 * There are no walls in space. Instead the ship must stay within COMMS_RANGE
 * of the home station. Out of range, a SIGNAL LOST countdown runs; back in
 * range cancels it. At zero the ship is lost.
 *
 * Milestone 1: losing the player's ship ends the battle. In Milestone 2 the
 * strongest squad companion flies in and the player takes it over.
 */
import { COMMS_RANGE, SIGNAL_LOST_SECONDS } from '../../config/arena';
import type { StepContext, System, World } from '../World';

/** Aliens that chased the ship out are lost with it. */
const CHASERS_LOST = 2;

export class CommsRangeSystem implements System {
  update(world: World, { dt }: StepContext): void {
    const s = world.player;
    if (!s.alive) return;
    const sig = world.signal;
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
      sig.secondsLeft = 0;
      this.loseShip(world);
    }
  }

  private loseShip(world: World): void {
    const s = world.player;
    s.alive = false;
    world.bus.emit('shipLost', { x: s.x, y: s.y });
    world.bus.emit('comm', { text: 'SIGNAL LOST', priority: 'alert' });

    // The closest pursuers vanish into deep space with it.
    const chasers = world.aliens
      .filter((a) => a.alive && a.phase === 'active')
      .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))
      .slice(0, CHASERS_LOST);
    for (const a of chasers) a.alive = false;

    world.outcome = 'lost';
  }
}

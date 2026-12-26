/**
 * The phone's motion sensor. The Android app reads it natively and is asked once
 * per frame. In a browser it comes as events, which only secure pages get
 * (https or localhost). Without a sensor `live` stays false.
 */
import { matrix, TiltView } from '../core/tilt';
import { host } from './host';

/** Reads the app's answer; null if it isn't ten numbers. */
export function parseTilt(answer: string): { angle: number; turn: number[] } | null {
  const [angle, ...turn] = answer.split(',').map(Number);
  return angle !== undefined && turn.length === 9 && [angle, ...turn].every(Number.isFinite) ? { angle, turn } : null;
}

class TiltSensor {
  readonly view = new TiltView();
  live = false;
  private listening = false;

  /** Call whenever a screen that follows the phone opens. */
  start(): void {
    this.view.restart();
    if (this.listening || host()?.tilt) return;
    this.listening = true;
    window.addEventListener('deviceorientation', ({ alpha, beta, gamma }) => {
      // Computers fire one empty event.
      if (alpha === null || beta === null || gamma === null) return;
      this.live = true;
      this.view.turn(matrix({ alpha, beta, gamma }), window.screen.orientation?.angle ?? 0);
    });
  }

  update(dt: number): void {
    const app = host();
    const reading = app?.tilt ? parseTilt(app.tilt()) : null;
    if (reading) {
      this.live = true;
      this.view.turn(reading.turn, reading.angle);
    }
    if (this.live) this.view.update(dt);
  }
}

export const tilt = new TiltSensor();

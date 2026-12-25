/**
 * The phone's motion sensor. Browsers only offer it to secure pages, which the
 * Android app and localhost are. Without one `live` stays false.
 */
import { TiltView } from '../core/tilt';

class TiltSensor {
  readonly view = new TiltView();
  live = false;
  private listening = false;

  start(): void {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener('deviceorientation', ({ alpha, beta, gamma }) => {
      // Computers fire one empty event.
      if (alpha === null || beta === null || gamma === null) return;
      this.live = true;
      this.view.turn({ alpha, beta, gamma }, window.screen.orientation?.angle ?? 0);
    });
  }
}

export const tilt = new TiltSensor();

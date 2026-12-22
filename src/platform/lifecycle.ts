/**
 * App lifecycle glue: pauses the game when the app goes to the background and
 * exposes hooks the Android wrapper calls (back button, pause).
 *
 * The wrapper calls `window.titanDoom.back()` and expects 'exit' when the app
 * should close, anything else when the game handled it.
 */

export interface LifecycleHandlers {
  onBackground(): void;
  onForeground(): void;
  onBack(): 'exit' | 'handled';
}

declare global {
  interface Window {
    titanDoom?: { back(): string; pause(): void };
  }
}

export function installLifecycle(handlers: LifecycleHandlers): void {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) handlers.onBackground();
    else handlers.onForeground();
  });
  window.addEventListener('blur', () => handlers.onBackground());

  // Frozen so page scripts can't swap the hooks out.
  window.titanDoom = Object.freeze({
    back: () => handlers.onBack(),
    pause: () => handlers.onBackground(),
  });
}

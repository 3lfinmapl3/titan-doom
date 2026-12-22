/**
 * Minimal typed publish/subscribe bus.
 *
 * Modules talk through events instead of calling each other, which keeps the
 * simulation unaware of rendering, audio and UI (dependency inversion).
 * `TEvents` maps each event name to its payload type.
 */
export type Listener<T> = (payload: T) => void;

export class EventBus<TEvents extends object> {
  private readonly listeners = new Map<keyof TEvents, Set<Listener<never>>>();

  /** Subscribe; returns a function that unsubscribes. */
  on<K extends keyof TEvents>(event: K, listener: Listener<TEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<never>);
    return () => this.off(event, listener);
  }

  off<K extends keyof TEvents>(event: K, listener: Listener<TEvents[K]>): void {
    this.listeners.get(event)?.delete(listener as Listener<never>);
  }

  emit<K extends keyof TEvents>(event: K, payload: TEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    // Copy so listeners may unsubscribe while being notified.
    for (const listener of [...set]) (listener as Listener<TEvents[K]>)(payload);
  }

  clear(): void {
    this.listeners.clear();
  }
}

export type ScreenState = "unsupported" | "off" | "pending" | "awake" | "released";

/** One Focus session, including gaps between activities. Never poll a denied request. */
export function keepFocusAwake(doc: Document, update: (state: ScreenState) => void) {
  const api = doc.defaultView?.navigator.wakeLock;
  let enabled = true;
  let generation = 0;
  let held: WakeLockSentinel | undefined;

  function release(lock: WakeLockSentinel) {
    void lock.release().catch(() => { /* The OS may already have released it. */ });
  }

  function sync() {
    const request = ++generation;
    if (held) {
      const old = held;
      held = undefined;
      release(old);
    }
    if (!api) return update("unsupported");
    if (!enabled || doc.hidden) return update("off");
    update("pending");
    void api.request("screen").then(lock => {
      // A response can arrive after closing Focus or switching apps.
      if (generation !== request) return release(lock);
      if (lock.released) return update("released");
      held = lock;
      lock.addEventListener("release", () => {
        if (held !== lock) return;
        held = undefined;
        update("released");
      }, { once: true });
      update("awake");
    }).catch(() => {
      if (generation === request) update("released");
    });
  }

  doc.addEventListener("visibilitychange", sync);
  sync();
  return {
    setEnabled(value: boolean) {
      enabled = value;
      sync();
    },
    dispose() {
      doc.removeEventListener("visibilitychange", sync);
      enabled = false;
      sync();
    },
  };
}

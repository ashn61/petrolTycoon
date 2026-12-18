// Ensures only one browser tab runs the simulation for a save slot, so two tabs
// can never overwrite each other's progress. Uses the Web Locks API + BroadcastChannel.

import { saveSlot } from './save';

type Listener = (active: boolean) => void;

const LOCK = `pst-game-${saveSlot}`;
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`pst-${saveSlot}`) : null;
let release: (() => void) | null = null;

export interface TabLockHandlers {
  onAcquire(): void; // this tab became the active game tab
  onRelease(): void; // must save & stop: another tab is taking over
}

/** Try to become the active tab. Calls back with whether it succeeded immediately. */
let requested = false;
let currentState: boolean | null = null;
let stateListener: Listener = () => {};

export function acquireTabLock(h: TabLockHandlers, onStateRaw: Listener) {
  // idempotent: React StrictMode / HMR may call this twice — never compete with ourselves
  stateListener = onStateRaw;
  if (requested) {
    if (currentState !== null) onStateRaw(currentState);
    return;
  }
  requested = true;
  const onState: Listener = (a) => {
    currentState = a;
    stateListener(a);
  };
  if (!('locks' in navigator)) {
    // very old browser: no protection, just run
    h.onAcquire();
    onState(true);
    return;
  }
  const hold = () =>
    new Promise<void>((resolve) => {
      release = resolve;
    });

  channel?.addEventListener('message', (e) => {
    if (e.data === 'takeover' && release) {
      h.onRelease();
      onState(false);
      const r = release;
      release = null;
      r();
    }
  });

  navigator.locks
    .request(LOCK, { ifAvailable: true }, async (lock) => {
      if (!lock) {
        onState(false);
        return;
      }
      h.onAcquire();
      onState(true);
      await hold();
    })
    .catch((err) => console.error('[tabLock] Kilit hatası:', err));
}

/** Ask the active tab to save and release, then take over here. */
export function takeOver(h: TabLockHandlers, onStateRaw: Listener) {
  if (!('locks' in navigator)) return;
  const onState: Listener = (a) => {
    currentState = a;
    onStateRaw(a);
  };
  channel?.postMessage('takeover');
  navigator.locks
    .request(LOCK, async () => {
      h.onAcquire();
      onState(true);
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    })
    .catch((err) => console.error('[tabLock] Devralma hatası:', err));
}

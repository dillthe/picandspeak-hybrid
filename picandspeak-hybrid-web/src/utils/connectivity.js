import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';

/** HMR-safe singleton — duplicate window online listeners caused parallel flushes. */
function store() {
  if (typeof window === 'undefined') {
    return {
      cachedOnline: true,
      initPromise: null,
      listeners: new Set(),
      nativeBound: false,
      windowBound: false,
    };
  }
  if (!window.__picandspeakConnectivity) {
    window.__picandspeakConnectivity = {
      cachedOnline: navigator.onLine !== false,
      initPromise: null,
      listeners: new Set(),
      nativeBound: false,
      windowBound: false,
    };
  }
  return window.__picandspeakConnectivity;
}

function notify(online) {
  store().listeners.forEach((listener) => {
    try {
      listener(online);
    } catch (err) {
      console.warn('online status listener error', err);
    }
  });
}

function setOnline(next) {
  const s = store();
  const online = Boolean(next);
  if (s.cachedOnline === online) return;
  s.cachedOnline = online;
  notify(online);
}

/** Sync snapshot used by generate + save queue. */
export function isOnline() {
  return store().cachedOnline;
}

/** Subscribe to connection changes. Returns unsubscribe. */
export function subscribeOnlineStatus(listener) {
  const s = store();
  s.listeners.add(listener);
  return () => {
    s.listeners.delete(listener);
  };
}

/**
 * Prefer Capacitor Network on native (mobile data / Wi‑Fi).
 * Fall back to browser online/offline events on web.
 */
export function initConnectivity() {
  const s = store();
  if (s.initPromise) return s.initPromise;

  s.initPromise = (async () => {
    if (typeof window === 'undefined') return s.cachedOnline;

    if (Capacitor.isNativePlatform()) {
      if (!s.nativeBound) {
        try {
          const status = await Network.getStatus();
          setOnline(status.connected);
          await Network.addListener('networkStatusChange', (status) => {
            setOnline(status.connected);
          });
          s.nativeBound = true;
        } catch (err) {
          console.warn(
            'Capacitor Network unavailable; using navigator.onLine',
            err
          );
          setOnline(navigator.onLine !== false);
          if (!s.windowBound) {
            window.addEventListener('online', () => setOnline(true));
            window.addEventListener('offline', () => setOnline(false));
            s.windowBound = true;
          }
        }
      }
      return s.cachedOnline;
    }

    setOnline(navigator.onLine !== false);
    if (!s.windowBound) {
      window.addEventListener('online', () => setOnline(true));
      window.addEventListener('offline', () => setOnline(false));
      s.windowBound = true;
    }
    return s.cachedOnline;
  })();

  return s.initPromise;
}

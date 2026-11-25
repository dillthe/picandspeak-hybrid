import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';

let cachedOnline =
  typeof navigator === 'undefined' ? true : navigator.onLine !== false;
let initPromise = null;
const listeners = new Set();

function notify(online) {
  listeners.forEach((listener) => {
    try {
      listener(online);
    } catch (err) {
      console.warn('online status listener error', err);
    }
  });
}

function setOnline(next) {
  const online = Boolean(next);
  if (cachedOnline === online) return;
  cachedOnline = online;
  notify(online);
}

/** Sync snapshot used by generate + save queue. */
export function isOnline() {
  return cachedOnline;
}

/** Subscribe to connection changes. Returns unsubscribe. */
export function subscribeOnlineStatus(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Prefer Capacitor Network on native (mobile data / Wi‑Fi).
 * Fall back to browser online/offline events on web.
 */
export function initConnectivity() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (typeof window === 'undefined') return cachedOnline;

    if (Capacitor.isNativePlatform()) {
      try {
        const status = await Network.getStatus();
        setOnline(status.connected);
        await Network.addListener('networkStatusChange', (status) => {
          setOnline(status.connected);
        });
      } catch (err) {
        console.warn('Capacitor Network unavailable; using navigator.onLine', err);
        setOnline(navigator.onLine !== false);
        window.addEventListener('online', () => setOnline(true));
        window.addEventListener('offline', () => setOnline(false));
      }
      return cachedOnline;
    }

    setOnline(navigator.onLine !== false);
    window.addEventListener('online', () => setOnline(true));
    window.addEventListener('offline', () => setOnline(false));
    return cachedOnline;
  })();

  return initPromise;
}

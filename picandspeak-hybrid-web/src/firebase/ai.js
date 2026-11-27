import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
} from 'firebase/ai';
import { app } from './app';

const ai = getAI(app, { backend: new GoogleAIBackend() });

const cloudModelName =
  import.meta.env.VITE_FIREBASE_AI_MODEL || 'gemini-3.1-flash-lite';

/** Online default — cloud only */
export const cloudVisionModel = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: {
    model: cloudModelName,
  },
});

/** Offline / airplane — on-device only (no cloud fallback) */
export const onDeviceModel = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_ON_DEVICE,
});

let deviceInitPromise = null;

/**
 * Kick off / await Gemini Nano download.
 * Offline generate should await this so the first image turn does not race the download.
 * @param {{ awaitReady?: boolean }} [options]
 * @returns {Promise<void>}
 */
export function ensureDeviceModelReady({ awaitReady = false } = {}) {
  if (!deviceInitPromise) {
    deviceInitPromise = (async () => {
      try {
        if (typeof onDeviceModel.initializeDeviceModel !== 'function') {
          return;
        }
        await onDeviceModel.initializeDeviceModel((progress) => {
          if (import.meta.env.DEV) {
            console.log(
              `On-device model download: ${Math.round(progress * 10000) / 100}%`
            );
          }
        });
      } catch (err) {
        // Allow a later retry after a failed download/init.
        deviceInitPromise = null;
        console.warn('initializeDeviceModel failed:', err);
        throw err;
      }
    })();
  }

  if (awaitReady) {
    return deviceInitPromise;
  }

  void deviceInitPromise.catch(() => {});
  return Promise.resolve();
}

/** Fire-and-forget init (warm path). */
export function kickDeviceModelInit() {
  void ensureDeviceModelReady({ awaitReady: false });
}

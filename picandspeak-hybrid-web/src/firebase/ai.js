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

let deviceInitStarted = false;

/** Kick off Nano download in the background; do not block generate. */
export function kickDeviceModelInit() {
  if (deviceInitStarted) return;
  deviceInitStarted = true;
  try {
    if (typeof onDeviceModel.initializeDeviceModel === 'function') {
      void onDeviceModel
        .initializeDeviceModel((progress) => {
          if (import.meta.env.DEV) {
            console.log(
              `On-device model download: ${Math.round(progress * 10000) / 100}%`
            );
          }
        })
        .catch((err) => {
          console.warn('initializeDeviceModel failed:', err);
        });
    }
  } catch (err) {
    console.warn('initializeDeviceModel skipped:', err);
  }
}

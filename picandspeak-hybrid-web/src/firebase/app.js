import { Capacitor } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);

const debugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN;
const useAppCheckDebug =
  Boolean(debugToken) &&
  (import.meta.env.DEV ||
    import.meta.env.VITE_FIREBASE_APPCHECK_USE_DEBUG === 'true' ||
    Capacitor.isNativePlatform());

// Must be set before initializeAppCheck (dev / Capacitor / explicit flag).
if (useAppCheckDebug) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
}

if (import.meta.env.VITE_RECAPTCHA_SITE_KEY) {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(
      import.meta.env.VITE_RECAPTCHA_SITE_KEY
    ),
    isTokenAutoRefreshEnabled: true,
  });
}

import { Capacitor } from '@capacitor/core';

const raw = import.meta.env.VITE_API_URL;

const directApiUrl =
  typeof raw === 'string' && raw.trim().length > 0
    ? raw.trim().replace(/\/+$/, '')
    : 'https://picandspeak-hybrid.onrender.com/api';

/**
 * Browser/PWA: same-origin /api so HttpOnly refresh cookies survive reload
 * (Vite dev proxy + Vercel rewrite). Native app: direct API URL (no web proxy).
 */
export const API_BASE_URL = Capacitor.isNativePlatform() ? directApiUrl : '/api';

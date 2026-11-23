/**
 * Access token in memory only (not visible in DevTools Local Storage).
 * Refresh token is stored in an HttpOnly cookie set by the API.
 */
const LEGACY_KEYS = [
  'picandspeak_access_token',
  'picandspeak_refresh_token',
  'token',
];

let accessToken = null;

function clearLegacyStorage() {
  try {
    if (typeof localStorage === 'undefined') return;
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    /* ignore */
  }
}

clearLegacyStorage();

/**
 * @returns {Promise<string|null>}
 */
export async function getAccessToken() {
  return accessToken;
}

export async function setAccessToken(token) {
  accessToken = token || null;
}

export async function clearAll() {
  accessToken = null;
  clearLegacyStorage();
}

export async function hasSession() {
  return !!accessToken;
}

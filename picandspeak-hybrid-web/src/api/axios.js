import axios from 'axios';
import { API_BASE_URL } from './config';
import * as tokenStorage from './tokenStorage';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

function skipAuth(config) {
  const url = config.url || '';
  return (
    url.includes('/sign/login') ||
    url.includes('/sign/register') ||
    url.includes('/sign/refresh') ||
    url.includes('/sign/logout')
  );
}

function readAccessTokenFromResponse(response) {
  const { data } = response;
  const headerAccess =
    response.headers['x-auth-token'] || response.headers['X-AUTH-TOKEN'];
  return data?.accessToken || headerAccess || null;
}

api.interceptors.request.use(
  async (config) => {
    if (!skipAuth(config)) {
      const token = await tokenStorage.getAccessToken();
      if (token) {
        config.headers['X-AUTH-TOKEN'] = token;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let refreshInFlight = null;

function runRefreshOnce() {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function performRefresh() {
  const response = await api.post('/sign/refresh', {});
  const access = readAccessTokenFromResponse(response);
  if (!access) {
    throw new Error('Invalid refresh response');
  }
  await tokenStorage.setAccessToken(access);
  return access;
}

/** Restore session from HttpOnly refresh cookie (e.g. after page reload). */
export async function bootstrapSession() {
  if (await tokenStorage.getAccessToken()) {
    return true;
  }
  try {
    await runRefreshOnce();
    return true;
  } catch {
    await tokenStorage.clearAll();
    return false;
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (!original || error.response?.status !== 401) {
      return Promise.reject(error);
    }
    if (original._retry || skipAuth(original)) {
      return Promise.reject(error);
    }
    original._retry = true;
    try {
      await runRefreshOnce();
      const newToken = await tokenStorage.getAccessToken();
      original.headers['X-AUTH-TOKEN'] = newToken;
      return api.request(original);
    } catch (e) {
      await tokenStorage.clearAll();
      window.location.href = '/login';
      return Promise.reject(e);
    }
  }
);

export default api;

import api, { bootstrapSession } from './axios';
import * as tokenStorage from './tokenStorage';
import { makeClientError } from '../utils/errorMessages';

/**
 * Sign up
 * @param {Object} signUpData - { email, password, name }
 * @returns {Promise<string>}
 */
export const signUp = async (signUpData) => {
  const response = await api.post('/sign/register', signUpData);
  return response.data;
};

/**
 * Sign in
 * @param {Object} loginData - { email, password }
 */
export const login = async (loginData) => {
  const response = await api.post('/sign/login', loginData);
  const headerAccess =
    response.headers['x-auth-token'] || response.headers['X-AUTH-TOKEN'];
  const access = response.data?.accessToken || headerAccess;
  if (!access) {
    throw makeClientError('AUTH_TOKEN_MISSING');
  }
  await tokenStorage.setAccessToken(access);
  return response.data;
};

/**
 * 로그아웃 (서버에서 리프레시 쿠키 폐기 후 로컬 삭제)
 */
export const logout = async () => {
  try {
    await api.post('/sign/logout', {});
  } catch {
    /* still clear local */
  }
  await tokenStorage.clearAll();
};

/**
 * 계정 삭제 (대화·세션 포함 hard delete 후 로컬 토큰 정리)
 */
export const deleteAccount = async () => {
  try {
    await api.delete('/sign/account');
  } finally {
    await tokenStorage.clearAll();
  }
};

/**
 * HttpOnly refresh 쿠키로 세션 복구 시도
 * @returns {Promise<boolean>}
 */
export const hasSession = () => bootstrapSession();

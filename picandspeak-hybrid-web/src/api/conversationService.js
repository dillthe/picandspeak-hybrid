import api from './axios';
import {
  createConversationHybrid,
  addExchangeHybrid,
} from './conversationHybrid';
import {
  attachSaveQueueOnlineListener,
  flushSaveQueue,
  getPendingExchangesForConversation,
  getPendingLocalCreates,
} from './saveQueue';
import {
  appendExchangeToCache,
  cacheConversationList,
  cacheFullConversation,
  getCachedConversationList,
  getCachedFullConversation,
  removeCachedConversation,
  touchListItem,
} from './conversationCache';
import { isOnline } from '../utils/connectivity';
import { makeClientError } from '../utils/errorMessages';

/**
 * Start a new conversation from an image (generate → UI → background save).
 */
export const createConversationFromImage = async (file, prompt, level, explanationLang) => {
  return createConversationHybrid({
    file,
    prompt,
    level,
    explanationLang,
  });
};

function shouldFallbackToCache(err) {
  const status = err?.response?.status;
  if (status === 401 || status === 403 || status === 404) return false;
  if (status != null && status >= 400 && status < 500) return false;
  // Network / timeout (no response) or 5xx
  if (!err?.response) return true;
  return status >= 500;
}

function toAiResponseStored(aiResponse) {
  if (aiResponse == null) return '';
  if (typeof aiResponse === 'string') return aiResponse;
  try {
    return JSON.stringify(aiResponse);
  } catch {
    return aiResponse?.response || '';
  }
}

function pendingItemToExchange(item) {
  const payload = item?.payload || {};
  return {
    exchange_id: item.id || `queued-${Date.now()}`,
    user_message: payload.userMessage || 'Describe this picture',
    ai_response: toAiResponseStored(payload.aiResponse),
    had_image: Boolean(payload.hadImage),
    created_at: new Date().toISOString(),
    _pending: true,
  };
}

/** Overlay save-queue exchanges onto a cached/server full conversation. */
export function mergePendingExchanges(full, conversationId) {
  if (!full || !conversationId) return full;
  const pending = getPendingExchangesForConversation(conversationId);
  if (!pending.length) return full;

  const history = Array.isArray(full.history) ? [...full.history] : [];
  const existingIds = new Set(
    history.map((ex) => ex.exchange_id || ex.exchangeId).filter(Boolean)
  );

  for (const item of pending) {
    const exchange = pendingItemToExchange(item);
    if (existingIds.has(exchange.exchange_id)) continue;
    // Avoid duping by identical user+ai if queue id differs after remount
    const dup = history.some(
      (ex) =>
        ex.user_message === exchange.user_message &&
        ex.ai_response === exchange.ai_response
    );
    if (dup) continue;
    history.push(exchange);
    existingIds.add(exchange.exchange_id);
  }

  return {
    ...full,
    history,
    _fromCache: Boolean(full._fromCache),
  };
}

function mergeListWithPendingLocals(list) {
  const base = Array.isArray(list) ? [...list] : [];
  const ids = new Set(base.map((c) => c.id).filter(Boolean));
  const pending = getPendingLocalCreates();
  for (const local of pending) {
    if (!local?.id || ids.has(local.id)) continue;
    base.unshift(local);
    ids.add(local.id);
  }
  return base;
}

function readListFromCacheOrThrow() {
  const cached = mergeListWithPendingLocals(getCachedConversationList());
  if (cached.length > 0) {
    return cached.map((item) => ({ ...item, _fromCache: true }));
  }
  throw makeClientError('OFFLINE_NO_CACHE');
}

function readFullFromCacheOrThrow(conversationId) {
  const cached = getCachedFullConversation(conversationId);
  if (cached) {
    return mergePendingExchanges({ ...cached, _fromCache: true }, conversationId);
  }
  throw makeClientError('OFFLINE_NO_CACHE');
}

export const getConversationList = async () => {
  if (!isOnline()) {
    return readListFromCacheOrThrow();
  }

  try {
    const response = await api.get('/conversations');
    const data = response.data;
    cacheConversationList(data);
    return mergeListWithPendingLocals(
      (data || []).map((item) => ({
        id: item.id,
        title: item.title,
        lastUpdatedAt: item.lastUpdatedAt,
      }))
    );
  } catch (err) {
    if (shouldFallbackToCache(err)) {
      try {
        return readListFromCacheOrThrow();
      } catch {
        throw err;
      }
    }
    throw err;
  }
};

export const getFullConversation = async (conversationId) => {
  if (!conversationId) {
    throw makeClientError('OFFLINE_NO_CACHE');
  }

  if (String(conversationId).startsWith('local-')) {
    return readFullFromCacheOrThrow(conversationId);
  }

  if (!isOnline()) {
    return readFullFromCacheOrThrow(conversationId);
  }

  try {
    const response = await api.get(`/conversations/${conversationId}/full`);
    const data = response.data;
    cacheFullConversation(data);
    return mergePendingExchanges(data, conversationId);
  } catch (err) {
    if (shouldFallbackToCache(err)) {
      try {
        return readFullFromCacheOrThrow(conversationId);
      } catch {
        throw err;
      }
    }
    throw err;
  }
};

/**
 * Add an exchange (generate → UI → background save).
 */
export const addExchangeToConversation = async (
  conversationId,
  file,
  prompt,
  level,
  explanationLang,
  history
) => {
  return addExchangeHybrid({
    conversationId,
    file,
    prompt,
    level,
    explanationLang,
    history,
  });
};

export const deleteConversation = async (conversationId) => {
  const response = await api.delete(`/conversations/${conversationId}`);
  removeCachedConversation(conversationId);
  return response.data;
};

/** Remember local create/follow-up so offline switch-back keeps history. */
export function rememberConversationLocally(full, { listTitle } = {}) {
  if (!full) return;
  cacheFullConversation(full);
  const id = full.conversation_id || full.conversationId;
  if (id) {
    touchListItem(id, {
      title: listTitle || full.title,
      lastUpdatedAt: new Date().toISOString(),
    });
  }
}

export function rememberExchangeLocally(conversationId, exchange) {
  if (!conversationId || !exchange) return;
  appendExchangeToCache(conversationId, exchange);
  touchListItem(conversationId, { lastUpdatedAt: new Date().toISOString() });
}

export { attachSaveQueueOnlineListener, flushSaveQueue };

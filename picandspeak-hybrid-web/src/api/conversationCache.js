/**
 * Best-effort local cache for conversation list + full history (offline browse / follow-up).
 * Failures (quota, private mode) must never break the main flow.
 */

const LIST_KEY = 'picandspeak_conv_list_v1';
const FULL_PREFIX = 'picandspeak_conv_full_v1:';
const INDEX_KEY = 'picandspeak_conv_full_index_v1';
const MAX_FULL = 30;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    if (err?.name === 'QuotaExceededError' || err?.code === 22) {
      pruneOldestFull(5);
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function conversationIdOf(item) {
  if (!item || typeof item !== 'object') return null;
  return item.id || item.conversation_id || item.conversationId || null;
}

function normalizeListItem(item) {
  const id = conversationIdOf(item);
  if (!id) return null;
  const lastUpdatedAt =
    item.lastUpdatedAt ||
    item.last_updated_at ||
    (item.lastUpdateTime
      ? new Date(item.lastUpdateTime).toISOString()
      : null);
  return {
    id,
    title: (item.title && String(item.title).trim()) || `Conversation ${String(id).slice(0, 8)}...`,
    lastUpdatedAt: lastUpdatedAt || null,
  };
}

function normalizeFull(data) {
  if (!data || typeof data !== 'object') return null;
  const id = conversationIdOf(data);
  if (!id) return null;
  return {
    ...data,
    conversation_id: id,
    history: Array.isArray(data.history) ? data.history : [],
  };
}

function readIndex() {
  const index = readJson(INDEX_KEY, []);
  return Array.isArray(index) ? index.filter(Boolean) : [];
}

function writeIndex(ids) {
  writeJson(INDEX_KEY, ids);
}

function pruneOldestFull(count = 1) {
  const index = readIndex();
  const toRemove = index.slice(-Math.max(1, count));
  const keep = index.slice(0, Math.max(0, index.length - toRemove.length));
  toRemove.forEach((id) => removeKey(FULL_PREFIX + id));
  writeIndex(keep);
}

function touchIndex(id) {
  if (!id) return;
  const next = [id, ...readIndex().filter((x) => x !== id)];
  while (next.length > MAX_FULL) {
    const dropped = next.pop();
    if (dropped) removeKey(FULL_PREFIX + dropped);
  }
  writeIndex(next);
}

export function cacheConversationList(list) {
  const normalized = (Array.isArray(list) ? list : [])
    .map(normalizeListItem)
    .filter(Boolean);
  writeJson(LIST_KEY, normalized);
  return normalized;
}

export function getCachedConversationList() {
  const raw = readJson(LIST_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeListItem).filter(Boolean);
}

export function cacheFullConversation(data) {
  const normalized = normalizeFull(data);
  if (!normalized) return false;
  const ok = writeJson(FULL_PREFIX + normalized.conversation_id, normalized);
  if (ok) touchIndex(normalized.conversation_id);
  return ok;
}

export function getCachedFullConversation(id) {
  if (!id) return null;
  const raw = readJson(FULL_PREFIX + id, null);
  return normalizeFull(raw);
}

export function appendExchangeToCache(conversationId, exchange) {
  if (!conversationId || !exchange) return false;
  const full = getCachedFullConversation(conversationId);
  if (!full) return false;
  const exchangeId =
    exchange.exchange_id || exchange.exchangeId || null;
  const history = Array.isArray(full.history) ? [...full.history] : [];
  if (
    exchangeId &&
    history.some(
      (ex) => (ex.exchange_id || ex.exchangeId) === exchangeId
    )
  ) {
    return cacheFullConversation({
      ...full,
      last_exchange: [exchange],
    });
  }
  history.push(exchange);
  return cacheFullConversation({
    ...full,
    history,
    last_exchange: [exchange],
  });
}

export function touchListItem(id, { title, lastUpdatedAt } = {}) {
  if (!id) return;
  const list = getCachedConversationList();
  const existing = list.find((c) => c.id === id);
  const nextItem = {
    id,
    title:
      (title && String(title).trim()) ||
      existing?.title ||
      `Conversation ${String(id).slice(0, 8)}...`,
    lastUpdatedAt:
      lastUpdatedAt || existing?.lastUpdatedAt || new Date().toISOString(),
  };
  const rest = list.filter((c) => c.id !== id);
  cacheConversationList([nextItem, ...rest]);
}

export function removeCachedConversation(id) {
  if (!id) return;
  removeKey(FULL_PREFIX + id);
  writeIndex(readIndex().filter((x) => x !== id));
  const list = getCachedConversationList().filter(
    (c) => (c.id || c.conversation_id || c.conversationId) !== id
  );
  cacheConversationList(list);
}

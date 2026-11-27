const MAP_KEY = 'picandspeak_temp_conv_map_v1';
const RESOLVED_EVENT = 'picandspeak:conversation-resolved';

const resolved = new Map(); // tempId -> realId
const waiters = new Map(); // tempId -> { promise, resolve }

function readPersistedMap() {
  try {
    const raw = localStorage.getItem(MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePersistedMap(map) {
  try {
    localStorage.setItem(MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore quota / private mode
  }
}

function hydrateFromStorage() {
  const map = readPersistedMap();
  Object.entries(map).forEach(([tempId, realId]) => {
    if (tempId && realId && !resolved.has(tempId)) {
      resolved.set(tempId, realId);
    }
  });
}

hydrateFromStorage();

export function registerTempConversation(tempId) {
  if (!tempId || resolved.has(tempId) || waiters.has(tempId)) {
    return waiters.get(tempId)?.promise || Promise.resolve(resolved.get(tempId));
  }
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  waiters.set(tempId, { promise, resolve });
  return promise;
}

export function resolveTempConversation(tempId, realId) {
  if (!tempId || !realId) return;
  resolved.set(tempId, realId);

  const persisted = readPersistedMap();
  persisted[tempId] = realId;
  writePersistedMap(persisted);

  const waiter = waiters.get(tempId);
  if (waiter) {
    waiter.resolve(realId);
    waiters.delete(tempId);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(RESOLVED_EVENT, {
        detail: { tempId, realId },
      })
    );
  }
}

/** Sync lookup — never waits. Keeps local- ids so the save queue can remap on flush. */
export function peekServerConversationId(conversationId) {
  if (!conversationId) return conversationId;
  if (!String(conversationId).startsWith('local-')) {
    return conversationId;
  }
  if (resolved.has(conversationId)) {
    return resolved.get(conversationId);
  }
  hydrateFromStorage();
  return resolved.get(conversationId) || conversationId;
}

export async function toServerConversationId(conversationId) {
  if (!conversationId) return conversationId;
  if (!String(conversationId).startsWith('local-')) {
    return conversationId;
  }
  if (resolved.has(conversationId)) {
    return resolved.get(conversationId);
  }
  hydrateFromStorage();
  if (resolved.has(conversationId)) {
    return resolved.get(conversationId);
  }
  if (waiters.has(conversationId)) {
    return waiters.get(conversationId).promise;
  }
  return registerTempConversation(conversationId);
}

export function subscribeConversationResolved(listener) {
  if (typeof window === 'undefined') return () => {};
  const handler = (event) => {
    const { tempId, realId } = event.detail || {};
    if (tempId && realId) listener(tempId, realId);
  };
  window.addEventListener(RESOLVED_EVENT, handler);
  return () => window.removeEventListener(RESOLVED_EVENT, handler);
}

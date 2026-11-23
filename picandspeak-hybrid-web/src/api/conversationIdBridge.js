const resolved = new Map(); // tempId -> realId
const waiters = new Map(); // tempId -> { promise, resolve }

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
  const waiter = waiters.get(tempId);
  if (waiter) {
    waiter.resolve(realId);
    waiters.delete(tempId);
  }
}

export async function toServerConversationId(conversationId) {
  if (!conversationId) return conversationId;
  if (!String(conversationId).startsWith('local-')) {
    return conversationId;
  }
  if (resolved.has(conversationId)) {
    return resolved.get(conversationId);
  }
  if (waiters.has(conversationId)) {
    return waiters.get(conversationId).promise;
  }
  return registerTempConversation(conversationId);
}

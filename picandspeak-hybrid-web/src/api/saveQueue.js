import api from './axios';
import {
  initConnectivity,
  isOnline,
  subscribeOnlineStatus,
} from '../utils/connectivity';
import {
  peekServerConversationId,
  resolveTempConversation,
} from './conversationIdBridge';
import { normalizeAiResponse } from '../services/hybridGenerate';

const QUEUE_KEY = 'picandspeak_save_queue_v1';
/** Survive Vite HMR / duplicate module instances so flush runs once. */
const FLUSH_LOCK = '__picandspeak_save_queue_flushing__';
const ONLINE_ATTACHED = '__picandspeak_save_queue_online_attached__';
const FLUSH_LISTENERS = '__picandspeak_save_queue_flush_listeners__';

function flushListeners() {
  if (typeof window === 'undefined') return new Set();
  if (!window[FLUSH_LISTENERS]) {
    window[FLUSH_LISTENERS] = new Set();
  }
  return window[FLUSH_LISTENERS];
}

function notifyFlushCompleted(completed) {
  flushListeners().forEach((listener) => {
    try {
      listener(completed);
    } catch (err) {
      console.warn('save queue flush listener error', err);
    }
  });
}

/** Subscribe to flush completion (after create + exchanges). Returns unsubscribe. */
export function subscribeSaveQueueFlushed(listener) {
  const set = flushListeners();
  set.add(listener);
  return () => set.delete(listener);
}

export function getSaveQueueLength() {
  return readQueue().length;
}

/**
 * Pending exchanges for a conversation (server id or local-*).
 * Also matches items still keyed by temp id when bridge already mapped to realId.
 */
export function getPendingExchangesForConversation(conversationId) {
  if (!conversationId) return [];
  const queue = readQueue();
  return queue.filter((item) => {
    if (item?.kind !== 'exchange') return false;
    const queuedId = item.conversationId;
    if (!queuedId) return false;
    if (queuedId === conversationId) return true;
    const mapped = peekServerConversationId(queuedId);
    return mapped === conversationId;
  });
}

/** Offline creates not yet flushed — for merging into the sidebar list. */
export function getPendingLocalCreates() {
  const queue = readQueue();
  const seen = new Set();
  const out = [];
  for (const item of queue) {
    if (item?.kind !== 'create' || !item.tempConversationId) continue;
    const tempId = item.tempConversationId;
    if (seen.has(tempId)) continue;
    const mapped = peekServerConversationId(tempId);
    if (mapped && mapped !== tempId) continue;
    seen.add(tempId);
    const title =
      item.payload?.aiResponse?.title ||
      item.payload?.aiResponse?.response ||
      'New conversation';
    out.push({
      id: tempId,
      title: typeof title === 'string' ? title : 'New conversation',
      lastUpdatedAt: null,
    });
  }
  return out;
}

function readQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

function isFlushing() {
  return typeof window !== 'undefined' && Boolean(window[FLUSH_LOCK]);
}

/** True while flushSaveQueue is running (shared across HMR instances). */
export function isFlushingSaveQueue() {
  return isFlushing();
}

function setFlushing(value) {
  if (typeof window !== 'undefined') {
    window[FLUSH_LOCK] = Boolean(value);
  }
}

/**
 * @typedef {{
 *   id: string,
 *   kind: 'create' | 'exchange',
 *   conversationId?: string | null,
 *   tempConversationId?: string | null,
 *   payload: {
 *     userMessage?: string | null,
 *     aiResponse: object,
 *     hadImage: boolean,
 *     inferenceSource?: string | null
 *   }
 * }} SaveQueueItem
 */

/**
 * @param {SaveQueueItem} item
 */
export function enqueueSave(item) {
  const queue = readQueue();
  // One create per offline conversation — duplicates would open multiple server threads.
  if (
    item.kind === 'create' &&
    item.tempConversationId &&
    queue.some(
      (q) =>
        q.kind === 'create' && q.tempConversationId === item.tempConversationId
    )
  ) {
    return;
  }
  queue.push(item);
  writeQueue(queue);
}

function normalizePayload(payload) {
  if (!payload || typeof payload !== 'object') return payload;
  return {
    ...payload,
    aiResponse: normalizeAiResponse(payload.aiResponse),
  };
}

function isLocalConversationId(id) {
  return Boolean(id && String(id).startsWith('local-'));
}

async function postSave(item) {
  const payload = normalizePayload(item.payload);
  if (item.kind === 'create') {
    const response = await api.post('/conversations', payload);
    return response.data;
  }
  const conversationId = peekServerConversationId(item.conversationId);
  if (isLocalConversationId(conversationId)) {
    const err = new Error(
      `Cannot save exchange until create flushes (still ${conversationId})`
    );
    err.code = 'LOCAL_CONVERSATION_UNRESOLVED';
    throw err;
  }
  const response = await api.post(
    `/conversations/${conversationId}/exchanges`,
    payload
  );
  return response.data;
}

/** Errors that will not succeed on retry — drop item and continue flush. */
function isNonRetryableSaveError(err) {
  const status = err?.response?.status;
  const code = err?.response?.data?.code || err?.code;
  if (
    code === 'IMAGE_USAGE_LIMIT' ||
    code === 'USAGE_LIMIT' ||
    code === 'NOT_FOUND'
  ) {
    return true;
  }
  return status === 400 || status === 404 || status === 409 || status === 429;
}

function remapExchangesToRealId(queue, tempId, realId) {
  if (!tempId || !realId) return queue;
  return queue.map((q) =>
    q.kind === 'exchange' && q.conversationId === tempId
      ? { ...q, conversationId: realId }
      : q
  );
}

/**
 * If an exchange still has a local-* id, either remap, promote its create to the
 * front, or drop the orphan. Returns { queue, skipPost }.
 */
function resolveLocalExchangeHead(queue) {
  const item = queue[0];
  if (item?.kind !== 'exchange' || !isLocalConversationId(item.conversationId)) {
    return { queue, skipPost: false };
  }

  const mapped = peekServerConversationId(item.conversationId);
  if (mapped && mapped !== item.conversationId) {
    item.conversationId = mapped;
    writeQueue(queue);
    return { queue, skipPost: false };
  }

  const tempId = item.conversationId;
  const createIdx = queue.findIndex(
    (q) => q.kind === 'create' && q.tempConversationId === tempId
  );

  if (createIdx > 0) {
    const next = queue.slice();
    const [createItem] = next.splice(createIdx, 1);
    next.unshift(createItem);
    writeQueue(next);
    return { queue: next, skipPost: true };
  }

  console.warn(
    'Dropping orphan exchange with unresolved local conversation id',
    item.id,
    tempId
  );
  const next = queue.slice(1);
  writeQueue(next);
  return { queue: next, skipPost: true };
}

function dropCreateAndDependentExchanges(queue, createItem) {
  const tempId = createItem.tempConversationId;
  return queue.slice(1).filter(
    (q) =>
      !(tempId && q.kind === 'exchange' && q.conversationId === tempId)
  );
}

/**
 * Create already has a server id (e.g. prior flush) — do not POST /conversations again.
 */
function skipDuplicateCreateIfResolved(queue, item) {
  if (item.kind !== 'create' || !item.tempConversationId) {
    return { queue, skipPost: false };
  }
  const existing = peekServerConversationId(item.tempConversationId);
  if (!existing || existing === item.tempConversationId) {
    return { queue, skipPost: false };
  }
  console.warn(
    'Skipping duplicate create; temp already mapped to',
    existing,
    item.tempConversationId
  );
  let next = remapExchangesToRealId(queue, item.tempConversationId, existing);
  next = next.slice(1);
  writeQueue(next);
  return { queue: next, skipPost: true };
}

/**
 * Flush queued saves when online. One create per temp id, then exchanges under that UUID.
 * @returns {Promise<Array<{ queueId: string, kind: string, data: object }>>}
 */
export async function flushSaveQueue() {
  if (!isOnline() || isFlushing()) return [];
  setFlushing(true);
  const completed = [];
  try {
    let queue = readQueue();
    while (queue.length > 0) {
      if (!isOnline()) break;

      const resolvedHead = resolveLocalExchangeHead(queue);
      queue = resolvedHead.queue;
      if (resolvedHead.skipPost) continue;
      if (queue.length === 0) break;

      const dup = skipDuplicateCreateIfResolved(queue, queue[0]);
      queue = dup.queue;
      if (dup.skipPost) continue;
      if (queue.length === 0) break;

      const item = queue[0];
      try {
        const data = await postSave(item);
        if (item.kind === 'create') {
          const realId = data?.conversation_id || data?.conversationId;
          if (item.tempConversationId && realId) {
            resolveTempConversation(item.tempConversationId, realId);
            queue = remapExchangesToRealId(
              queue,
              item.tempConversationId,
              realId
            );
          }
        }
        completed.push({ queueId: item.id, kind: item.kind, data });
        queue = queue.slice(1);
        writeQueue(queue);
      } catch (err) {
        if (isNonRetryableSaveError(err)) {
          const code = err?.response?.data?.code || err?.response?.status;
          console.warn(
            'Dropping non-retryable save queue item',
            item.id,
            code
          );
          queue =
            item.kind === 'create'
              ? dropCreateAndDependentExchanges(queue, item)
              : queue.slice(1);
          writeQueue(queue);
          continue;
        }
        console.warn('Save queue item failed; will retry later.', item.id, err);
        break;
      }
    }
  } finally {
    setFlushing(false);
  }
  if (completed.length > 0) {
    notifyFlushCompleted(completed);
  }
  return completed;
}

/**
 * Save now if online; otherwise enqueue. Always returns a Promise of server summary (or null if queued).
 */
export async function saveExchangeNowOrQueue({
  kind,
  conversationId,
  payload,
  onQueued,
}) {
  const peeked =
    conversationId != null ? peekServerConversationId(conversationId) : null;
  const item = {
    id: `save-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    conversationId: peeked || conversationId || null,
    tempConversationId: payload.tempConversationId || null,
    payload: {
      userMessage: payload.userMessage || null,
      aiResponse: payload.aiResponse,
      hadImage: Boolean(payload.hadImage),
      inferenceSource: payload.inferenceSource || null,
    },
  };

  if (!isOnline()) {
    enqueueSave(item);
    onQueued?.(item);
    return null;
  }

  // Online but create has not flushed yet — queue follow-up until local-* remaps.
  if (kind === 'exchange' && isLocalConversationId(item.conversationId)) {
    enqueueSave(item);
    onQueued?.(item);
    void flushSaveQueue();
    return null;
  }

  try {
    return await postSave(item);
  } catch (err) {
    if (isNonRetryableSaveError(err)) {
      console.warn(
        'Immediate save rejected (non-retryable); not queued.',
        err?.response?.data?.code || err?.response?.status
      );
      return null;
    }
    console.warn('Immediate save failed; queued for retry.', err);
    enqueueSave(item);
    onQueued?.(item);
    return null;
  }
}

export function attachSaveQueueOnlineListener(onFlushed) {
  if (typeof window === 'undefined') return;
  // window flag so HMR does not stack multiple online listeners
  if (window[ONLINE_ATTACHED]) return;
  window[ONLINE_ATTACHED] = true;

  const tryFlush = () => {
    void flushSaveQueue()
      .then((completed) => {
        // notifyFlushCompleted already ran inside flushSaveQueue
        if (completed.length > 0) {
          onFlushed?.(completed);
        }
      })
      .catch((err) => console.warn('flushSaveQueue error', err));
  };

  void initConnectivity().then(() => {
    if (isOnline()) tryFlush();
  });

  subscribeOnlineStatus((online) => {
    if (online) tryFlush();
  });

  tryFlush();
}

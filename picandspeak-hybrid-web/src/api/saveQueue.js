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

/**
 * @typedef {{
 *   id: string,
 *   kind: 'create' | 'exchange',
 *   conversationId?: string | null,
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

async function postSave(item) {
  const payload = normalizePayload(item.payload);
  if (item.kind === 'create') {
    const response = await api.post('/conversations', payload);
    return response.data;
  }
  const conversationId = peekServerConversationId(item.conversationId);
  const response = await api.post(
    `/conversations/${conversationId}/exchanges`,
    payload
  );
  return response.data;
}

let flushing = false;

/**
 * Flush queued saves when online. Returns results for create items (real conversation ids).
 * @returns {Promise<Array<{ queueId: string, kind: string, data: object }>>}
 */
export async function flushSaveQueue() {
  if (!isOnline() || flushing) return [];
  flushing = true;
  const completed = [];
  try {
    let queue = readQueue();
    while (queue.length > 0) {
      if (!isOnline()) break;
      const item = queue[0];
      if (
        item.kind === 'exchange' &&
        item.conversationId &&
        String(item.conversationId).startsWith('local-')
      ) {
        const mapped = peekServerConversationId(item.conversationId);
        if (mapped && mapped !== item.conversationId) {
          item.conversationId = mapped;
          writeQueue(queue);
        }
      }
      try {
        const data = await postSave(item);
        if (item.kind === 'create') {
          const realId = data?.conversation_id || data?.conversationId;
          if (item.tempConversationId && realId) {
            resolveTempConversation(item.tempConversationId, realId);
            queue = queue.map((q) =>
              q.kind === 'exchange' && q.conversationId === item.tempConversationId
                ? { ...q, conversationId: realId }
                : q
            );
          }
        }
        completed.push({ queueId: item.id, kind: item.kind, data });
        queue = queue.slice(1);
        writeQueue(queue);
      } catch (err) {
        console.warn('Save queue item failed; will retry later.', item.id, err);
        break;
      }
    }
  } finally {
    flushing = false;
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
  const item = {
    id: `save-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    conversationId: conversationId || null,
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

  try {
    return await postSave(item);
  } catch (err) {
    // Network blip — queue and continue UI
    console.warn('Immediate save failed; queued for retry.', err);
    enqueueSave(item);
    onQueued?.(item);
    return null;
  }
}

let onlineListenerAttached = false;

export function attachSaveQueueOnlineListener(onFlushed) {
  if (onlineListenerAttached || typeof window === 'undefined') return;
  onlineListenerAttached = true;

  const tryFlush = () => {
    void flushSaveQueue()
      .then((completed) => {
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

  // Attempt flush on load if queue has items (web warm path)
  tryFlush();
}

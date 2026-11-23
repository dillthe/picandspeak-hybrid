import api from './axios';
import {
  createConversationHybrid,
  addExchangeHybrid,
} from './conversationHybrid';
import { attachSaveQueueOnlineListener, flushSaveQueue } from './saveQueue';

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

export const getConversationList = async () => {
  const response = await api.get('/conversations');
  return response.data;
};

export const getFullConversation = async (conversationId) => {
  const response = await api.get(`/conversations/${conversationId}/full`);
  return response.data;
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
  return response.data;
};

export { attachSaveQueueOnlineListener, flushSaveQueue };

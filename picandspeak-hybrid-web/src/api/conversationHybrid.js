import { getLang } from '../utils/language';
import { hybridGenerate } from '../services/hybridGenerate';
import { buildClientPrompt, extractLastContext } from '../ai/buildPrompt';
import { DEFAULT_PROMPT_LEVEL } from '../constants/promptLevels';
import { buildChatUserMessage } from '../utils/chatUserMessage';
import { saveExchangeNowOrQueue } from './saveQueue';
import {
  registerTempConversation,
  resolveTempConversation,
  peekServerConversationId,
} from './conversationIdBridge';

function toStoredAiResponse(aiResponse) {
  try {
    return JSON.stringify(aiResponse);
  } catch {
    return aiResponse?.response || '';
  }
}

function buildLocalExchange({ userMessage, aiResponse, hadImage }) {
  return {
    exchange_id: `local-${Date.now()}`,
    user_message: userMessage || 'Describe this picture',
    ai_response: toStoredAiResponse(aiResponse),
    had_image: Boolean(hadImage),
    created_at: new Date().toISOString(),
  };
}

function realConversationIdFromSave(saved) {
  if (!saved) return null;
  return saved.conversation_id || saved.conversationId || null;
}

/** On-device often echoes scene context + new line; keep only the last sentence. */
function keepLastLineOnly(aiResponse) {
  const lines = aiResponse?.lines;
  if (!Array.isArray(lines) || lines.length <= 1) return aiResponse;
  return { ...aiResponse, lines: [lines[lines.length - 1]] };
}

/**
 * Generate first, return UI payload immediately, save in background (or queue offline).
 */
export const createConversationHybrid = async ({
  file,
  prompt,
  level,
  explanationLang,
}) => {
  const hadImage = Boolean(file);
  const userMessage = buildChatUserMessage({ prompt, hasImage: hadImage });

  const finalPrompt = buildClientPrompt({
    level: level || DEFAULT_PROMPT_LEVEL,
    userPrompt: prompt,
    explanationLang: explanationLang || getLang(),
    hasImage: hadImage,
  });

  const { aiResponse, inferenceSource } = await hybridGenerate({
    finalPrompt,
    imageFile: file || null,
  });

  const localExchange = buildLocalExchange({
    userMessage,
    aiResponse,
    hadImage,
  });
  const tempConversationId = `local-${
    globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`
  }`;

  registerTempConversation(tempConversationId);

  const savePromise = saveExchangeNowOrQueue({
    kind: 'create',
    payload: {
      userMessage,
      aiResponse,
      hadImage,
      inferenceSource,
      tempConversationId,
    },
  }).then((saved) => {
    const realId = realConversationIdFromSave(saved);
    if (realId) {
      resolveTempConversation(tempConversationId, realId);
    }
    return saved;
  });

  return {
    conversation_id: tempConversationId,
    title: aiResponse.title || 'New conversation',
    last_exchange: [localExchange],
    history: [localExchange],
    inference_source: inferenceSource,
    pending_save: true,
    savePromise,
  };
};

/**
 * Generate exchange, return UI payload immediately, save in background (or queue offline).
 */
export const addExchangeHybrid = async ({
  conversationId,
  file,
  prompt,
  level,
  explanationLang,
  history,
}) => {
  const hadImage = Boolean(file);
  const userMessage = buildChatUserMessage({ prompt, hasImage: hadImage });

  const lastContext = hadImage ? '' : extractLastContext(history);
  const finalPrompt = buildClientPrompt({
    level: level || DEFAULT_PROMPT_LEVEL,
    userPrompt: prompt,
    explanationLang: explanationLang || getLang(),
    lastContext,
    hasImage: hadImage,
  });

  const generated = await hybridGenerate({
    finalPrompt,
    imageFile: file || null,
  });
  const inferenceSource = generated.inferenceSource;
  const aiResponse =
    inferenceSource === 'ON_DEVICE'
      ? keepLastLineOnly(generated.aiResponse)
      : generated.aiResponse;

  const localExchange = buildLocalExchange({
    userMessage,
    aiResponse,
    hadImage,
  });

  // Do not await temp→real resolution here — that blocked offline follow-ups
  // from entering the save queue until create flushed (and lost them on reload).
  const savePromise = saveExchangeNowOrQueue({
    kind: 'exchange',
    conversationId: peekServerConversationId(conversationId),
    payload: {
      userMessage,
      aiResponse,
      hadImage,
      inferenceSource,
    },
  });

  return {
    conversation_id: conversationId,
    last_exchange: [localExchange],
    inference_source: inferenceSource,
    pending_save: true,
    savePromise,
  };
};

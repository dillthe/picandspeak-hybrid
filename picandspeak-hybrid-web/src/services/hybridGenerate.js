import {
  cloudVisionModel,
  onDeviceModel,
  ensureDeviceModelReady,
  kickDeviceModelInit,
} from '../firebase/ai';
import { isOnline } from '../utils/connectivity';
import { prepareImageForInference } from '../utils/imageCompression';
import { makeClientError } from '../utils/errorMessages';

export { isOnline };

function stripMarkdownFences(text) {
  if (!text) return '';
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

/**
 * On-device Nano often returns lines as plain strings instead of {en,ko} objects.
 * Normalize so server SaveExchangeRequest / AiResponseDTO$Line can deserialize.
 */
export function normalizeAiResponse(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { title: '', lines: [], response: undefined };
  }

  const rawLines = Array.isArray(parsed.lines) ? parsed.lines : [];
  const lines = rawLines
    .map((line) => {
      if (typeof line === 'string') {
        const en = line.trim();
        return en ? { en } : null;
      }
      if (line && typeof line === 'object') {
        const en = typeof line.en === 'string' ? line.en.trim() : '';
        const ko = typeof line.ko === 'string' ? line.ko.trim() : '';
        if (!en && !ko) return null;
        return ko ? { en, ko } : { en };
      }
      return null;
    })
    .filter(Boolean);

  const title = typeof parsed.title === 'string' ? parsed.title : '';
  const response =
    typeof parsed.response === 'string' ? parsed.response : undefined;

  return { title, lines, response };
}

function parseAiJson(rawText) {
  const cleaned = stripMarkdownFences(rawText);
  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI response was not a JSON object');
  }
  return normalizeAiResponse(parsed);
}

async function fileToInlineData(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  return {
    inlineData: {
      mimeType: file.type || 'image/jpeg',
      data: base64,
    },
  };
}

function resolveInferenceSource(result, usedCloud) {
  const sourceFromSdk = result?.response?.inferenceSource;
  if (typeof sourceFromSdk === 'string') {
    const normalized = sourceFromSdk.toUpperCase().replace('-', '_');
    if (normalized.includes('ON_DEVICE')) {
      return 'ON_DEVICE';
    }
    return 'IN_CLOUD';
  }
  return usedCloud ? 'IN_CLOUD' : 'ON_DEVICE';
}

function mapOnDeviceFailure(err, hasImage) {
  const message = String(err?.message || err || '');
  const lower = message.toLowerCase();

  if (
    /download|initializ|not available|unavailable|not ready|not downloaded/.test(
      lower
    )
  ) {
    return makeClientError('ON_DEVICE_MODEL_NOT_READY');
  }

  if (
    hasImage &&
    /multimodal|vision|modality|unsupported|not support|prompt-api|inline.?data|image/.test(
      lower
    )
  ) {
    return makeClientError('ON_DEVICE_IMAGE_UNSUPPORTED');
  }

  // Offline photo create most often fails because multimodal Nano is not enabled.
  if (hasImage) {
    return makeClientError('ON_DEVICE_IMAGE_UNSUPPORTED');
  }

  const wrapped = makeClientError('ON_DEVICE_GENERATION_FAILED');
  wrapped.cause = err;
  wrapped.message = `${wrapped.message} ${message}`.trim();
  return wrapped;
}

/**
 * Online → ALWAYS cloud. Offline/airplane → ALWAYS on-device (including first image turn).
 * Uses shared connectivity (Capacitor Network on native, navigator.onLine on web).
 */
export async function hybridGenerate({ finalPrompt, imageFile }) {
  const online = isOnline();
  const useCloud = online;
  const hasImage = Boolean(imageFile);

  if (!useCloud) {
    try {
      // Offline image turns need the model present before generateContent.
      await ensureDeviceModelReady({ awaitReady: true });
    } catch (err) {
      throw mapOnDeviceFailure(err, hasImage);
    }
  } else {
    kickDeviceModelInit();
  }

  const parts = [finalPrompt];
  if (hasImage) {
    const prepared = await prepareImageForInference(imageFile, {
      forOnDevice: !useCloud,
    });
    parts.push(await fileToInlineData(prepared));
  }

  const model = useCloud ? cloudVisionModel : onDeviceModel;

  try {
    const result = await model.generateContent(parts);
    const rawText = result?.response?.text?.() ?? '';
    const aiResponse = parseAiJson(rawText);
    const inferenceSource = resolveInferenceSource(result, useCloud);
    return { aiResponse, inferenceSource };
  } catch (err) {
    if (!useCloud) {
      throw mapOnDeviceFailure(err, hasImage);
    }
    throw err;
  }
}

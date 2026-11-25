import {
  cloudVisionModel,
  onDeviceModel,
  kickDeviceModelInit,
} from '../firebase/ai';
import { isOnline } from '../utils/connectivity';

export { isOnline };

function stripMarkdownFences(text) {
  if (!text) return '';
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

function parseAiJson(rawText) {
  const cleaned = stripMarkdownFences(rawText);
  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI response was not a JSON object');
  }
  return {
    title: parsed.title || '',
    lines: Array.isArray(parsed.lines) ? parsed.lines : [],
    response: parsed.response || undefined,
  };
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

/**
 * Online → ALWAYS cloud. Offline/airplane → ALWAYS on-device (including first image turn).
 * Uses shared connectivity (Capacitor Network on native, navigator.onLine on web).
 */
export async function hybridGenerate({ finalPrompt, imageFile }) {
  const online = isOnline();
  const useCloud = online;
  const hasImage = Boolean(imageFile);

  if (!useCloud) {
    kickDeviceModelInit();
  }

  const parts = [finalPrompt];
  if (hasImage) {
    parts.push(await fileToInlineData(imageFile));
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
      const message = String(err?.message || err || '');
      throw new Error(
        `On-device generation failed while offline. ${message}`.trim()
      );
    }
    throw err;
  }
}

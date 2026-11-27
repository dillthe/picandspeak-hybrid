import { DEFAULT_PROMPT_LEVEL } from '../constants/promptLevels';
import { extractJsonObjectString } from '../utils/aiResponseDisplay';

const ROLE_LINE = 'Be a cheerful English teacher for kids.';

const LEVEL_LINE = {
  AGE_2_SIMPLE: 'Write 1 very short English sentence for a 2-year-old (tiny words only).',
  AGE_2_COMPLEX: 'Write 1 short English sentence for a 2-year-old (still very easy).',
  AGE_3_SIMPLE: 'Write 1 simple English sentence for a 3-year-old.',
  AGE_3_COMPLEX: 'Write 1 slightly fuller English sentence for a 3-year-old.',
  AGE_4_SIMPLE: 'Write 1 very simple English sentence for a 4-year-old.',
  AGE_4_COMPLEX: 'Write 1 slightly richer English sentence for a 4-year-old.',
  AGE_5_SIMPLE: 'Write 1 clear English sentence for a 5-year-old.',
  AGE_5_COMPLEX: 'Write 1 richer English sentence for a 5-year-old (still kid-friendly).',
};

/** Keep short for on-device, but preserve old grounding behavior. */
const GROUNDING_RULE = 'Stay on the scene; weave the user ask into it.';

function jsonRule(explanationLang) {
  const lang = (explanationLang || 'en').toLowerCase();
  if (lang === 'ko') {
    return 'Reply JSON only: {"title":"max 5 words","lines":[{"en":"English one sentence","ko":"Korean explanation"}]}';
  }
  if (lang === 'es') {
    return 'Reply JSON only: {"title":"max 5 words","lines":[{"en":"English one sentence","ko":"Spanish explanation"}]}';
  }
  return 'Reply JSON only: {"title":"max 5 words","lines":[{"en":"English one sentence"}]}';
}

/**
 * Pull a short EN context string from the last AI response in history.
 * @param {Array<{ ai_response?: string, aiResponse?: string }>|null|undefined} history
 * @param {number} [maxChars=280]
 */
export function extractLastContext(history, maxChars = 280) {
  if (!Array.isArray(history) || history.length === 0) return '';
  const last = history[history.length - 1];
  const raw = last?.ai_response ?? last?.aiResponse ?? '';
  if (!raw || typeof raw !== 'string') return '';

  const jsonStr = extractJsonObjectString(raw);
  if (jsonStr) {
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed.lines) && parsed.lines.length > 0) {
        const en = parsed.lines
          .map((line) => (typeof line?.en === 'string' ? line.en.trim() : ''))
          .filter(Boolean)
          .join(' ');
        if (en) {
          return en.length > maxChars ? `${en.slice(0, maxChars)}…` : en;
        }
      }
      if (typeof parsed.response === 'string' && parsed.response.trim()) {
        const t = parsed.response.trim();
        return t.length > maxChars ? `${t.slice(0, maxChars)}…` : t;
      }
    } catch {
      // fall through
    }
  }

  const trimmed = raw.trim();
  return trimmed.length > maxChars ? `${trimmed.slice(0, maxChars)}…` : trimmed;
}

/**
 * Ultra-light prompt for Firebase AI (cloud first photo / on-device exchange).
 * Any turn with a photo → same first-start prompt (ROLE_LINE + LEVEL_LINE + …).
 * Photo only → base prompt; image is the scene. Photo + text → weave ask into the picture.
 * Text-only continue → scene context + one brand-new sentence (not an extension).
 */
export function buildClientPrompt({
  level,
  userPrompt,
  explanationLang,
  lastContext,
  hasImage,
}) {
  const safeLevel = LEVEL_LINE[level] ? level : DEFAULT_PROMPT_LEVEL;
  const question =
    userPrompt && String(userPrompt).trim() ? String(userPrompt).trim() : '';
  const parts = [
    ROLE_LINE,
    LEVEL_LINE[safeLevel],
    GROUNDING_RULE,
    jsonRule(explanationLang),
  ];

  // Image present (first message or exchange): identical start prompt; ignore lastContext.
  if (hasImage) {
    if (question) {
      parts.push(
        `Using the picture, answer this user request in that one English sentence: "${question}"`
      );
    }
    return parts.join(' ');
  }

  if (lastContext) {
    parts.push(`Scene context: "${lastContext}"`);
  }

  if (question) {
    parts.push(
      `Answer this user request in that one English sentence: "${question}"`
    );
  } else if (lastContext) {
    parts.push(
      'Same scene. Write one brand-new sentence. Do not repeat or extend the previous sentence.'
    );
  }

  return parts.join(' ');
}

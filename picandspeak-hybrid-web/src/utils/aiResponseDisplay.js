/**
 * Normalizes `ai_response` from the API (stringified JSON, markdown, or rarely a parsed object)
 * so web and Capacitor WebViews render the same structured UI instead of raw JSON.
 */

function stripBom(s) {
  return s.replace(/^\uFEFF/, '');
}

/**
 * Strip markdown fences and isolate `{ ... }` the same way as the backend Gemini client.
 * @param {string} s
 * @returns {string|null}
 */
export function extractJsonObjectString(s) {
  let t = stripBom(String(s)).trim();
  if (!t) return null;
  t = t.replace(/```(?:json)?\s*/gi, '').replace(/```/g, '').trim();
  if (t.startsWith('{')) return t;
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return t.slice(start, end + 1);
  }
  return null;
}

function planFromParsedObject(obj, originalTrimmed) {
  const lines = obj.lines;
  const normalizedLines = Array.isArray(lines)
    ? lines
        .map((line) => {
          if (typeof line === 'string') {
            const en = line.trim();
            return en ? { en, ko: '' } : { en: '', ko: '' };
          }
          return {
            en: typeof line?.en === 'string' ? line.en.trim() : '',
            ko: typeof line?.ko === 'string' ? line.ko.trim() : '',
          };
        })
        .filter((line) => line.en || line.ko)
    : [];

  if (normalizedLines.length > 0) {
    return {
      kind: 'bilingual',
      lines: normalizedLines,
      response: typeof obj.response === 'string' ? obj.response : '',
    };
  }

  const responsePlain = typeof obj.response === 'string' ? obj.response.trim() : '';
  if (responsePlain) {
    return { kind: 'markdown', text: responsePlain };
  }

  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  if (title) {
    return { kind: 'markdown', text: title };
  }

  if (originalTrimmed) {
    return { kind: 'markdown', text: originalTrimmed };
  }

  return { kind: 'markdown', text: '' };
}

/**
 * @typedef {{ kind: 'bilingual', lines: Array<{ en: string, ko: string }>, response?: string }} BilingualPlan
 * @typedef {{ kind: 'markdown', text: string }} MarkdownPlan
 * @param {unknown} raw
 * @returns {BilingualPlan | MarkdownPlan}
 */
export function getAiResponseDisplayPlan(raw) {
  if (raw == null || raw === '') {
    return { kind: 'markdown', text: '' };
  }

  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return planFromParsedObject(raw, null);
  }

  if (typeof raw !== 'string') {
    return { kind: 'markdown', text: String(raw) };
  }

  const trimmed = stripBom(raw).trim();
  if (!trimmed) {
    return { kind: 'markdown', text: '' };
  }

  const jsonSlice = extractJsonObjectString(trimmed);
  if (jsonSlice) {
    try {
      const obj = JSON.parse(jsonSlice);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        return planFromParsedObject(obj, trimmed);
      }
    } catch {
      // treat as markdown below
    }
  }

  return { kind: 'markdown', text: trimmed };
}

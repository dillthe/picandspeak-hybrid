const BLOCKED_VOICE_NAME_PATTERN = /(zira|mark|david)/i;

/**
 * @param {SpeechSynthesisVoice[]} voices
 * @param {{ requireGoogleProvider?: boolean }} [options]
 *   Web Chrome: keep Google-only. Native: en-US device voices only.
 */
export function filterSpeechVoices(voices = [], { requireGoogleProvider = true } = {}) {
  let filtered = voices
    .filter((voice) => /^en[-_]us$/i.test(voice.lang || ''))
    .filter((voice) => {
      if (!requireGoogleProvider) return true;
      const providerMeta = `${voice.name || ''} ${voice.voiceURI || ''}`.toLowerCase();
      return providerMeta.includes('google');
    })
    .filter((voice) => !BLOCKED_VOICE_NAME_PATTERN.test(voice.name || ''))
    .filter((voice) => !/network/i.test(voice.name || ''))
    .filter((voice, index, arr) => arr.findIndex((v) => v.voiceURI === voice.voiceURI) === index);

  // Prefer on-device voices when the engine reports them
  const localVoices = filtered.filter((voice) => voice.localService === true);
  if (localVoices.length) {
    filtered = localVoices;
  }

  return filtered;
}

export function sortSpeechVoices(voices = []) {
  return [...voices].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export function pickPreferredSpeechVoice(voices = []) {
  if (!voices.length) return null;

  const usEnglishVoice = voices.find((voice) => /^en[-_]us$/i.test(voice.lang || ''));
  if (usEnglishVoice) return usEnglishVoice;

  return voices.find((voice) => voice.default) || voices[0] || null;
}

function getSpeechVoiceBaseLabel(voice) {
  const rawName = voice?.name || '';
  const lowerName = rawName.toLowerCase();

  if (lowerName.includes('aria')) return 'Aria (Natural)';
  if (lowerName.includes('jenny')) return 'Jenny (Natural)';
  if (lowerName.includes('guy')) return 'Guy (Natural)';

  const cleaned = rawName
    .replace(/^google\s*/i, '')
    .replace(/^microsoft\s*/i, '')
    .replace(/^apple\s*/i, '')
    .replace(/\s*online\s*\(natural\)\s*/i, ' ')
    .replace(/\s*-\s*english\s*\(.*?\)\s*/i, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Android engine ids / generic locale labels are not useful in the UI
  if (
    !cleaned ||
    /^en[-_][a-z]{2}/i.test(cleaned) ||
    /^english(\s*\(.*\))?$/i.test(cleaned)
  ) {
    return null;
  }

  return cleaned;
}

/**
 * Build unique dropdown labels. Human names stay as-is; Android clones become Voice 1, 2, …
 * @returns {{ value: string; label: string }[]}
 */
export function getSpeechVoiceOptions(voices = []) {
  const sorted = sortSpeechVoices(voices);
  const baseLabels = sorted.map((voice) => getSpeechVoiceBaseLabel(voice));
  const usableHumanLabels = baseLabels.every(Boolean)
    && new Set(baseLabels).size === baseLabels.length;

  if (usableHumanLabels) {
    return sorted.map((voice, index) => ({
      value: voice.voiceURI,
      label: baseLabels[index],
    }));
  }

  return sorted.map((voice, index) => ({
    value: voice.voiceURI,
    label: `Voice ${index + 1}`,
  }));
}

/** @deprecated Prefer getSpeechVoiceOptions for lists */
export function getSpeechVoiceDisplayName(voice, index = 0) {
  return getSpeechVoiceBaseLabel(voice) || `Voice ${index + 1}`;
}

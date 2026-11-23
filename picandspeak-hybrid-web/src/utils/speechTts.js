import { Capacitor } from '@capacitor/core';
import { TextToSpeech, QueueStrategy } from '@capacitor-community/text-to-speech';
import { filterSpeechVoices } from './speechVoices';

const isNativeSpeech = () => Capacitor.isNativePlatform();

export function isSpeechSupported() {
  if (isNativeSpeech()) return true;
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window
  );
}

/**
 * @returns {Promise<SpeechSynthesisVoice[]>}
 */
export async function getSpeechVoices() {
  if (isNativeSpeech()) {
    const { voices } = await TextToSpeech.getSupportedVoices();
    return filterSpeechVoices(voices || [], { requireGoogleProvider: false });
  }

  const voices = window.speechSynthesis.getVoices() || [];
  return filterSpeechVoices(voices, { requireGoogleProvider: true });
}

export async function stopSpeech() {
  if (isNativeSpeech()) {
    await TextToSpeech.stop();
    return;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Speaks text and resolves when playback finishes (or is stopped/cancelled).
 * @param {{ text: string; voiceURI?: string; lang?: string; rate?: number; pitch?: number; volume?: number }} options
 */
export async function speakText({
  text,
  voiceURI,
  lang = 'en-US',
  rate = 0.9,
  pitch = 1.05,
  volume = 1,
}) {
  if (!text) return;

  if (isNativeSpeech()) {
    const { voices } = await TextToSpeech.getSupportedVoices();
    let voiceIndex;
    if (voiceURI) {
      const idx = (voices || []).findIndex((voice) => voice.voiceURI === voiceURI);
      if (idx >= 0) voiceIndex = idx;
    }

    await TextToSpeech.speak({
      text,
      lang,
      rate,
      pitch,
      volume,
      voice: voiceIndex,
      category: 'playback',
      queueStrategy: QueueStrategy.Flush,
    });
    return;
  }

  await stopSpeech();

  await new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;

    if (voiceURI) {
      const webVoice = (window.speechSynthesis.getVoices() || []).find(
        (voice) => voice.voiceURI === voiceURI
      );
      if (webVoice) {
        utterance.voice = webVoice;
        utterance.lang = webVoice.lang || lang;
      }
    }

    utterance.onend = () => resolve();
    utterance.onerror = (event) => {
      const err = event?.error || '';
      if (err === 'canceled' || err === 'interrupted' || err === 'cancelled') {
        resolve();
        return;
      }
      reject(event);
    };

    window.speechSynthesis.speak(utterance);
  });
}

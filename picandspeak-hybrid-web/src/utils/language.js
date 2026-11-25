const KEY = 'picandspeak_lang';

export const LANGS = ['en', 'ko', 'es'];

export function getLang() {
  try {
    const v = localStorage.getItem(KEY);
    return LANGS.includes(v) ? v : 'en';
  } catch {
    return 'en';
  }
}

export function setLang(lang) {
  if (!LANGS.includes(lang)) return;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // ignore quota / private mode
  }
}

/** true when AI should return an explanation in the "ko" JSON field */
export function wantsExplanation(lang = getLang()) {
  return lang === 'ko' || lang === 'es';
}

const PROMPT_PLACEHOLDER = {
  en: 'Type any words you want to include!',
  ko: '원하는 단어가 있다면 적어보세요!',
  es: 'Escribe las palabras que quieras incluir!',
};

export function getPromptPlaceholder(lang = getLang()) {
  return PROMPT_PLACEHOLDER[lang] || PROMPT_PLACEHOLDER.en;
}

const EMPTY_STATE_EN_HINT = 'Attach a photo to start. Then keep pressing send.';

const EMPTY_STATE = {
  ko: {
    title: ['사진을 첨부해', '대화를 시작해 보세요'],
    subtitle: ['한 번 첨부한 뒤에는 전송만 눌러도', '다양한 문장을 계속 받을 수 있어요'],
    hint: EMPTY_STATE_EN_HINT,
  },
  es: {
    title: ['Adjunta una foto', 'y empieza a conversar'],
    subtitle: ['Después de adjuntar una vez, solo pulsa enviar', 'y seguirás recibiendo distintas frases'],
    hint: EMPTY_STATE_EN_HINT,
  },
  en: {
    title: ['Attach a photo', 'to start a conversation'],
    subtitle: ['After attaching once, just press send', 'to keep getting different sentences'],
    hint: 'Select a language to see the translation.',
  },
};

export function getEmptyStateCopy(lang = getLang()) {
  return EMPTY_STATE[lang] || EMPTY_STATE.en;
}

const FEEDBACK_COPY = {
  en: {
    button: 'Send feedback',
    title: 'Send feedback',
    subtitle:
      'We’d love to hear how your experience is going. The more detail, the better we can help.',
    placeholder: 'What worked well? What felt confusing? What broke?',
    cancel: 'Cancel',
    send: 'Send',
    sending: 'Sending…',
    closeAria: 'Close',
  },
  ko: {
    button: '피드백 보내기',
    title: '피드백 보내기',
    subtitle:
      '어떤 점이 좋았고 어떤 점이 아쉬웠나요? 자세히 들려주시면 앱을 개선하는 데 큰 힘이 됩니다.',
    placeholder: '좋았던 점, 헷갈렸던 점, 혹은 오류가 있었나요?',
    cancel: '취소',
    send: '보내기',
    sending: '보내는 중…',
    closeAria: '닫기',
  },
  es: {
    button: 'Enviar comentarios',
    title: 'Enviar comentarios',
    subtitle:
      'Nos encantaría saber cómo ha sido tu experiencia. ¡Cuantos más detalles nos des, mejor podremos ayudarte!',
    placeholder: '¿Qué funcionó bien? ¿Qué te confundió? ¿Qué falló?',
    cancel: 'Cancelar',
    send: 'Enviar',
    sending: 'Enviando…',
    closeAria: 'Cerrar',
  },
};

export function getFeedbackCopy(lang = getLang()) {
  return FEEDBACK_COPY[lang] || FEEDBACK_COPY.en;
}

const CONNECTIVITY_COPY = {
  en: {
    cloudLabel: 'Cloud',
    onDeviceLabel: 'On device',
    cloudAria: 'Connected. Answers use Cloud.',
    onDeviceAria: 'No connection. Answers stay on this device.',
    cloudHint: 'Connected — answers use Cloud',
    onDeviceHint: 'No connection — answers stay on this device',
  },
  ko: {
    cloudLabel: 'Cloud',
    onDeviceLabel: 'On device',
    cloudAria: '연결됨. 답변은 Cloud를 사용합니다.',
    onDeviceAria: '연결 없음. 답변은 이 기기에서 생성됩니다.',
    cloudHint: '연결됨 — 답변은 Cloud를 사용합니다',
    onDeviceHint: '연결 없음 — 답변은 이 기기에서 생성됩니다',
  },
  es: {
    cloudLabel: 'Cloud',
    onDeviceLabel: 'On device',
    cloudAria: 'Conectado. Las respuestas usan Cloud.',
    onDeviceAria: 'Sin conexión. Las respuestas se quedan en este dispositivo.',
    cloudHint: 'Conectado — las respuestas usan Cloud',
    onDeviceHint: 'Sin conexión — las respuestas se quedan en este dispositivo',
  },
};

export function getConnectivityCopy(lang = getLang()) {
  return CONNECTIVITY_COPY[lang] || CONNECTIVITY_COPY.en;
}

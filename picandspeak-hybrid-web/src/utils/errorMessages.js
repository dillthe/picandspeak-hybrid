import { getLang } from './language';

const MESSAGES = {
  AI_GENERATION_FAILED: {
    en: 'Something went wrong while generating sentences.',
    ko: 'AI 문장 생성 중 오류가 발생했습니다.',
    es: 'Hubo un error al generar las oraciones.',
  },
  AI_BUSY: {
    en: 'The AI is busy right now. Please try again shortly.',
    ko: '현재 AI 서버가 붐비거나 점검 중입니다.',
    es: 'La IA está ocupada. Inténtalo de nuevo en breve.',
  },
  RATE_LIMIT: {
    en: 'Too many requests. Please wait a moment.',
    ko: '요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요.',
    es: 'Demasiadas solicitudes. Espera un momento.',
  },
  USAGE_LIMIT: {
    en: 'You have used all conversations for today. Please try again tomorrow.',
    ko: '오늘 사용 가능한 대화 횟수를 모두 사용했습니다. 내일 다시 시도해 주세요.',
    es: 'Has agotado las conversaciones de hoy. Inténtalo mañana.',
  },
  IMAGE_USAGE_LIMIT: {
    en: 'You have used all photo uploads for today. Please try again tomorrow.',
    ko: '오늘 전송 가능한 사진 횟수를 모두 사용했습니다. 내일 다시 시도해 주세요.',
    es: 'Has agotado las subidas de fotos de hoy. Inténtalo mañana.',
  },
  SEND_FAILED: {
    en: 'Failed to send message.',
    ko: '메시지 전송에 실패했습니다.',
    es: 'No se pudo enviar el mensaje.',
  },
  IMAGE_UPLOAD_FAILED: {
    en: 'Image upload failed.',
    ko: '이미지 업로드에 실패했습니다.',
    es: 'Error al subir la imagen.',
  },
  CREATE_CONVERSATION_FAILED: {
    en: 'Failed to create conversation.',
    ko: '대화를 만들지 못했습니다.',
    es: 'No se pudo crear la conversación.',
  },
  LOAD_CONVERSATION_FAILED: {
    en: 'Failed to load conversation.',
    ko: '대화를 불러오지 못했습니다.',
    es: 'No se pudo cargar la conversación.',
  },
  LOAD_LIST_FAILED: {
    en: 'Failed to load conversation list.',
    ko: '대화 목록을 불러오지 못했습니다.',
    es: 'No se pudo cargar la lista de conversaciones.',
  },
  OFFLINE_NO_CACHE: {
    en: 'Only conversations you opened before are available offline.',
    ko: '이전에 열어본 대화만 오프라인에서 볼 수 있어요.',
    es: 'Sin conexión solo puedes ver conversaciones que abriste antes.',
  },
  DELETE_ACCOUNT_FAILED: {
    en: 'Failed to delete account.',
    ko: '계정을 삭제하지 못했습니다.',
    es: 'No se pudo eliminar la cuenta.',
  },
  FEEDBACK_SEND_FAILED: {
    en: 'Could not send feedback. Please try again.',
    ko: '피드백을 보내지 못했습니다. 다시 시도해 주세요.',
    es: 'No se pudo enviar el comentario. Inténtalo de nuevo.',
  },
  FEEDBACK_SEND_SUCCESS: {
    en: 'Thanks! Your feedback was sent.',
    ko: '피드백이 잘 전송되었습니다. 감사합니다!',
    es: '¡Gracias! Tu comentario se envió correctamente.',
  },
  DELETE_CONVERSATION_FAILED: {
    en: 'Failed to delete conversation.',
    ko: '대화를 삭제하지 못했습니다.',
    es: 'No se pudo eliminar la conversación.',
  },
  OFFLINE_DELETE_DISABLED: {
    en: 'Deleting conversations requires a network connection.',
    ko: '대화 삭제는 온라인에서만 할 수 있어요.',
    es: 'Para eliminar conversaciones necesitas conexión.',
  },
  AUTH_REQUIRED: {
    en: 'Authentication required.',
    ko: '로그인이 필요합니다.',
    es: 'Se requiere autenticación.',
  },
  AUTH_BAD_CREDENTIALS: {
    en: 'Email or password is incorrect.',
    ko: '이메일 또는 비밀번호가 일치하지 않습니다.',
    es: 'El correo o la contraseña son incorrectos.',
  },
  AUTH_TOKEN_MISSING: {
    en: 'Could not receive a token.',
    ko: '토큰을 받지 못했습니다.',
    es: 'No se pudo recibir el token.',
  },
  SIGN_IN_FAILED: {
    en: 'Sign in failed.',
    ko: '로그인에 실패했습니다.',
    es: 'Error al iniciar sesión.',
  },
  SIGN_UP_FAILED: {
    en: 'Sign up failed.',
    ko: '회원가입에 실패했습니다.',
    es: 'Error al registrarse.',
  },
  SERVER_UNREACHABLE: {
    en: 'Cannot reach the server. Check your connection or try again later.',
    ko: '서버에 연결할 수 없습니다. 연결을 확인하거나 잠시 후 다시 시도해 주세요.',
    es: 'No se puede conectar al servidor. Comprueba la conexión o inténtalo más tarde.',
  },
  IMAGE_LOAD_FAILED: {
    en: 'Could not load the photo. Please try again.',
    ko: '사진을 불러오지 못했습니다. 다시 시도해 주세요.',
    es: 'No se pudo cargar la foto. Inténtalo de nuevo.',
  },
  IMAGE_PROCESS_TIMEOUT: {
    en: 'Photo processing timed out. Please try again.',
    ko: '사진 처리 시간이 초과되었습니다. 다시 시도해 주세요.',
    es: 'Se agotó el tiempo de procesamiento. Inténtalo de nuevo.',
  },
  IMAGE_PROCESS_FAILED: {
    en: 'Could not process the photo. Please try again.',
    ko: '사진을 처리하지 못했습니다. 다시 시도해 주세요.',
    es: 'No se pudo procesar la foto. Inténtalo de nuevo.',
  },
  IMAGE_INVALID_TYPE: {
    en: 'Invalid image file type.',
    ko: '이미지 파일 형식이 올바르지 않습니다.',
    es: 'Tipo de archivo de imagen no válido.',
  },
  IMAGE_DISPLAY_FAILED: {
    en: 'Could not display the photo. Please try again.',
    ko: '사진을 표시하지 못했습니다. 다시 시도해 주세요.',
    es: 'No se pudo mostrar la foto. Inténtalo de nuevo.',
  },
  IMAGE_PROCESS_ERROR: {
    en: 'An error occurred while processing the image.',
    ko: '이미지 처리 중 오류가 발생했습니다.',
    es: 'Ocurrió un error al procesar la imagen.',
  },
  ONLY_IMAGES: {
    en: 'Only image files can be uploaded.',
    ko: '이미지 파일만 업로드할 수 있습니다.',
    es: 'Solo se pueden subir archivos de imagen.',
  },
  SELECT_CONVERSATION: {
    en: 'Please select a conversation.',
    ko: '대화를 선택해 주세요.',
    es: 'Selecciona una conversación.',
  },
  SELECT_IMAGE: {
    en: 'Please select an image.',
    ko: '이미지를 선택해 주세요.',
    es: 'Selecciona una imagen.',
  },
  ON_DEVICE_IMAGE_UNSUPPORTED: {
    en: 'Offline photo generation needs Chrome’s on-device multimodal model. On desktop Chrome open chrome://flags, enable “Prompt API for Gemini Nano multimodal input”, restart Chrome, then try again. Text-only replies still work offline.',
    ko: '오프라인 사진 생성은 Chrome 온디바이스 멀티모달 모델이 필요합니다. 데스크톱 Chrome에서 chrome://flags 로 이동해 “Prompt API for Gemini Nano multimodal input”을 Enabled로 켠 뒤 Chrome을 재시작하고 다시 시도해 주세요. 텍스트만으로 이어가기는 오프라인에서도 됩니다.',
    es: 'La generación de fotos sin conexión necesita el modelo multimodal en el dispositivo de Chrome. En Chrome de escritorio abre chrome://flags, activa “Prompt API for Gemini Nano multimodal input”, reinicia Chrome e inténtalo de nuevo. Las respuestas solo de texto siguen funcionando sin conexión.',
  },
  ON_DEVICE_MODEL_NOT_READY: {
    en: 'The on-device AI model is still downloading or unavailable. Stay online once to finish the download, then try offline again.',
    ko: '온디바이스 AI 모델을 아직 받는 중이거나 사용할 수 없습니다. 온라인에서 한 번 다운로드를 끝낸 뒤 오프라인으로 다시 시도해 주세요.',
    es: 'El modelo de IA en el dispositivo aún se está descargando o no está disponible. Conéctate una vez para terminar la descarga y vuelve a intentarlo sin conexión.',
  },
  ON_DEVICE_GENERATION_FAILED: {
    en: 'On-device generation failed while offline.',
    ko: '오프라인 온디바이스 생성에 실패했습니다.',
    es: 'Falló la generación en el dispositivo sin conexión.',
  },
  FILE_TOO_LARGE: {
    en: 'File size exceeds the 10MB limit.',
    ko: '파일 크기가 제한(10MB)을 초과했습니다.',
    es: 'El archivo supera el límite de 10MB.',
  },
  ACCESS_DENIED: {
    en: 'You do not have permission.',
    ko: '접근 권한이 없습니다.',
    es: 'No tienes permiso.',
  },
  SERVER_ERROR: {
    en: 'An unexpected server error occurred.',
    ko: '알 수 없는 서버 오류가 발생했습니다.',
    es: 'Ocurrió un error inesperado del servidor.',
  },
  INVALID_DATA: {
    en: 'Invalid data format.',
    ko: '잘못된 데이터 형식입니다.',
    es: 'Formato de datos no válido.',
  },
};

export function tError(code, fallback) {
  const lang = getLang();
  const row = code ? MESSAGES[code] : null;
  if (row) {
    return row[lang] || row.en;
  }
  if (fallback) return fallback;
  return MESSAGES.SERVER_ERROR[lang] || MESSAGES.SERVER_ERROR.en;
}

/** Resolve API or client error to a localized string. */
export function resolveError(err, fallbackCode = 'SERVER_ERROR') {
  const data = err?.response?.data;
  const code = data?.code || err?.code || fallbackCode;
  const fallback =
    data?.message ||
    err?.message ||
    (MESSAGES[fallbackCode] ? MESSAGES[fallbackCode].en : undefined);
  return tError(code, fallback);
}

export function makeClientError(code) {
  const err = new Error(tError(code));
  err.code = code;
  return err;
}

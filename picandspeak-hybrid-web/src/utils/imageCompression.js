import { makeClientError } from './errorMessages';

/** On-device Gemini (Chrome Prompt API) accepts JPEG/PNG only; keep payloads small. */
export const ON_DEVICE_MAX_EDGE = 768;
export const ON_DEVICE_JPEG_QUALITY = 0.72;
export const CLOUD_MAX_EDGE = 1024;
export const CLOUD_JPEG_QUALITY = 0.8;

const blobFromCanvas = (canvas, mimeType, quality) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(makeClientError('IMAGE_PROCESS_FAILED'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });

/**
 * Decode with createImageBitmap — faster / leaner than Base64 FileReader.
 * Always emits JPEG unless `forceJpeg` is false and the source is already PNG
 * (PNG is kept only when explicitly allowed — on-device also accepts PNG).
 *
 * @param {File} file
 * @param {number} [maxSize=1024]
 * @param {number} [quality=0.8]
 * @param {{ forceJpeg?: boolean }} [options]
 * @returns {Promise<File>}
 */
export const compressImage = async (
  file,
  maxSize = CLOUD_MAX_EDGE,
  quality = CLOUD_JPEG_QUALITY,
  options = {}
) => {
  const { forceJpeg = true } = options;

  if (!file?.type?.startsWith('image/')) {
    throw makeClientError('IMAGE_INVALID_TYPE');
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw makeClientError('IMAGE_DISPLAY_FAILED');
  }

  try {
    let width = bitmap.width;
    let height = bitmap.height;

    if (width > maxSize || height > maxSize) {
      if (width > height) {
        height = (height / width) * maxSize;
        width = maxSize;
      } else {
        width = (width / height) * maxSize;
        height = maxSize;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, width, height);

    const keepPng = !forceJpeg && file.type === 'image/png';
    const outputMime = keepPng ? 'image/png' : 'image/jpeg';
    const blob = await blobFromCanvas(
      canvas,
      outputMime,
      keepPng ? undefined : quality
    );

    const baseName = String(file.name || 'photo').replace(/\.[^.]+$/, '');
    const ext = keepPng ? 'png' : 'jpg';

    return new File([blob], `${baseName}.${ext}`, {
      type: outputMime,
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
};

/**
 * Normalize an image for Firebase AI (cloud or on-device).
 * Offline path uses a smaller JPEG to stay under on-device token limits.
 *
 * @param {File} file
 * @param {{ forOnDevice?: boolean }} [options]
 * @returns {Promise<File>}
 */
export async function prepareImageForInference(file, { forOnDevice = false } = {}) {
  if (!file) return file;

  const alreadySafeJpeg =
    file.type === 'image/jpeg' &&
    file.size < (forOnDevice ? 450_000 : 1_200_000);

  if (alreadySafeJpeg && !forOnDevice) {
    return file;
  }

  return compressImage(
    file,
    forOnDevice ? ON_DEVICE_MAX_EDGE : CLOUD_MAX_EDGE,
    forOnDevice ? ON_DEVICE_JPEG_QUALITY : CLOUD_JPEG_QUALITY,
    { forceJpeg: true }
  );
}

import { makeClientError } from './errorMessages';

const canvasOutputMime = (fileType) => {
  if (!fileType || !fileType.startsWith('image/')) return 'image/jpeg';
  if (fileType === 'image/jpg') return 'image/jpeg';
  return fileType;
};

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
 * @param {File} file
 * @param {number} maxSize
 * @param {number} quality
 * @returns {Promise<File>}
 */
export const compressImage = async (file, maxSize = 1024, quality = 0.8) => {
  if (!file.type.startsWith('image/')) {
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

    const outputMime = canvasOutputMime(file.type);
    const blob = await blobFromCanvas(canvas, outputMime, quality);

    return new File([blob], file.name, {
      type: outputMime,
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
};

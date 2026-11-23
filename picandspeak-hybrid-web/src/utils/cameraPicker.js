import { Capacitor } from '@capacitor/core';
import { Camera, CameraSource, CameraResultType } from '@capacitor/camera';
import { promptImageSource } from './promptImageSource';
import { makeClientError } from './errorMessages';

/** Native camera JPEG quality (0–100). Lower = smaller / faster. */
const NATIVE_CAMERA_QUALITY = 65;

const normalizeImageMime = (format) => {
  const f = (format || 'jpeg').toLowerCase();
  if (f === 'jpg' || f === 'jpeg') return 'image/jpeg';
  if (f === 'png') return 'image/png';
  if (f === 'webp') return 'image/webp';
  if (f === 'gif') return 'image/gif';
  return 'image/jpeg';
};

const loadFileFromWebPath = async (webPath, format) => {
  const response = await fetch(webPath);
  if (!response.ok) {
    throw makeClientError('IMAGE_LOAD_FAILED');
  }

  const blob = await response.blob();
  const mimeType = blob.type || normalizeImageMime(format);
  return new File([blob], `photo_${Date.now()}.${format}`, {
    type: mimeType,
    lastModified: Date.now(),
  });
};

/**
 * @typedef {{ previewUrl: string; getFile: () => Promise<File> }} PickedImage
 */

/**
 * 웹: 파일 선택기 — 선택 완료 후 previewUrl + getFile 반환
 * 네이티브: getPhoto 직후 previewUrl(webPath) 반환, 파일 로드는 getFile에서
 * @returns {Promise<PickedImage | null>}
 */
const pickImageWeb = () =>
  new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file || !file.type.startsWith('image/')) {
        resolve(null);
        return;
      }
      const previewUrl = URL.createObjectURL(file);
      resolve({
        previewUrl,
        getFile: async () => file,
      });
    };
    input.oncancel = () => resolve(null);
    input.click();
  });

const toCameraSource = (choice) => {
  if (choice === 'camera') return CameraSource.Camera;
  if (choice === 'photos') return CameraSource.Photos;
  return null;
};

const pickImageNative = async () => {
  try {
    const choice = await promptImageSource();
    const source = toCameraSource(choice);
    if (!source) return null;

    const photo = await Camera.getPhoto({
      quality: NATIVE_CAMERA_QUALITY,
      allowEditing: false,
      resultType: CameraResultType.Uri,
      source,
      saveToGallery: false,
      correctOrientation: true,
    });

    const webPath = photo?.webPath;
    if (!webPath) {
      throw makeClientError('IMAGE_LOAD_FAILED');
    }

    const format = photo.format || 'jpeg';
    return {
      previewUrl: webPath,
      getFile: () => loadFileFromWebPath(webPath, format),
    };
  } catch (err) {
    const msg = err?.message?.toLowerCase?.() || '';
    if (msg.includes('cancel') || msg.includes('cancelled') || msg.includes('aborted')) {
      return null;
    }
    console.error('Camera picker error:', err);
    throw err;
  }
};

export const pickImageFromCameraOrGallery = async () => {
  if (Capacitor.getPlatform() === 'web') {
    return pickImageWeb();
  }
  return pickImageNative();
};

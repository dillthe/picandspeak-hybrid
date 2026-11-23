import { useCallback, useEffect, useRef, useState } from 'react';
import { compressImage } from '../utils/imageCompression';
import { pickImageFromCameraOrGallery } from '../utils/cameraPicker';
import { makeClientError } from '../utils/errorMessages';

/** Compress without spinner; send stays disabled until selectedImage is ready. */
const COMPRESS_TIMEOUT_MS = 20_000;

const revokePreviewIfBlob = (url) => {
  if (url && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
};

const withTimeout = (promise, ms, errorOrMessage) => {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(
        typeof errorOrMessage === 'string'
          ? new Error(errorOrMessage)
          : errorOrMessage
      );
    }, ms);
  });
  return Promise.race([
    Promise.resolve(promise).finally(() => clearTimeout(timer)),
    timeoutPromise,
  ]);
};

export function useImageAttachment({ maxWidth = 1024, quality = 0.8, onError } = {}) {
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [compressedImageFile, setCompressedImageFile] = useState(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const pickGenerationRef = useRef(0);
  // Track the live preview URL outside React state so StrictMode effect
  // re-runs cannot revoke a blob that is still shown in the UI.
  const previewUrlRef = useRef(null);

  const replacePreviewUrl = useCallback((nextUrl) => {
    const prev = previewUrlRef.current;
    if (prev && prev !== nextUrl) {
      revokePreviewIfBlob(prev);
    }
    previewUrlRef.current = nextUrl ?? null;
    setImagePreview(nextUrl ?? null);
  }, []);

  // Unmount only — do NOT depend on imagePreview (that pattern revokes
  // the active blob under React StrictMode).
  useEffect(() => {
    return () => {
      revokePreviewIfBlob(previewUrlRef.current);
      previewUrlRef.current = null;
    };
  }, []);

  const clearImageAttachment = useCallback(() => {
    pickGenerationRef.current += 1;
    replacePreviewUrl(null);
    setSelectedImage(null);
    setCompressedImageFile(null);
  }, [replacePreviewUrl]);

  const pickImageAttachment = useCallback(async () => {
    const generation = ++pickGenerationRef.current;
    const isStale = () => generation !== pickGenerationRef.current;

    let picked;
    try {
      // 선택 UI는 사용자가 취소/대기할 수 있으므로 타임아웃·에러 노출 없음
      picked = await pickImageFromCameraOrGallery();
    } catch (err) {
      if (isStale()) return null;
      // 취소가 아닌 실제 플러그인/시스템 실패만 노출
      if (typeof onError === 'function') {
        onError(err);
      }
      return null;
    }

    if (isStale()) {
      revokePreviewIfBlob(picked?.previewUrl);
      return null;
    }
    if (!picked) return null;

    setIsProcessingImage(true);
    try {
      replacePreviewUrl(picked.previewUrl);
    } finally {
      setIsProcessingImage(false);
    }

    try {
      const originalFile = await picked.getFile();
      if (isStale()) return null;

      const file = await withTimeout(
        compressImage(originalFile, maxWidth, quality),
        COMPRESS_TIMEOUT_MS,
        makeClientError('IMAGE_PROCESS_TIMEOUT')
      );
      if (isStale()) return null;

      const compressedPreviewUrl = URL.createObjectURL(file);
      if (isStale()) {
        revokePreviewIfBlob(compressedPreviewUrl);
        return null;
      }

      replacePreviewUrl(compressedPreviewUrl);
      setSelectedImage(file);
      setCompressedImageFile(file);

      return { file, previewUrl: compressedPreviewUrl };
    } catch (err) {
      if (isStale()) return null;
      if (typeof onError === 'function') {
        onError(err);
      }
      return null;
    }
  }, [maxWidth, onError, quality, replacePreviewUrl]);

  return {
    selectedImage,
    imagePreview,
    compressedImageFile,
    isProcessingImage,
    pickImageAttachment,
    clearImageAttachment,
  };
}

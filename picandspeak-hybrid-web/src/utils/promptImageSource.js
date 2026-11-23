import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ImageSourceSheet from '../components/ImageSourceSheet';

/**
 * 네이티브용 카메라/갤러리 선택 시트.
 * @returns {Promise<'camera' | 'photos' | null>}
 */
export const promptImageSource = () =>
  new Promise((resolve) => {
    const host = document.createElement('div');
    host.setAttribute('data-image-source-prompt', 'true');
    document.body.appendChild(host);

    const root = createRoot(host);
    let settled = false;

    const finish = (value) => {
      if (settled) return;
      settled = true;
      root.unmount();
      host.remove();
      resolve(value);
    };

    root.render(
      createElement(ImageSourceSheet, {
        onSelect: finish,
        onCancel: () => finish(null),
      })
    );
  });

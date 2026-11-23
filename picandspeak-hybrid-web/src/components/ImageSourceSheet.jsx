import { useEffect } from 'react';
import './imageSourceSheet.css';

function ImageSourceSheet({ onSelect, onCancel }) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onCancel]);

  return (
    <div className="image-source-sheet" role="dialog" aria-modal="true" aria-label="사진 첨부">
      <button
        type="button"
        className="image-source-sheet-backdrop"
        aria-label="닫기"
        onClick={onCancel}
      />
      <div className="image-source-sheet-panel">
        <div className="image-source-sheet-handle" aria-hidden="true" />
        <p className="image-source-sheet-title">사진 첨부</p>

        <div className="image-source-sheet-menu" role="list">
          <button
            type="button"
            className="image-source-option"
            role="listitem"
            onClick={() => onSelect('photos')}
          >
            <span className="image-source-option-icon photos" aria-hidden="true">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.75}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </span>
            <span className="image-source-option-label">갤러리</span>
            <span className="image-source-option-chevron" aria-hidden="true">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </button>

          <button
            type="button"
            className="image-source-option"
            role="listitem"
            onClick={() => onSelect('camera')}
          >
            <span className="image-source-option-icon camera" aria-hidden="true">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.75}
                  d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.75}
                  d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </span>
            <span className="image-source-option-label">카메라</span>
            <span className="image-source-option-chevron" aria-hidden="true">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </button>
        </div>

        <button type="button" className="image-source-sheet-cancel" onClick={onCancel}>
          취소
        </button>
      </div>
    </div>
  );
}

export default ImageSourceSheet;

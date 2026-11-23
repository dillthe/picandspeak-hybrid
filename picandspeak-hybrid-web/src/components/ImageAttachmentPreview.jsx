import './imageAttachmentPreview.css';
import SessionOnlyImageNotice from './SessionOnlyImageNotice';

function ImageAttachmentPreview({ imagePreview, onRemove, disabled = false, removeIcon }) {
  if (!imagePreview) return null;

  return (
    <div className="composer-image-preview-group">
      <div className="image-preview">
        <img
          src={imagePreview}
          alt="Image preview"
        />
        <button
          onClick={onRemove}
          className="image-remove-btn"
          disabled={disabled}
          type="button"
        >
          {removeIcon}
        </button>
      </div>
      <SessionOnlyImageNotice />
    </div>
  );
}

export default ImageAttachmentPreview;

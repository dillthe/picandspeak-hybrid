import './conversationComposer.css';
import ImageAttachmentPreview from './ImageAttachmentPreview';

function ConversationComposer({
  imagePreview,
  onRemoveImage,
  removeIcon,
  uploading = false,
  isProcessingImage = false,
  onPickImage,
  attachIcon,
  textareaRef,
  userInput,
  onUserInputChange,
  placeholder,
  maxLength,
  onKeyDown,
  onSend,
  sendDisabled = false,
  sendContent,
  footer,
}) {
  return (
    <div className="input-section">
      <div className="input-wrapper">
        <div className="input-group">
          <div className="input-row">
            {imagePreview ? (
              <ImageAttachmentPreview
                imagePreview={imagePreview}
                onRemove={onRemoveImage}
                disabled={uploading}
                removeIcon={removeIcon}
              />
            ) : (
              <button
                type="button"
                className="attach-button"
                onClick={onPickImage}
                disabled={uploading || isProcessingImage}
                aria-busy={isProcessingImage}
                aria-label="Attach image"
              >
                <span className="attach-button-icon">
                  {isProcessingImage ? (
                    <div className="attach-button-spinner" aria-hidden="true" />
                  ) : (
                    attachIcon
                  )}
                </span>
              </button>
            )}

            <div className="input-capsule">
              <div className="message-input-wrapper">
                <textarea
                  ref={textareaRef}
                  value={userInput}
                  onChange={(e) => onUserInputChange(e.target.value)}
                  placeholder={placeholder}
                  className="message-textarea"
                  maxLength={maxLength}
                  disabled={uploading}
                  onKeyDown={onKeyDown}
                  rows={1}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onSend}
              disabled={sendDisabled}
              className="send-button"
              aria-label="Send message"
            >
              {sendContent}
            </button>
          </div>

          {footer}
        </div>
      </div>
    </div>
  );
}

export default ConversationComposer;

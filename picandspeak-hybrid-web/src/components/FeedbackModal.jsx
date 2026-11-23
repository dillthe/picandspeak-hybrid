import { useEffect, useState } from 'react';
import { MAX_PROMPT_LENGTH } from '../constants/inputLimits';
import { getFeedbackCopy } from '../utils/language';
import './FeedbackModal.css';

function FeedbackModal({ onClose, onSubmit, sending, error, lang }) {
  const [message, setMessage] = useState('');
  const copy = getFeedbackCopy(lang);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !sending) {
        onClose();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, sending]);

  const trimmed = message.trim();
  const canSend = trimmed.length > 0 && !sending;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canSend) return;
    onSubmit(trimmed);
  };

  return (
    <div className="feedback-modal" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
      <button
        type="button"
        className="feedback-modal-backdrop"
        aria-label={copy.closeAria}
        onClick={sending ? undefined : onClose}
        disabled={sending}
      />
      <div className="feedback-modal-panel">
        <h2 id="feedback-title" className="feedback-modal-title">
          {copy.title}
        </h2>
        <p className="feedback-modal-subtitle">
          {copy.subtitle}
        </p>

        <form onSubmit={handleSubmit} className="feedback-modal-form">
          <textarea
            className="feedback-modal-textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, MAX_PROMPT_LENGTH))}
            placeholder={copy.placeholder}
            rows={5}
            maxLength={MAX_PROMPT_LENGTH}
            disabled={sending}
            autoFocus
          />
          {error && (
            <p className="feedback-modal-error" role="alert">
              {error}
            </p>
          )}
          <div className="feedback-modal-actions">
            <button
              type="button"
              className="feedback-modal-cancel"
              onClick={onClose}
              disabled={sending}
            >
              {copy.cancel}
            </button>
            <button
              type="submit"
              className="feedback-modal-send"
              disabled={!canSend}
            >
              {sending ? copy.sending : copy.send}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default FeedbackModal;

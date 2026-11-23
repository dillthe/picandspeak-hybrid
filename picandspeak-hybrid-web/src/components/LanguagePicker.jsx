import { useEffect, useMemo, useRef, useState } from 'react';
import './LanguagePicker.css';

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English', short: 'EN', flag: '🇺🇸' },
  { value: 'ko', label: '한국어', short: 'KO', flag: '🇰🇷' },
  { value: 'es', label: 'Español', short: 'ES', flag: '🇪🇸' },
];

function LanguagePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const selected = useMemo(
    () => LANGUAGE_OPTIONS.find((opt) => opt.value === value) || LANGUAGE_OPTIONS[0],
    [value]
  );

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleSelect = (nextValue) => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <div className="lang-picker" ref={rootRef}>
      <button
        type="button"
        className={`lang-picker-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Language"
      >
        <span className="lang-picker-trigger-flag" aria-hidden="true">
          {selected.flag}
        </span>
        <span className="lang-picker-trigger-label">{selected.short}</span>
        <svg
          className="lang-picker-chevron"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      <div
        className={`lang-picker-menu ${open ? 'open' : ''}`}
        role="listbox"
        aria-label="Language"
      >
        {LANGUAGE_OPTIONS.map((option) => {
          const isSelected = option.value === selected.value;
          return (
            <button
              key={option.value}
              type="button"
              className={`lang-picker-option ${isSelected ? 'selected' : ''}`}
              onClick={() => handleSelect(option.value)}
              role="option"
              aria-selected={isSelected}
            >
              <span className="lang-picker-option-main">
                <span className="lang-picker-option-flag" aria-hidden="true">
                  {option.flag}
                </span>
                <span className="lang-picker-option-label">{option.label}</span>
              </span>
              {isSelected && (
                <svg
                  className="lang-picker-check"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.6}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default LanguagePicker;

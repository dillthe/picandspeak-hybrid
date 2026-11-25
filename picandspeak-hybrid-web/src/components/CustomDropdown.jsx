import { useEffect, useMemo, useRef, useState } from 'react';
import './CustomDropdown.css';

function CustomDropdown({
  id,
  value,
  onChange,
  disabled,
  options,
  emptyLabel = '',
  variant = 'default',
  menuMinWidth = '100%',
  menuAlign = 'start',
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  const selectedLabel = useMemo(
    () => options.find((option) => option.value === value)?.label || emptyLabel,
    [emptyLabel, options, value]
  );

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!dropdownRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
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

  const isDisabled = disabled || options.length === 0;

  return (
    <div className={`custom-dropdown ${variant}`} ref={dropdownRef}>
      <button
        id={id}
        type="button"
        className={`custom-dropdown-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        disabled={isDisabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="custom-dropdown-value">{selectedLabel}</span>
        <svg className="custom-dropdown-chevron" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      <div
        className={`custom-dropdown-menu ${open ? 'open' : ''} ${
          menuAlign === 'end' ? 'align-end' : ''
        }`}
        role="listbox"
        aria-labelledby={id}
        style={{ width: `max(100%, ${menuMinWidth})` }}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`custom-dropdown-option ${value === option.value ? 'selected' : ''}`}
            onClick={() => handleSelect(option.value)}
            role="option"
            aria-selected={value === option.value}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default CustomDropdown;

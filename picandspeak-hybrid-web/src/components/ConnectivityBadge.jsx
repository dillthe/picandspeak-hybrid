import { useEffect, useRef, useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { getConnectivityCopy } from '../utils/language';
import './ConnectivityBadge.css';

function ConnectivityBadge({ lang }) {
  const online = useOnlineStatus();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const copy = getConnectivityCopy(lang);

  const label = online ? copy.cloudLabel : copy.onDeviceLabel;
  const hint = online ? copy.cloudHint : copy.onDeviceHint;
  const aria = online ? copy.cloudAria : copy.onDeviceAria;

  useEffect(() => {
    if (!open) return undefined;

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
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [online]);

  return (
    <div className="connectivity-badge" ref={rootRef}>
      <button
        type="button"
        className={`connectivity-badge-trigger ${online ? 'cloud' : 'on-device'} ${
          open ? 'open' : ''
        }`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={aria}
        title={hint}
      >
        <span className="connectivity-badge-dot" aria-hidden="true" />
        <span className="connectivity-badge-label">{label}</span>
      </button>

      {open && (
        <div className="connectivity-badge-tip" role="status">
          {hint}
        </div>
      )}
    </div>
  );
}

export default ConnectivityBadge;

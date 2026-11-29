/**
 * ConfirmModal.jsx — Reusable confirmation / notice dialog.
 *
 * Used for:
 *  - Confirming overwrite of existing save on New Game
 *  - Confirming Restart inside Pause menu
 *  - Gentle notice for corrupt/unknown save offering New Game
 */
import React, { useState, useEffect } from 'react';

export default function ConfirmModal({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}) {
  const [selected, setSelected] = useState(0); // 0 = confirm, 1 = cancel

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') return; // handled by Overlay top-panel stack
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelected(0);
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight' || e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        if (cancelLabel) setSelected(1);
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (selected === 0 || !cancelLabel) onConfirm();
        else onCancel?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, cancelLabel, onConfirm, onCancel]);

  return (
    <div style={backdropStyle}>
      <div style={modalStyle}>
        <h3 style={titleStyle}>{title}</h3>
        <p style={msgStyle}>{message}</p>
        <div style={btnRowStyle}>
          <button
            type="button"
            onMouseEnter={() => setSelected(0)}
            onClick={onConfirm}
            style={btnStyle(selected === 0, true)}
          >
            {confirmLabel}
          </button>
          {cancelLabel && (
            <button
              type="button"
              onMouseEnter={() => setSelected(1)}
              onClick={onCancel}
              style={btnStyle(selected === 1, false)}
            >
              {cancelLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const backdropStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  inset: 0,
  background: 'rgba(5, 6, 12, 0.82)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 30,
};

const modalStyle = {
  width: '440px',
  maxWidth: '90%',
  background: 'rgba(15, 17, 30, 0.98)',
  border: '1px solid rgba(115, 135, 180, 0.4)',
  borderRadius: '10px',
  padding: '26px 30px',
  fontFamily: 'Georgia, serif',
  color: '#dce4f2',
  textAlign: 'center',
  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.8)',
};

const titleStyle = {
  fontSize: '21px',
  margin: '0 0 12px',
  color: '#e5ecf8',
};

const msgStyle = {
  fontSize: '15px',
  lineHeight: '1.55',
  color: '#a3b1c8',
  margin: '0 0 22px',
};

const btnRowStyle = {
  display: 'flex',
  justifyContent: 'center',
  gap: '14px',
};

const btnStyle = (active, primary) => ({
  padding: '9px 20px',
  borderRadius: '6px',
  border: `1px solid ${active ? '#9db6e6' : 'rgba(110, 130, 170, 0.3)'}`,
  background: active
    ? primary ? 'rgba(110, 140, 200, 0.35)' : 'rgba(90, 105, 135, 0.3)'
    : 'rgba(22, 26, 42, 0.7)',
  color: '#e8eef8',
  fontFamily: 'Georgia, serif',
  fontSize: '15px',
  cursor: 'pointer',
});

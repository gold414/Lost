/**
 * ControlsHint.jsx — Shows control instructions on first scene load.
 *
 * Fades out after 8 seconds or any key press.
 * Pauses timer while a higher UI panel is open, respects reducedMotion.
 */
import React, { useEffect, useState } from 'react';
import { useStore } from '../store';

export default function ControlsHint({ onDismiss, isPaused }) {
  const state = useStore();
  const reducedMotion = Boolean(state.settings?.reducedMotion);
  const [opacity, setOpacity] = useState(1);

  useEffect(() => {
    if (isPaused) return;

    const fadeDelay = reducedMotion ? 0 : 600;

    // Fade out after 8 seconds
    const timer = setTimeout(() => {
      setOpacity(0);
      setTimeout(onDismiss, fadeDelay);
    }, 8000);

    // Or dismiss on any key press
    const onKey = () => {
      setOpacity(0);
      setTimeout(onDismiss, fadeDelay);
    };
    window.addEventListener('keydown', onKey, { once: true });

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDismiss, isPaused, reducedMotion]);

  return (
    <div
      style={{
        ...panelStyle,
        opacity,
        transition: reducedMotion ? 'none' : 'opacity 0.6s ease',
      }}
    >
      <div style={titleStyle}>Controls</div>
      <div style={rowStyle}>
        <span style={keyStyle}>A / D</span>
        <span style={descStyle}>or</span>
        <span style={keyStyle}>← / →</span>
        <span style={descStyle}>Move</span>
      </div>
      <div style={rowStyle}>
        <span style={keyStyle}>E</span>
        <span style={descStyle}>Interact</span>
      </div>
      <div style={rowStyle}>
        <span style={keyStyle}>W / S</span>
        <span style={descStyle}>or</span>
        <span style={keyStyle}>↑ / ↓</span>
        <span style={descStyle}>Menu / Benches / Doorways</span>
      </div>
      <div style={rowStyle}>
        <span style={keyStyle}>J</span>
        <span style={descStyle}>Journal</span>
        <span style={keyStyle}>Esc</span>
        <span style={descStyle}>Pause</span>
      </div>
      <div style={footerStyle}>Press any key to dismiss</div>
    </div>
  );
}

const panelStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  background: 'rgba(10, 10, 20, 0.88)',
  border: '1px solid rgba(100, 120, 160, 0.25)',
  borderRadius: '12px',
  padding: '32px 48px',
  textAlign: 'center',
};

const titleStyle = {
  fontFamily: 'Georgia, serif',
  fontSize: '24px',
  color: '#c8d0e0',
  marginBottom: '24px',
};

const rowStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '12px',
  marginBottom: '12px',
};

const keyStyle = {
  fontFamily: 'monospace',
  fontSize: '16px',
  color: '#e0e8f0',
  background: 'rgba(60, 70, 100, 0.4)',
  padding: '4px 12px',
  borderRadius: '4px',
  border: '1px solid rgba(100, 120, 160, 0.3)',
};

const descStyle = {
  fontFamily: 'Georgia, serif',
  fontSize: '15px',
  color: '#8899aa',
};

const footerStyle = {
  fontFamily: 'Georgia, serif',
  fontSize: '12px',
  color: '#556677',
  marginTop: '20px',
  fontStyle: 'italic',
};

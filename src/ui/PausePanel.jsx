/**
 * PausePanel.jsx — Pause menu (Esc).
 *
 * Includes:
 *  - Resume
 *  - Volume slider
 *  - Mute toggle
 *  - Reduced motion toggle
 *  - Restart (opens confirmation dialog)
 */
import React, { useState, useEffect, useCallback } from 'react';
import store, { useStore } from '../store';
import bus from '../bus';

const ITEMS = ['resume', 'volume', 'mute', 'reducedMotion', 'restart'];

export default function PausePanel({ onResume, onRequestRestart }) {
  const state = useStore();
  const settings = state.settings || { volume: 0.8, muted: false, reducedMotion: false };
  const [selected, setSelected] = useState(0);

  const updateSetting = useCallback((key, value) => {
    store.state.settings[key] = value;
    bus.emit('settings:changed', store.getSnapshot().settings);
  }, []);

  const activate = useCallback((id) => {
    if (id === 'resume') onResume();
    if (id === 'mute') updateSetting('muted', !settings.muted);
    if (id === 'reducedMotion') updateSetting('reducedMotion', !settings.reducedMotion);
    if (id === 'restart') onRequestRestart();
  }, [onResume, onRequestRestart, settings.muted, settings.reducedMotion, updateSetting]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') return; // Handled by Overlay top-panel stack

      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelected((i) => Math.max(0, i - 1));
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelected((i) => Math.min(ITEMS.length - 1, i + 1));
      } else if (ITEMS[selected] === 'volume' && (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft')) {
        if (e.target?.tagName === 'INPUT' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
        e.preventDefault();
        e.stopPropagation();
        updateSetting('volume', Math.max(0, Math.round((settings.volume - 0.1) * 10) / 10));
      } else if (ITEMS[selected] === 'volume' && (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight')) {
        if (e.target?.tagName === 'INPUT' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
        e.preventDefault();
        e.stopPropagation();
        updateSetting('volume', Math.min(1, Math.round((settings.volume + 0.1) * 10) / 10));
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        activate(ITEMS[selected]);
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, settings.volume, updateSetting, activate]);

  const volPercent = Math.round((settings.volume ?? 0.8) * 100);

  return (
    <div style={backdropStyle}>
      <div style={cardStyle}>
        <h2 style={titleStyle}>Paused</h2>

        <button
          type="button"
          style={rowStyle(selected === 0)}
          onMouseEnter={() => setSelected(0)}
          onClick={onResume}
        >
          <span>Resume</span>
          <span style={valStyle}>[Esc]</span>
        </button>

        <div
          style={rowStyle(selected === 1)}
          onMouseEnter={() => setSelected(1)}
        >
          <span>Volume</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => updateSetting('volume', parseFloat(e.target.value))}
              aria-label="Volume"
              style={{ accentColor: '#8fa8d8', cursor: 'pointer' }}
            />
            <span style={valStyle}>{volPercent}%</span>
          </div>
        </div>

        <button
          type="button"
          style={rowStyle(selected === 2)}
          onMouseEnter={() => setSelected(2)}
          onClick={() => activate('mute')}
        >
          <span>Mute Audio</span>
          <span style={valStyle}>{settings.muted ? 'Muted' : 'On'}</span>
        </button>

        <button
          type="button"
          style={rowStyle(selected === 3)}
          onMouseEnter={() => setSelected(3)}
          onClick={() => activate('reducedMotion')}
        >
          <span>Reduced Motion</span>
          <span style={valStyle}>{settings.reducedMotion ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          style={{ ...rowStyle(selected === 4), color: '#e2a3a3' }}
          onMouseEnter={() => setSelected(4)}
          onClick={() => activate('restart')}
        >
          <span>Restart Journey</span>
          <span style={valStyle}>▸</span>
        </button>

        <div style={footerStyle}>
          [W/S] Navigate · [A/D] Adjust Volume · [E] Select · [Esc] Resume
        </div>
      </div>
    </div>
  );
}

const backdropStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  inset: 0,
  background: 'rgba(6, 7, 14, 0.78)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const cardStyle = {
  width: '440px',
  maxWidth: '90%',
  background: 'rgba(14, 16, 28, 0.96)',
  border: '1px solid rgba(110, 130, 175, 0.35)',
  borderRadius: '10px',
  padding: '28px 32px',
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  fontFamily: 'Georgia, serif',
  color: '#d8e0ee',
  boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7)',
};

const titleStyle = {
  fontSize: '26px',
  textAlign: 'center',
  margin: '0 0 10px',
  color: '#c8d4e8',
  letterSpacing: '2px',
};

const rowStyle = (active) => ({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '10px 14px',
  borderRadius: '6px',
  border: `1px solid ${active ? '#8aa4d6' : 'rgba(100, 120, 160, 0.2)'}`,
  background: active ? 'rgba(95, 118, 168, 0.22)' : 'rgba(20, 24, 38, 0.6)',
  color: '#d8e0ee',
  fontFamily: 'Georgia, serif',
  fontSize: '16px',
  cursor: 'pointer',
  outline: 'none',
});

const valStyle = {
  fontSize: '14px',
  color: '#93a6c8',
  minWidth: '48px',
  textAlign: 'right',
};

const footerStyle = {
  marginTop: '10px',
  textAlign: 'center',
  fontSize: '12px',
  color: '#667788',
};

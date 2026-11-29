/**
 * PhotoPuzzleModal.jsx — Mantelpiece Photo Puzzle in The House.
 *
 * - Four code-drawn SVG photos ordered by candles (3, 4, 5, 6) and rising height marks.
 * - Supports mouse (click two cards to swap) & keyboard (A/D or ←/→, E/Space swap, Enter check, Esc close).
 * - Gentle hint appears after 2 wrong tries.
 * - Solving opens the stopped clock, reveals the Family Photo (Clue #2), and saves at once.
 */
import React, { useState, useEffect, useCallback } from 'react';
import bus from '../bus';
import { useStore } from '../store';

const PHOTO_DATA = [
  { id: 0, candles: 3, heightY: 56 },
  { id: 1, candles: 4, heightY: 46 },
  { id: 2, candles: 5, heightY: 36 },
  { id: 3, candles: 6, heightY: 26 },
];

function PhotoCardSvg({ candles, heightY }) {
  const candleXs = Array.from({ length: candles }, (_, i) => {
    const span = (candles - 1) * 9;
    return 50 - span / 2 + i * 9;
  });

  return (
    <svg viewBox="0 0 100 110" style={{ width: '100%', height: '130px', display: 'block' }}>
      {/* Warm sepia backdrop */}
      <rect x="0" y="0" width="100" height="110" rx="3" fill="#2c2218" />
      {/* Doorframe with rising height marks on the left */}
      <line x1="16" y1="18" x2="16" y2="92" stroke="#6c5840" strokeWidth="2" />
      {[56, 46, 36, 26].map((y) => (
        <line
          key={y}
          x1="12"
          y1={y}
          x2={y === heightY ? '24' : '19'}
          y2={y}
          stroke={y === heightY ? '#f0c76e' : '#7b654a'}
          strokeWidth={y === heightY ? '2.2' : '1'}
        />
      ))}
      {/* Small silhouette standing beside mark */}
      <circle cx="33" cy={heightY + 6} r="5.5" fill="#18120c" />
      <path d={`M26,${heightY + 13} Q33,${heightY + 11} 40,${heightY + 13} L42,92 L24,92 Z`} fill="#18120c" />

      {/* Table & cake */}
      <rect x="44" y="84" width="44" height="8" rx="1" fill="#463423" />
      <rect x="48" y="69" width="36" height="15" rx="2" fill="#8b6645" />
      <rect x="48" y="69" width="36" height="4" rx="1" fill="#d9c6a3" />

      {/* Candles (3, 4, 5, or 6) */}
      {candleXs.map((cx, idx) => (
        <g key={idx}>
          <rect x={cx + 14} y="59" width="2.5" height="10" fill="#e8dcc4" />
          <ellipse cx={cx + 15.2} cy="56" rx="2" ry="3.2" fill="#ffd97d" />
        </g>
      ))}
    </svg>
  );
}

function FamilyPhotoSvg() {
  return (
    <svg viewBox="0 0 220 140" style={{ width: '240px', height: '150px', display: 'block', margin: '0 auto 14px' }}>
      <rect x="0" y="0" width="220" height="140" rx="4" fill="#3a2c1d" stroke="#b99352" strokeWidth="3" />
      {/* Sunlit doorway */}
      <rect x="65" y="14" width="90" height="114" fill="#d9b26f" opacity="0.72" />
      {/* Two taller figures + one smaller figure in center */}
      <circle cx="88" cy="52" r="10" fill="#231911" />
      <path d="M74,64 L102,64 L106,128 L70,128 Z" fill="#231911" />
      <circle cx="132" cy="55" r="9.5" fill="#231911" />
      <path d="M119,66 L145,66 L148,128 L116,128 Z" fill="#231911" />
      {/* Small silhouette in front */}
      <circle cx="110" cy="82" r="7.5" fill="#17100a" />
      <path d="M100,91 L120,91 L122,128 L98,128 Z" fill="#17100a" />
    </svg>
  );
}

export default function PhotoPuzzleModal({ onClose }) {
  const state = useStore();
  const alreadySolved = state.puzzles.includes('house_photos');

  const [order, setOrder] = useState([1, 3, 0, 2]);
  const [cursor, setCursor] = useState(0);
  const [grabbed, setGrabbed] = useState(null);
  const [wrongTries, setWrongTries] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [solved, setSolved] = useState(alreadySolved);

  const swapAt = useCallback((a, b) => {
    if (a === b) return;
    setOrder((prev) => {
      const next = [...prev];
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
    setStatusMsg('');
  }, []);

  const handleCardAction = useCallback((idx) => {
    if (solved) return;
    if (grabbed === null) {
      setGrabbed(idx);
    } else {
      swapAt(grabbed, idx);
      setGrabbed(null);
    }
  }, [grabbed, solved, swapAt]);

  const checkOrder = useCallback(() => {
    if (solved) return;
    const isCorrect = order.every((val, idx) => val === idx);
    if (isCorrect) {
      setSolved(true);
      setStatusMsg('');
      bus.emit('puzzle:solved', { id: 'house_photos' });
      bus.emit('clue:found', { id: 2 });
    } else {
      setWrongTries((n) => n + 1);
      setStatusMsg('Not quite — the order still feels out of place.');
    }
  }, [order, solved]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') return; // Handled by Overlay top-panel stack

      if (solved) {
        if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
        return;
      }

      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        setCursor((c) => Math.max(0, c - 1));
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        setCursor((c) => Math.min(3, c + 1));
      } else if (e.key === 'e' || e.key === 'E' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        handleCardAction(cursor);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        checkOrder();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cursor, solved, handleCardAction, checkOrder, onClose]);

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={cardStyle} onClick={(e) => e.stopPropagation()}>
        {solved ? (
          <div style={{ textAlign: 'center' }}>
            <h2 style={titleStyle}>Behind the Stopped Clock</h2>
            <FamilyPhotoSvg />
            <p style={descStyle}>
              The mantelpiece latch clicks open inside the pendulum clock, revealing a warm family photograph in a sunlit doorway.
            </p>
            <button type="button" onClick={onClose} style={primaryBtn}>
              [E / Esc] Keep Photograph
            </button>
          </div>
        ) : (
          <>
            <div style={headRow}>
              <h2 style={titleStyle}>Mantelpiece Photographs</h2>
              <button type="button" onClick={onClose} style={closeBtn}>
                [Esc] Close
              </button>
            </div>
            <p style={descStyle}>
              Arrange the four faded photographs in chronological order from left to right.
            </p>

            <div style={gridStyle}>
              {order.map((photoId, idx) => {
                const photo = PHOTO_DATA[photoId];
                const isCursor = idx === cursor;
                const isGrabbed = idx === grabbed;
                return (
                  <button
                    key={photoId}
                    type="button"
                    onMouseEnter={() => setCursor(idx)}
                    onClick={() => handleCardAction(idx)}
                    style={{
                      ...frameBtnStyle,
                      borderColor: isGrabbed ? '#ffd97d' : isCursor ? '#b99352' : '#4a3a28',
                      transform: isGrabbed ? 'translateY(-6px)' : 'none',
                      boxShadow: isGrabbed ? '0 8px 20px rgba(240, 199, 110, 0.25)' : 'none',
                    }}
                  >
                    <PhotoCardSvg candles={photo.candles} heightY={photo.heightY} />
                    <div style={captionStyle}>
                      {isGrabbed ? 'Swap with...' : `Slot ${idx + 1}`}
                    </div>
                  </button>
                );
              })}
            </div>

            {statusMsg && <div style={warnStyle}>{statusMsg}</div>}
            {wrongTries >= 2 && (
              <div style={hintBoxStyle}>
                Hint: Count the glowing candles on each cake (3, 4, 5, 6) and watch the height marks climb from left to right.
              </div>
            )}

            <div style={actionsStyle}>
              <span style={controlsText}>
                [A/D] Select · [E] Pick/Swap · [Enter] Check
              </span>
              <button type="button" onClick={checkOrder} style={primaryBtn}>
                Check Order
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const backdropStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  inset: 0,
  background: 'rgba(8, 6, 4, 0.8)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 24,
};

const cardStyle = {
  width: '620px',
  maxWidth: '92%',
  background: 'rgba(24, 18, 13, 0.97)',
  border: '1px solid rgba(196, 152, 84, 0.45)',
  borderRadius: '10px',
  padding: '24px 28px',
  fontFamily: 'Georgia, serif',
  color: '#e8dcc6',
  boxShadow: '0 22px 60px rgba(0, 0, 0, 0.8)',
};

const headRow = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '6px',
};

const titleStyle = { fontSize: '22px', color: '#f0d8a8', margin: '0 0 8px' };
const descStyle = { fontSize: '14px', color: '#bba98c', margin: '0 0 18px', lineHeight: '1.5' };

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, 1fr)',
  gap: '12px',
  marginBottom: '16px',
};

const frameBtnStyle = {
  background: '#1c150f',
  border: '2px solid',
  borderRadius: '6px',
  padding: '8px',
  cursor: 'pointer',
  outline: 'none',
  transition: 'transform 0.15s ease',
};

const captionStyle = {
  marginTop: '6px',
  fontSize: '12px',
  color: '#c9b38f',
  fontFamily: 'Georgia, serif',
};

const warnStyle = {
  fontSize: '13px',
  color: '#e2a38a',
  marginBottom: '8px',
};

const hintBoxStyle = {
  fontSize: '13px',
  fontStyle: 'italic',
  color: '#f2d388',
  background: 'rgba(180, 140, 65, 0.14)',
  borderLeft: '2px solid #d9b05b',
  padding: '8px 12px',
  marginBottom: '12px',
};

const actionsStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginTop: '8px',
};

const controlsText = { fontSize: '12px', color: '#8f7d65' };

const primaryBtn = {
  background: 'rgba(185, 142, 68, 0.28)',
  border: '1px solid #d9b05b',
  borderRadius: '6px',
  padding: '8px 18px',
  color: '#f5e4be',
  fontFamily: 'Georgia, serif',
  fontSize: '14px',
  cursor: 'pointer',
};

const closeBtn = {
  background: 'transparent',
  border: '1px solid rgba(185, 150, 95, 0.3)',
  borderRadius: '4px',
  padding: '4px 10px',
  color: '#bfa988',
  fontFamily: 'Georgia, serif',
  fontSize: '12px',
  cursor: 'pointer',
};

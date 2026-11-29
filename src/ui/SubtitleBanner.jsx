/**
 * SubtitleBanner.jsx — Accessible subtitle display for spatial whispers.
 *
 * Ensures every whisper is completely understandable without sound,
 * subtly indicating left/right direction without adding HUD clutter.
 */
import React from 'react';

export default function SubtitleBanner({ subtitle }) {
  if (!subtitle) return null;

  const align =
    subtitle.side === 'left'
      ? 'flex-start'
      : subtitle.side === 'right'
        ? 'flex-end'
        : 'center';

  const sideArrow =
    subtitle.side === 'left' ? '‹ ' : subtitle.side === 'right' ? ' ›' : '';

  return (
    <div style={{ ...wrapStyle, justifyContent: align }}>
      <div style={cardStyle}>
        <div style={speakerStyle}>
          {subtitle.side === 'left' ? `${sideArrow}${subtitle.speaker}` : subtitle.side === 'right' ? `${subtitle.speaker}${sideArrow}` : subtitle.speaker}
        </div>
        <div style={textStyle}>{subtitle.text}</div>
      </div>
    </div>
  );
}

const wrapStyle = {
  pointerEvents: 'none',
  position: 'absolute',
  bottom: '34px',
  left: '6%',
  right: '6%',
  display: 'flex',
  zIndex: 16,
};

const cardStyle = {
  maxWidth: '560px',
  background: 'rgba(8, 10, 18, 0.84)',
  border: '1px solid rgba(185, 165, 125, 0.28)',
  borderRadius: '6px',
  padding: '10px 18px',
  fontFamily: 'Georgia, serif',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
};

const speakerStyle = {
  fontSize: '11px',
  letterSpacing: '1.5px',
  textTransform: 'uppercase',
  color: '#ccb68e',
  marginBottom: '3px',
};

const textStyle = {
  fontSize: '16px',
  fontStyle: 'italic',
  color: '#e8e2d5',
  lineHeight: '1.45',
};

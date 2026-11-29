/**
 * JournalPanel.jsx — Memory Journal (J), styled as a worn notebook.
 *
 * Displays collected clues (with evolving notes) and dynamic notebook entries.
 * Never reveals the Garden twist before the Garden.
 */
import React from 'react';
import { useStore } from '../store';
import clues from '../content/clues';
import { buildJournalEntries } from '../content/journal';

export default function JournalPanel({ onClose }) {
  const state = useStore();
  const collected = Array.isArray(state.clues) ? state.clues : [];
  const whispers = Array.isArray(state.whispers) ? state.whispers : [];
  const entries = buildJournalEntries(state);

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div style={notebookStyle} onClick={(e) => e.stopPropagation()}>
        {/* Worn stitched spine */}
        <div style={spineStyle} />

        {/* Left Page: Clues */}
        <div style={pageStyle}>
          <div style={headerRowStyle}>
            <h2 style={pageTitleStyle}>Fragments Found</h2>
            <span style={countStyle}>{collected.length} / {clues.length}</span>
          </div>

          <div style={listStyle}>
            {clues.map((clue) => {
              const found = collected.includes(clue.id);
              const evolvedNotes = found
                ? (clue.evolvedText || []).filter((e) => {
                    if (e.requiresClue && !collected.includes(e.requiresClue)) return false;
                    if (e.requiresWhisper && !whispers.includes(e.requiresWhisper)) return false;
                    return true;
                  })
                : [];

              return (
                <div
                  key={clue.id}
                  style={{
                    ...clueCardStyle,
                    opacity: found ? 1 : 0.45,
                  }}
                >
                  <div style={clueHeaderStyle}>
                    <span style={clueNameStyle}>
                      {found ? `${clue.id}. ${clue.name}` : `${clue.id}. ? ? ?`}
                    </span>
                    <span style={areaTagStyle}>{clue.area}</span>
                  </div>
                  {found ? (
                    <>
                      <p style={clueDescStyle}>{clue.description}</p>
                      <p style={inkNoteStyle}>“{clue.journalText}”</p>
                      {evolvedNotes.map((note, idx) => (
                        <p key={idx} style={evolvedNoteStyle}>↳ {note.text}</p>
                      ))}
                    </>
                  ) : (
                    <p style={missingStyle}>Page still blank...</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Page: Evolving Entries */}
        <div style={pageStyle}>
          <div style={headerRowStyle}>
            <h2 style={pageTitleStyle}>Notebook</h2>
            <button type="button" onClick={onClose} style={closeBtnStyle}>
              [J / Esc] Close
            </button>
          </div>

          <div style={listStyle}>
            {entries.map((entry) => (
              <div key={entry.id} style={entryCardStyle}>
                <div style={clueHeaderStyle}>
                  <span style={entryTitleStyle}>{entry.title}</span>
                  <span style={areaTagStyle}>{entry.tag}</span>
                </div>
                <p style={entryBodyStyle}>{entry.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const backdropStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  inset: 0,
  background: 'rgba(5, 6, 12, 0.72)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const notebookStyle = {
  position: 'relative',
  width: '86%',
  maxWidth: '940px',
  height: '78%',
  maxHeight: '560px',
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  backgroundColor: '#ede0c8',
  backgroundImage:
    'repeating-linear-gradient(transparent, transparent 27px, rgba(130, 108, 82, 0.14) 28px)',
  border: '3px solid #594433',
  borderRadius: '10px',
  boxShadow: '0 22px 60px rgba(0, 0, 0, 0.75), inset 0 0 48px rgba(105, 76, 48, 0.25)',
  color: '#2d231a',
  overflow: 'hidden',
};

const spineStyle = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  left: '50%',
  width: '18px',
  transform: 'translateX(-50%)',
  background: 'linear-gradient(90deg, rgba(60,42,24,0.22), rgba(35,24,14,0.38), rgba(60,42,24,0.22))',
  pointerEvents: 'none',
  zIndex: 2,
};

const pageStyle = {
  padding: '26px 32px',
  overflowY: 'auto',
  fontFamily: 'Georgia, serif',
};

const headerRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  borderBottom: '1px solid rgba(110, 75, 52, 0.35)',
  paddingBottom: '8px',
  marginBottom: '16px',
};

const pageTitleStyle = {
  fontSize: '21px',
  color: '#342417',
  fontWeight: 'bold',
  margin: 0,
};

const countStyle = {
  fontSize: '13px',
  color: '#6b5340',
  fontStyle: 'italic',
};

const closeBtnStyle = {
  background: 'transparent',
  border: '1px solid rgba(90, 66, 45, 0.35)',
  borderRadius: '4px',
  padding: '3px 8px',
  fontFamily: 'Georgia, serif',
  fontSize: '12px',
  color: '#523b29',
  cursor: 'pointer',
};

const listStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '14px',
};

const clueCardStyle = {
  borderBottom: '1px dashed rgba(120, 92, 65, 0.28)',
  paddingBottom: '10px',
};

const clueHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '4px',
};

const clueNameStyle = {
  fontSize: '16px',
  fontWeight: 'bold',
  color: '#2c1f14',
};

const areaTagStyle = {
  fontSize: '11px',
  textTransform: 'uppercase',
  letterSpacing: '1px',
  color: '#7a5d46',
};

const clueDescStyle = {
  fontSize: '13px',
  color: '#46372a',
  lineHeight: '1.45',
  margin: '2px 0 4px',
};

const inkNoteStyle = {
  fontSize: '13px',
  fontStyle: 'italic',
  color: '#543c2c',
  lineHeight: '1.45',
  margin: 0,
};

const evolvedNoteStyle = {
  fontSize: '13px',
  color: '#6b3e26',
  lineHeight: '1.45',
  marginTop: '6px',
  paddingLeft: '8px',
  borderLeft: '2px solid rgba(120, 68, 42, 0.45)',
};

const missingStyle = {
  fontSize: '13px',
  fontStyle: 'italic',
  color: '#78624d',
  margin: '2px 0',
};

const entryCardStyle = {
  background: 'rgba(255, 249, 236, 0.38)',
  borderLeft: '2px solid #8a4b38',
  padding: '10px 12px',
  borderRadius: '0 4px 4px 0',
};

const entryTitleStyle = {
  fontSize: '15px',
  fontWeight: 'bold',
  color: '#342316',
};

const entryBodyStyle = {
  fontSize: '14px',
  color: '#3c2d20',
  lineHeight: '1.55',
  marginTop: '4px',
};

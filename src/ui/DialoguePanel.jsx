/**
 * DialoguePanel.jsx — Typewriter dialogue with skip and choices.
 *
 * - Typewriter character reveal (instant if reducedMotion is enabled).
 * - E / Enter / Space / Click skips typing if mid-line; advances if done.
 * - W/S or ↑/↓ navigates choices when offered; E / Enter selects.
 * - Emits choice:made, clue:found, puzzle:solved, whisper:heard, game:finished.
 */
import React, { useState, useEffect, useCallback } from 'react';
import bus from '../bus';
import { useStore } from '../store';

const CHAR_MS = 24;

export default function DialoguePanel({ dialogue, onDone }) {
  const state = useStore();
  const reducedMotion = Boolean(state.settings?.reducedMotion);

  const [lines, setLines] = useState(dialogue?.lines || []);
  const [speaker, setSpeaker] = useState(dialogue?.speaker || '');
  const [choiceNode, setChoiceNode] = useState(dialogue?.choice || null);
  const [lineIndex, setLineIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [showingChoices, setShowingChoices] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState(0);

  // Reset when a new dialogue object arrives
  useEffect(() => {
    setLines(dialogue?.lines || []);
    setSpeaker(dialogue?.speaker || '');
    setChoiceNode(dialogue?.choice || null);
    setLineIndex(0);
    setCharCount(0);
    setShowingChoices(false);
    setSelectedChoice(0);

    if (dialogue?.whisperId) {
      bus.emit('whisper:heard', { id: dialogue.whisperId });
    }
  }, [dialogue]);

  const currentLine = lines[lineIndex] || '';
  const isTyping = !reducedMotion && !showingChoices && charCount < currentLine.length;
  const visibleText = reducedMotion ? currentLine : currentLine.slice(0, charCount);

  // Typewriter timer
  useEffect(() => {
    if (showingChoices || reducedMotion) return;
    if (charCount >= currentLine.length) return;

    const timer = setTimeout(() => {
      setCharCount((c) => c + 1);
    }, CHAR_MS);

    return () => clearTimeout(timer);
  }, [charCount, currentLine, showingChoices, reducedMotion]);

  const selectOption = useCallback((option) => {
    if (!option || !choiceNode) return;

    bus.emit('choice:made', { id: choiceNode.id, value: option.choiceValue });
    if (option.clueId) bus.emit('clue:found', { id: option.clueId });
    if (option.puzzleId) bus.emit('puzzle:solved', { id: option.puzzleId });
    if (option.whisperId) bus.emit('whisper:heard', { id: option.whisperId });
    if (option.finishTrigger) {
      bus.emit('game:finished', {
        ending: option.choiceValue === 'accept' ? 'remembering' : 'forgetting',
      });
    }

    if (Array.isArray(option.reply) && option.reply.length > 0) {
      setLines(option.reply);
      setChoiceNode(null);
      setShowingChoices(false);
      setLineIndex(0);
      setCharCount(0);
    } else {
      onDone();
    }
  }, [choiceNode, onDone]);

  const advance = useCallback(() => {
    if (showingChoices) {
      if (choiceNode?.options?.[selectedChoice]) {
        selectOption(choiceNode.options[selectedChoice]);
      }
      return;
    }

    if (isTyping) {
      // Skip typewriter to end of current line
      setCharCount(currentLine.length);
      return;
    }

    if (lineIndex < lines.length - 1) {
      setLineIndex((i) => i + 1);
      setCharCount(0);
    } else if (choiceNode && Array.isArray(choiceNode.options) && choiceNode.options.length > 0) {
      setShowingChoices(true);
      setSelectedChoice(0);
    } else {
      onDone();
    }
  }, [
    showingChoices,
    choiceNode,
    selectedChoice,
    selectOption,
    isTyping,
    currentLine.length,
    lineIndex,
    lines.length,
    onDone,
  ]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') return; // Handled by Overlay top-panel stack

      if (showingChoices && choiceNode?.options?.length) {
        if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          setSelectedChoice((i) => Math.max(0, i - 1));
          return;
        }
        if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          setSelectedChoice((i) => Math.min(choiceNode.options.length - 1, i + 1));
          return;
        }
      }

      if (e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        advance();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance, showingChoices, choiceNode]);

  return (
    <div style={panelStyle} onClick={() => { if (!showingChoices) advance(); }}>
      {speaker && <div style={speakerStyle}>{speaker}</div>}

      {!showingChoices ? (
        <>
          <div style={textStyle}>{visibleText}</div>
          <div style={hintRowStyle}>
            <span style={hintStyle}>
              {isTyping
                ? '[E / Space] Skip'
                : lineIndex < lines.length - 1 || choiceNode
                  ? '[E] Continue'
                  : '[E] Close'}
            </span>
          </div>
        </>
      ) : (
        <div>
          {choiceNode?.prompt && <div style={promptStyle}>{choiceNode.prompt}</div>}
          <div style={optionsWrapStyle}>
            {choiceNode.options.map((opt, idx) => {
              const active = idx === selectedChoice;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onMouseEnter={() => setSelectedChoice(idx)}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectOption(opt);
                  }}
                  style={{
                    ...optionBtnStyle,
                    background: active ? 'rgba(120, 145, 200, 0.22)' : 'rgba(20, 24, 40, 0.6)',
                    borderColor: active ? '#99b4e6' : 'rgba(100, 120, 160, 0.25)',
                    color: active ? '#f0f4fc' : '#9aa8c0',
                  }}
                >
                  <span style={{ marginRight: '10px', opacity: active ? 1 : 0.35 }}>▸</span>
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div style={hintRowStyle}>
            <span style={hintStyle}>[W/S] Choose · [E] Confirm</span>
          </div>
        </div>
      )}
    </div>
  );
}

const panelStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  bottom: '36px',
  left: '50%',
  transform: 'translateX(-50%)',
  width: '74%',
  maxWidth: '820px',
  background: 'rgba(10, 10, 20, 0.94)',
  border: '1px solid rgba(100, 120, 160, 0.35)',
  borderRadius: '8px',
  padding: '24px 32px',
  cursor: 'pointer',
  boxShadow: '0 14px 40px rgba(0, 0, 0, 0.65)',
};

const speakerStyle = {
  fontFamily: 'Georgia, serif',
  fontSize: '13px',
  color: '#8899bb',
  marginBottom: '8px',
  textTransform: 'uppercase',
  letterSpacing: '2px',
};

const textStyle = {
  fontFamily: 'Georgia, serif',
  fontSize: '20px',
  color: '#d8e0ee',
  lineHeight: '1.6',
  minHeight: '64px',
};

const promptStyle = {
  fontFamily: 'Georgia, serif',
  fontSize: '18px',
  color: '#c8d4e8',
  marginBottom: '14px',
  fontStyle: 'italic',
};

const optionsWrapStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};

const optionBtnStyle = {
  textAlign: 'left',
  fontFamily: 'Georgia, serif',
  fontSize: '17px',
  padding: '10px 16px',
  borderRadius: '6px',
  border: '1px solid',
  cursor: 'pointer',
  outline: 'none',
};

const hintRowStyle = {
  display: 'flex',
  justifyContent: 'flex-end',
  marginTop: '14px',
};

const hintStyle = {
  fontFamily: 'Georgia, serif',
  fontSize: '12px',
  color: '#667788',
};

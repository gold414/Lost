/**
 * Overlay.jsx — Transparent React layer aligned over the Phaser canvas.
 *
 * Zero HUD during gameplay (no arrows, markers, or bars).
 * Manages panel stack order so:
 *  - Esc closes the top panel first (or opens Pause in gameplay).
 *  - J toggles the worn-notebook Journal in gameplay.
 *  - Movement and timers stop whenever any panel is open (via ui:focus).
 *  - Subtitles render spatial whispers clearly without sound.
 *  - ?debug=1 renders DebugPanel; hidden otherwise.
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import bus from '../bus';
import { deleteSave } from '../save';
import store, { useStore } from '../store';
import DialoguePanel from './DialoguePanel';
import ControlsHint from './ControlsHint';
import JournalPanel from './JournalPanel';
import PausePanel from './PausePanel';
import ConfirmModal from './ConfirmModal';
import SubtitleBanner from './SubtitleBanner';
import PhotoPuzzleModal from './PhotoPuzzleModal';
import DebugPanel from './DebugPanel';

export default function Overlay() {
  const state = useStore();
  const reducedMotion = Boolean(state.settings?.reducedMotion);

  const [activeScene, setActiveScene] = useState('TitleScene');
  const [dialogue, setDialogue] = useState(null);
  const [photoPuzzleOpen, setPhotoPuzzleOpen] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [areaRecap, setAreaRecap] = useState(null);
  const [storageNotice, setStorageNotice] = useState(null);
  const [subtitle, setSubtitle] = useState(null);

  const isDebug = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('debug') === '1';
    } catch {
      return false;
    }
  }, []);

  const inGameplay = activeScene !== 'TitleScene' && activeScene !== 'BootScene';
  const hasBlockingPanel = Boolean(confirmModal || pauseOpen || journalOpen || photoPuzzleOpen || dialogue);

  // Keep Phaser informed whenever any panel is open so movement & timers pause
  useEffect(() => {
    bus.emit('ui:focus', hasBlockingPanel);
  }, [hasBlockingPanel]);

  useEffect(() => {
    const onSceneActive = ({ sceneKey }) => {
      setActiveScene(sceneKey);
      setDialogue(null);
      setPhotoPuzzleOpen(false);
      setJournalOpen(false);
      setPauseOpen(false);
      setSubtitle(null);
      if (sceneKey === 'TitleScene') {
        setShowControls(false);
      }
    };

    const onDialogue = (data) => setDialogue(data);
    const onDialogueDone = () => setDialogue(null);
    const onPhotoPuzzleOpen = () => setPhotoPuzzleOpen(true);
    const onShowControls = () => setShowControls(true);
    const onSubtitle = (data) => setSubtitle(data);

    const onConfirmNewGame = () => {
      setConfirmModal({
        title: 'Start a New Game?',
        message: 'A saved journey already exists. Starting a new game will overwrite your saved progress.',
        confirmLabel: 'Overwrite & Start',
        cancelLabel: 'Cancel',
        onConfirm: () => {
          setConfirmModal(null);
          bus.emit('game:newgame-confirmed');
        },
        onCancel: () => setConfirmModal(null),
      });
    };

    const onSaveCorrupt = () => {
      setConfirmModal({
        title: 'Saved Memory Could Not Be Read',
        message: 'The previous save file looks damaged or from an unrecognized version. You can start fresh with a New Game.',
        confirmLabel: 'Start New Game',
        cancelLabel: 'Dismiss',
        onConfirm: () => {
          deleteSave();
          store.reset(true);
          setConfirmModal(null);
          bus.emit('game:newgame-confirmed');
        },
        onCancel: () => setConfirmModal(null),
      });
    };

    const onSaveUnavailable = ({ message }) => setStorageNotice(message);
    const onAreaRecap = ({ recap }) => setAreaRecap(recap);

    bus.on('scene:active', onSceneActive);
    bus.on('dialogue:show', onDialogue);
    bus.on('dialogue:done', onDialogueDone);
    bus.on('puzzle:photo-open', onPhotoPuzzleOpen);
    bus.on('controls:show', onShowControls);
    bus.on('subtitle:show', onSubtitle);
    bus.on('confirm:newgame', onConfirmNewGame);
    bus.on('save:corrupt', onSaveCorrupt);
    bus.on('save:unavailable', onSaveUnavailable);
    bus.on('area:recap', onAreaRecap);

    return () => {
      bus.off('scene:active', onSceneActive);
      bus.off('dialogue:show', onDialogue);
      bus.off('dialogue:done', onDialogueDone);
      bus.off('puzzle:photo-open', onPhotoPuzzleOpen);
      bus.off('controls:show', onShowControls);
      bus.off('subtitle:show', onSubtitle);
      bus.off('confirm:newgame', onConfirmNewGame);
      bus.off('save:corrupt', onSaveCorrupt);
      bus.off('save:unavailable', onSaveUnavailable);
      bus.off('area:recap', onAreaRecap);
    };
  }, []);

  // Auto-hide area recap after 5 seconds
  useEffect(() => {
    if (!areaRecap) return;
    const timer = setTimeout(() => setAreaRecap(null), 5000);
    return () => clearTimeout(timer);
  }, [areaRecap]);

  // Auto-hide whisper subtitle after its duration
  useEffect(() => {
    if (!subtitle) return;
    const timer = setTimeout(() => setSubtitle(null), subtitle.duration || 4200);
    return () => clearTimeout(timer);
  }, [subtitle]);

  const requestRestart = useCallback(() => {
    setConfirmModal({
      title: 'Restart Journey?',
      message: 'Return to the title screen and reset your current journey? (Saved data remains unless you start New Game.)',
      confirmLabel: 'Restart',
      cancelLabel: 'Keep Playing',
      onConfirm: () => {
        setConfirmModal(null);
        setPauseOpen(false);
        setJournalOpen(false);
        setDialogue(null);
        setSubtitle(null);
        bus.emit('game:restart');
      },
      onCancel: () => setConfirmModal(null),
    });
  }, []);

  // Global keyboard shortcuts: Esc closes top panel first; J toggles Journal
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' && e.target?.type !== 'range') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmModal) {
          confirmModal.onCancel?.();
        } else if (pauseOpen) {
          setPauseOpen(false);
        } else if (journalOpen) {
          setJournalOpen(false);
        } else if (photoPuzzleOpen) {
          setPhotoPuzzleOpen(false);
        } else if (dialogue) {
          bus.emit('dialogue:done');
        } else if (showControls) {
          setShowControls(false);
        } else if (inGameplay) {
          setPauseOpen(true);
        }
        return;
      }

      if ((e.key === 'j' || e.key === 'J') && inGameplay) {
        if (!confirmModal && !pauseOpen && !photoPuzzleOpen && !dialogue) {
          e.preventDefault();
          setJournalOpen((open) => !open);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmModal, pauseOpen, journalOpen, photoPuzzleOpen, dialogue, showControls, inGameplay]);

  const handleControlsDismiss = useCallback(() => {
    setShowControls(false);
  }, []);

  return (
    <div id="overlay" style={overlayStyle}>
      {/* Storage unavailable notice */}
      {storageNotice && (
        <div style={storageBannerStyle}>
          <span>{storageNotice}</span>
          <button type="button" onClick={() => setStorageNotice(null)} style={bannerCloseBtn}>
            ✕
          </button>
        </div>
      )}

      {/* One-line Continue recap */}
      {areaRecap && (
        <div
          style={{
            ...recapBannerStyle,
            transition: reducedMotion ? 'none' : 'opacity 0.5s ease',
          }}
        >
          {areaRecap}
        </div>
      )}

      {/* Accessible whisper subtitle (hidden while dialogue box occupies bottom) */}
      {subtitle && !dialogue && <SubtitleBanner subtitle={subtitle} />}

      {/* Controls hint */}
      {showControls && (
        <ControlsHint onDismiss={handleControlsDismiss} isPaused={hasBlockingPanel} />
      )}

      {/* Dialogue panel */}
      {dialogue && (
        <DialoguePanel
          dialogue={dialogue}
          onDone={() => bus.emit('dialogue:done')}
        />
      )}

      {/* Photo puzzle */}
      {photoPuzzleOpen && (
        <PhotoPuzzleModal onClose={() => setPhotoPuzzleOpen(false)} />
      )}

      {/* Journal notebook */}
      {journalOpen && (
        <JournalPanel onClose={() => setJournalOpen(false)} />
      )}

      {/* Pause menu */}
      {pauseOpen && (
        <PausePanel
          onResume={() => setPauseOpen(false)}
          onRequestRestart={requestRestart}
        />
      )}

      {/* Topmost confirmation / corrupt-save modal */}
      {confirmModal && (
        <ConfirmModal
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel={confirmModal.confirmLabel}
          cancelLabel={confirmModal.cancelLabel}
          onConfirm={confirmModal.onConfirm}
          onCancel={confirmModal.onCancel}
        />
      )}

      {/* ?debug=1 developer tools (hidden otherwise) */}
      {isDebug && <DebugPanel />}
    </div>
  );
}

const overlayStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  pointerEvents: 'none',
  zIndex: 10,
};

const recapBannerStyle = {
  position: 'absolute',
  top: '56px',
  left: '50%',
  transform: 'translateX(-50%)',
  background: 'rgba(10, 12, 22, 0.86)',
  border: '1px solid rgba(130, 150, 190, 0.28)',
  borderRadius: '6px',
  padding: '10px 20px',
  color: '#cdd8ec',
  fontFamily: 'Georgia, serif',
  fontSize: '15px',
  fontStyle: 'italic',
  maxWidth: '80%',
  textAlign: 'center',
  zIndex: 14,
};

const storageBannerStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  bottom: '12px',
  right: '14px',
  background: 'rgba(42, 28, 18, 0.92)',
  border: '1px solid rgba(210, 160, 100, 0.4)',
  borderRadius: '6px',
  padding: '8px 12px',
  color: '#f0d8b8',
  fontFamily: 'Georgia, serif',
  fontSize: '12px',
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  zIndex: 25,
};

const bannerCloseBtn = {
  background: 'transparent',
  border: 'none',
  color: '#f0d8b8',
  cursor: 'pointer',
  fontSize: '12px',
};

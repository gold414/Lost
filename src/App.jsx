/**
 * App.jsx — Root component.
 *
 * Initializes save & audio systems, creates the Phaser game exactly once
 * (StrictMode-safe via ref guard), and renders the React overlay on top.
 */
import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { createGameConfig } from './phaser/config';
import { initSaveSystem } from './save';
import audioManager from './audioManager';
import Overlay from './ui/Overlay';

export default function App() {
  const gameRef = useRef(null);

  useEffect(() => {
    initSaveSystem();
    audioManager.init();

    // Guard: only create one Phaser.Game, even under StrictMode double-mount
    if (gameRef.current) return;

    const config = createGameConfig();
    const game = new Phaser.Game(config);
    gameRef.current = game;

    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  return (
    <div id="app-wrapper" style={wrapperStyle}>
      {/* Phaser renders into this div via config.parent */}
      <div id="game-container" style={containerStyle} />
      {/* React overlay sits on top, pointer-events: none by default */}
      <Overlay />
    </div>
  );
}

const wrapperStyle = {
  width: '100vw',
  height: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  position: 'relative',
  background: '#0a0a0f',
};

const containerStyle = {
  position: 'relative',
  width: '100%',
  height: '100%',
};

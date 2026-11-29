/**
 * DebugPanel.jsx — Developer tools, active ONLY when ?debug=1 is in URL.
 * Completely hidden otherwise.
 */
import React, { useState } from 'react';
import areas from '../content/areas';
import store, { useStore } from '../store';
import { deleteSave, saveGame } from '../save';
import bus from '../bus';

export default function DebugPanel() {
  const [open, setOpen] = useState(true);
  const state = useStore();

  const toggleClue = (id) => {
    const has = state.clues.includes(id);
    store.state.clues = has
      ? state.clues.filter((c) => c !== id)
      : [...state.clues, id].sort((a, b) => a - b);
    saveGame('debug');
  };

  const toggleUpgrade = (id) => {
    const has = state.upgrades.includes(id);
    store.state.upgrades = has
      ? state.upgrades.filter((u) => u !== id)
      : [...state.upgrades, id].sort((a, b) => a - b);
    saveGame('debug');
  };

  const toggleFlag = (key) => {
    store.state.flags[key] = !state.flags?.[key];
    saveGame('debug');
  };

  const toggleWhisper = (id) => {
    const has = state.whispers.includes(id);
    store.state.whispers = has
      ? state.whispers.filter((w) => w !== id)
      : [...state.whispers, id];
    saveGame('debug');
  };

  const toggleMemory = (id) => {
    const cur = Array.isArray(state.memories) ? state.memories : [];
    const has = cur.includes(id);
    if (has) {
      store.state.memories = cur.filter((m) => m !== id);
      saveGame('debug');
    } else {
      bus.emit('memory:found', { id });
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={pillStyle}
      >
        Debug
      </button>
    );
  }

  return (
    <div style={panelStyle}>
      <div style={headStyle}>
        <strong>Debug (?debug=1)</strong>
        <button type="button" onClick={() => setOpen(false)} style={miniBtn}>
          Hide
        </button>
      </div>

      <div style={sectionStyle}>
        <div style={labelStyle}>Jump Area (now: {state.area})</div>
        <div style={wrapStyle}>
          {areas.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => bus.emit('debug:jump-area', { areaId: a.id })}
              style={tagBtn(state.area === a.id)}
            >
              {a.id}
            </button>
          ))}
        </div>
      </div>

      <div style={sectionStyle}>
        <div style={labelStyle}>Clues</div>
        <div style={wrapStyle}>
          {[1, 2, 3, 4, 5].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => toggleClue(id)}
              style={tagBtn(state.clues.includes(id))}
            >
              C{id}
            </button>
          ))}
        </div>
      </div>

      <div style={sectionStyle}>
        <div style={labelStyle}>Upgrades</div>
        <div style={wrapStyle}>
          {[1, 2, 3, 4, 5].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => toggleUpgrade(id)}
              style={tagBtn(state.upgrades.includes(id))}
            >
              U{id}
            </button>
          ))}
        </div>
      </div>

      <div style={sectionStyle}>
        <div style={labelStyle}>Flags &amp; Whispers</div>
        <div style={wrapStyle}>
          <button
            type="button"
            onClick={() => toggleFlag('controlsShown')}
            style={tagBtn(Boolean(state.flags?.controlsShown))}
          >
            controlsShown
          </button>
          <button
            type="button"
            onClick={() => toggleWhisper('station_bench')}
            style={tagBtn(state.whispers.includes('station_bench'))}
          >
            w:bench
          </button>
          <button
            type="button"
            onClick={() => toggleMemory('station_bench_memory')}
            style={tagBtn((state.memories || []).includes('station_bench_memory'))}
          >
            m:bench
          </button>
          <button
            type="button"
            onClick={() => toggleMemory('city_stillness_memory')}
            style={tagBtn((state.memories || []).includes('city_stillness_memory'))}
          >
            m:city
          </button>
          <button
            type="button"
            onClick={() => {
              store.state.flags.cityTicketFound = !state.flags?.cityTicketFound;
              saveGame('debug');
            }}
            style={tagBtn(Boolean(state.flags?.cityTicketFound))}
          >
            f:ticket
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
        <button
          type="button"
          onClick={() => {
            deleteSave();
            store.reset(true);
          }}
          style={dangerBtn}
        >
          Clear Save
        </button>
      </div>
    </div>
  );
}

const pillStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  top: '12px',
  left: '12px',
  padding: '4px 10px',
  background: 'rgba(20, 24, 38, 0.85)',
  color: '#9bb4e0',
  border: '1px solid rgba(110, 140, 200, 0.4)',
  borderRadius: '4px',
  fontSize: '12px',
  fontFamily: 'monospace',
  cursor: 'pointer',
  zIndex: 40,
};

const panelStyle = {
  pointerEvents: 'auto',
  position: 'absolute',
  top: '12px',
  left: '12px',
  width: '250px',
  padding: '10px 12px',
  background: 'rgba(10, 12, 22, 0.92)',
  border: '1px solid rgba(120, 150, 210, 0.45)',
  borderRadius: '6px',
  color: '#cdd8ee',
  fontFamily: 'monospace',
  fontSize: '11px',
  zIndex: 40,
};

const headStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '8px',
};

const sectionStyle = { marginBottom: '8px' };
const labelStyle = { color: '#8397bd', marginBottom: '4px' };
const wrapStyle = { display: 'flex', flexWrap: 'wrap', gap: '4px' };

const tagBtn = (active) => ({
  padding: '2px 6px',
  fontSize: '11px',
  fontFamily: 'monospace',
  borderRadius: '3px',
  border: '1px solid rgba(120, 145, 195, 0.35)',
  background: active ? '#4a6ba8' : '#181c2c',
  color: active ? '#fff' : '#9fb0cf',
  cursor: 'pointer',
});

const miniBtn = {
  padding: '1px 6px',
  fontSize: '10px',
  background: '#1c2235',
  color: '#a8b8d8',
  border: '1px solid rgba(120, 145, 195, 0.3)',
  borderRadius: '3px',
  cursor: 'pointer',
};

const dangerBtn = {
  flex: 1,
  padding: '4px 8px',
  fontSize: '11px',
  fontFamily: 'monospace',
  background: '#5e2228',
  color: '#f8d7da',
  border: '1px solid #963b45',
  borderRadius: '4px',
  cursor: 'pointer',
};

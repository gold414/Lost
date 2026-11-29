# LOST — Game Specification

> *"A story about finding what you never knew you lost."*

A browser-based psychological narrative adventure built for a hackathon.
Vite · React · Phaser 3 · Howler.js · localStorage · Plain JavaScript.

---

## 1. Story Overview

### Premise

A hooded Traveller wakes on a bench in an abandoned train station with no
memory. They move through five interconnected areas, collecting clues that
slowly reconstruct their forgotten past. Each area is an emotional landscape
— not strictly realistic, but grounded enough that the player never doubts
the world until the final reveal.

### The Twist (NEVER hinted before the Garden)

The Traveller is the **child** — the person they have been piecing together
memories *of*. The five areas are places from their own childhood, distorted
by the fog of forgetting. The "loss" in the title is not a thing or a person;
it is the Traveller's own identity.

### Tone

Melancholy, quiet, contemplative. No jump scares. No enemies. Danger is
emotional — the risk of choosing to forget again.

---

## 2. Areas (in unlock order)

| # | Area | Mood | Key colour | Unlocked by |
|---|------|------|-----------|-------------|
| 1 | **The Station** | Liminal, grey | Slate blue | — (start) |
| 2 | **The Market** | Warm, noisy memory | Amber / orange | Clue 1 |
| 3 | **The School** | Anxious, echoing | Chalk white / green | Clue 2 |
| 4 | **The River** | Peaceful, bittersweet | Teal / silver | Clue 3 |
| 5 | **The Garden** | Revelation, golden | Gold / soft white | Clue 4 + 5 |

Each area is a single wide side-scrolling scene (2–4 screens wide) with
3 parallax background layers and interactive foreground objects.

The Traveller can return to previous areas freely via the Station's platform
signs after first visiting them.

---

## 3. The Five Clues

Clues are key story items. Collecting one unlocks the next area and adds a
fragment to the **Memory Journal** (React overlay panel).

| # | Clue | Found in | How |
|---|------|----------|-----|
| 1 | **Torn Ticket** | Station | Inspect the broken ticket machine; solve the ticket-fragment puzzle |
| 2 | **Faded Photograph** | Market | Help the shopkeeper remember an order (dialogue choice) |
| 3 | **Chalk Drawing** | School | Arrange scattered chalk pieces on the blackboard |
| 4 | **Paper Boat** | River | Catch the boat drifting downstream (timed interaction) |
| 5 | **Small Mirror** | Garden gate | Presented automatically when Clue 4 is placed on the gate pedestal |

The Mirror is the reveal device: the Traveller sees their own face — a child.

---

## 4. The Five Upgrades

Upgrades are **optional** enhancements found by exploring. They change the
Traveller's abilities and subtly alter the world's appearance.

| # | Upgrade | Found in | Effect |
|---|---------|----------|--------|
| 1 | **Lantern** | Station (hidden alcove) | Reveals hidden glow-objects; brightens palette |
| 2 | **Old Scarf** | Market | Muffles ambient noise; unlocks a calmer music layer |
| 3 | **Compass** | School (locker) | Shows direction hints toward remaining clues |
| 4 | **Sketchbook** | River bank | Unlocks "sketch" overlays that annotate clue fragments |
| 5 | **Music Box** | Garden (behind the tree) | Plays a lullaby; unlocks the True Ending variant |

---

## 5. Puzzles

All puzzles use only movement keys (A/D or ←/→), vertical selection
(W/S or ↑/↓), and E to interact. No drag-and-drop, no mouse requirement.

| Area | Puzzle | Mechanic |
|------|--------|----------|
| Station | Ticket fragments | Rotate/flip 4 torn pieces to reconstruct the ticket (W/S to select piece, A/D to rotate, E to place) |
| Market | Shopkeeper's order | Dialogue tree — choose the correct 3 items from 5 options (W/S + E) |
| School | Chalk drawing | Arrange 5 chalk segments on a grid; correct order reveals a drawing (A/D to move segment, W/S to shift row, E to confirm) |
| River | Catch the boat | The paper boat drifts across the screen; press E when the Traveller is aligned with it (timing window ~1.5 s, repeats) |
| Garden | Mirror reveal | No puzzle — narrative sequence triggered by placing Clue 4 |

---

## 6. Choices & Endings

### Key Choice Points

1. **Market dialogue** — be kind or dismissive to the shopkeeper.
2. **School memory** — accept or deny a painful classroom memory.
3. **River crossing** — wade through (brave) or find the bridge (cautious).
4. **Garden mirror** — accept or reject your reflection.

Choices set flags stored in `save.choices` (see §9). They do **not** gate
progress but determine the ending.

### Endings

| Ending | Condition | Description |
|--------|-----------|-------------|
| **Forgetting** | Reject the mirror | The Traveller walks back into the fog. The Station is empty. Credits roll in silence. |
| **Remembering** | Accept the mirror, < 3 kind choices | The child remembers but carries sadness. A bittersweet farewell. Soft piano credits. |
| **Homecoming** | Accept the mirror, ≥ 3 kind choices | The world brightens. The child walks through the Garden gate into sunlight. Full credits with the lullaby (if Music Box found) or piano. |
| **True Ending** | Homecoming + Music Box upgrade | Same as Homecoming, but after credits a short scene shows the child arriving home. The lullaby plays on the music box. |

---

## 7. Art Direction

All art is **drawn in code** (Phaser Graphics, canvas primitives, or
procedural generation). No external image files.

### Style

- **Silhouette + limited palette.** Characters are dark silhouettes with
  one or two highlight colours (the scarf, the lantern glow).
- **Parallax layers** per area: far background (sky/gradient), mid (buildings
  / trees, slightly desaturated), near foreground (ground, objects).
- **Particle effects** for atmosphere: dust motes in the Station, embers in
  the Market, chalk dust in the School, water sparkle on the River, pollen
  in the Garden.
- **Glow shader / tint** on interactive objects when the player is within
  interaction range.

### Traveller Design

A small hooded silhouette figure (~48 px tall at 1×).

- **Idle**: subtle breathing animation (slight Y oscillation, cloak sway).
- **Walk**: 4-frame leg cycle, cloak bob.
- **Interact**: brief reach-out gesture.

Drawn with `Phaser.GameObjects.Graphics`; frames generated procedurally.

---

## 8. Architecture

```
src/
├── main.jsx              # React entry — mounts <App />
├── App.jsx               # Phaser lifecycle + React overlay container
├── phaser/
│   ├── config.js         # Phaser.Game config (1280×720, CANVAS/WEBGL)
│   ├── scenes/
│   │   ├── BootScene.js  # Preload / procedural asset generation
│   │   ├── TitleScene.js # Title screen (New Game / Continue)
│   │   ├── StationScene.js
│   │   ├── MarketScene.js
│   │   ├── SchoolScene.js
│   │   ├── RiverScene.js
│   │   └── GardenScene.js
│   ├── entities/
│   │   ├── Traveller.js  # Player sprite (procedural draw + animation)
│   │   └── Interactable.js # Base class for glow objects
│   ├── systems/
│   │   ├── controls.js   # Key bindings, focus guard
│   │   └── parallax.js   # 3-layer parallax camera system
│   └── utils/
│       └── draw.js       # Shared procedural drawing helpers
├── ui/
│   ├── Overlay.jsx       # Transparent React layer aligned to canvas
│   ├── DialoguePanel.jsx # Dialogue / choice UI
│   ├── JournalPanel.jsx  # Memory Journal (clue viewer)
│   ├── ControlsHint.jsx  # First-launch control instructions
│   └── MenuPanel.jsx     # Pause / settings
├── content/
│   ├── dialogue.js       # All NPC dialogue trees
│   ├── clues.js          # Clue metadata and descriptions
│   ├── areas.js          # Area metadata (names, colours, unlock conditions)
│   └── endings.js        # Ending conditions and text
├── store.js              # Reactive game state (proxy-based)
├── bus.js                # Event bus linking Phaser ↔ React
└── save.js               # localStorage save / load / migrate
```

### Phaser ↔ React contract

- **`bus.js`** exports a singleton `EventEmitter`. Both Phaser scenes and
  React components import it. Events are fire-and-forget strings with an
  optional payload: `bus.emit('clue:found', { id: 2 })`.
- **`store.js`** exports a reactive store (JS `Proxy` wrapping a plain
  object). Phaser writes to it; React reads it via a `useStore()` hook that
  subscribes to changes. This is the single source of truth — the save
  system serialises the store.
- **Focus guard**: `controls.js` listens for `bus.emit('ui:focus', true/false)`.
  When `true`, all Phaser key listeners are disabled so typing in React
  text fields doesn't move the Traveller.

### Phaser lifecycle (React StrictMode safe)

`App.jsx` creates the `Phaser.Game` inside a `useEffect` with a cleanup
function that calls `game.destroy(true)`. A ref guard (`gameRef.current`)
prevents double-creation under StrictMode's double-mount.

---

## 9. Save Schema (localStorage)

Key: `lost_save`

```jsonc
{
  "version": 1,                    // schema version for migration
  "area": "station",               // current area id
  "position": { "x": 400, "y": 500 },
  "clues": [1],                    // collected clue ids
  "upgrades": [],                  // collected upgrade ids
  "choices": {                     // keyed by choice id
    "market_kind": true,
    "school_accept": null           // null = not yet made
  },
  "flags": {                       // misc progression flags
    "controls_shown": true,
    "first_visit_market": false
  },
  "timestamp": 1732860000000       // Date.now() at save time
}
```

- **Auto-save** on area transition and after each clue/upgrade/choice.
- **Manual save** not exposed (single-slot auto-save keeps the UI simple
  for a hackathon scope).
- **Continue** button appears on the title screen only when a valid save
  exists in localStorage.
- **Migration**: `save.js` checks `version` and applies transforms if the
  schema changes during development.

---

## 10. Controls

| Action | Keys | Context |
|--------|------|---------|
| Move left | A / ← | Gameplay |
| Move right | D / → | Gameplay |
| Interact / Confirm | E | Near interactive object / in dialogue |
| Menu up | W / ↑ | Menus, dialogue choices, benches/doorways |
| Menu down | S / ↓ | Menus, dialogue choices, benches/doorways |
| Pause | Escape | Gameplay → opens pause menu |

- **Movement model**: acceleration-based (not instant). Deceleration on
  key release gives a slight slide for a polished feel.
- **Camera**: follows the Traveller with a small dead-zone; clamped to
  world bounds so the edge of the area never shows void.
- **Interaction range**: objects within ~64 px of the Traveller emit a soft
  pulsing glow (tween on alpha). Press E to interact.
- **Control hint overlay**: shown as a semi-transparent React panel on the
  first scene load, fades out after 8 seconds or any key press.
- **Focus guard**: when any React panel (dialogue, journal, menu) is open,
  Phaser key listeners are suppressed.

---

## 11. Development Priorities

> Hackathon build order — each step leaves the game runnable.

### P0 — Skeleton (now)

- [x] Vite + React + Phaser 3 project scaffold
- [x] 1280×720 canvas with desktop scaling
- [x] React overlay aligned to canvas
- [x] `store.js` and `bus.js` linking Phaser ↔ React
- [x] Title screen (New Game; Continue hidden until save exists)
- [x] Traveller drawn in code with idle + walk animation
- [x] A/D + arrow movement with acceleration, camera follow, world bounds
- [x] Station scene with 3 parallax layers
- [x] E-interaction with soft glow on nearby objects
- [x] W/S menu navigation for benches/doorways
- [x] Controls hint overlay (show once, then fade)
- [x] Focus guard (keys disabled when React panel is open)

### P1 — Core Loop

- [ ] Save / load with localStorage; Continue button
- [ ] Dialogue panel with choice branching
- [ ] Clue #1 puzzle (Torn Ticket) in Station
- [ ] Memory Journal panel (shows collected clues)
- [ ] Upgrade #1 (Lantern) in Station hidden alcove
- [ ] Transition to Market on Clue 1 found

### P2 — All Areas

- [ ] Market scene + Clue #2 + Upgrade #2
- [ ] School scene + Clue #3 + Upgrade #3
- [ ] River scene + Clue #4 + Upgrade #4
- [ ] Garden scene + Clue #5 + Upgrade #5
- [ ] Area-return via Station platform signs

### P3 — Endings & Polish

- [ ] Choice tracking and ending determination
- [ ] All four ending sequences
- [ ] Particle effects per area
- [ ] Sound design with Howler.js (ambient loops, SFX)
- [ ] Music Box lullaby for True Ending
- [ ] Screen transitions (fade to black)
- [ ] Pause menu

### P4 — Stretch

- [ ] Accessibility: high-contrast mode, key rebinding
- [ ] Mobile touch controls (virtual D-pad)
- [ ] Additional NPC interactions and flavour text

---

## 12. Technical Constraints

- **No backend, paid API, remote images, or runtime CDN.**
- **No TypeScript** — plain JavaScript (team knows JS basics).
- All story text lives in `src/content/` as importable JS modules.
- Files should be small and readable; one concern per file.
- Original art drawn in code (Phaser Graphics / Canvas API).
- Each development step must leave the game runnable — no dead buttons,
  no "coming soon" placeholders presented as finished features.

---

*This spec is the single source of truth for LOST. Update it as the design
evolves. Slides take precedence over earlier notes if conflicts arise.*

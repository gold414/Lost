# LOST - Progress

## Current milestone - Milestone 4: Endless City and the Memory Ripple

- [x] Read the project instructions, design/progress docs, README, source, tests, and original LOST.pptx brief
- [x] Add a typed, centralized, idempotent Memory Ripple engine with legacy save migration
- [x] Make the same House music-box interaction select coherent or fragmented memory based on prior discoveries
- [x] Carry stability, route, puzzle requirement, clues, and chapter progress through localStorage and Continue
- [x] Make the House bedroom accessible after finding all three photographs so either branch can be selected
- [x] Add collision-gated center and side exits in the House for the two routes
- [x] Replace the Endless City placeholder with walkable first-person 3D streets, buildings, crossing, shelter, benches, lamps, windows, rain, fog, puddles, and moving crowd silhouettes
- [x] Add different collision-gated City paths, branch-specific clues and puzzles, stillness, journal, audio, and completion transition
- [x] Evolve the City graffiti after route reconstruction and carry branch flavor into the Forgotten Garden placeholder
- [x] Add focused tests for path selection, causal consequences, City requirements, duplicate interactions, persistence, and old saves
- [x] Update judge instructions and project design notes
- [ ] Live browser playthrough of both routes (not available in this run)

Automated verification: `npm.cmd test` passed 7/7 and `npm.cmd run build` passed after the final code changes. The build warns that the existing Station chunk remains about 1.07 MB minified (302 KB gzip); the City chunk is about 22 KB minified (7.4 KB gzip). No external assets were fetched; environment meshes, textures, silhouettes, rain and audio are procedural. Browser pointer-lock and full end-to-end gameplay still need manual verification; the available browser automation runtime failed to initialize in this environment.

## Completed milestone - Milestone 3: Abandoned House

The House has a walkable hallway, living room, and bedroom; warm dust-filled lighting; paper boat, drawing, photos, clock, changing letter, mirror, stillness whisper, chronological photo puzzle, journal clues, saves/checkpoints, and a route to the City. It reuses shared movement, collision, interaction, pause, audio, and transition systems. Previous verification passed 3 focused tests and a production build; browser playthrough was not available then.

## Completed milestone - Milestone 2: The Station

Procedural aged surfaces and station details, acceleration/head bob, collision, opening fade/text, four E-key clue interactions, persistent journal, local-time clock, original Howler ambience/steps, and a clue-gated House transition. Production build passed; live browser interaction was not available.

## Completed milestone - Real-time 3D foundation

React/Vite/TypeScript, Three.js/R3F/Drei first-person controls and procedural railway station, pointer lock, pause, local saves, title menu, and responsive rendering. Production build passed.

## Earlier Milestone 1

Initial React/Vite/TypeScript scaffold, title menu, Phaser prototype, and Howler dependency. The Phaser implementation was later replaced as requested by the real-time 3D direction.

## Notes

- `LOST.pptx` remains in the workspace as the original story reference; do not commit it.
- Domino Protocol implementation started after the official 3:00 PM reveal.
- No commit, push, merge, or deployment has been performed.

## LOST â€” OUT OF BOUNDS

An immersive first-person 3D psychological narrative adventure about finding what you never knew you lost. Explore the Station, the Abandoned House, and the Endless City. There is no combat or score; progress comes from observation, memories, and quiet choices.

### Run locally

```bash
npm install
npm run dev
```

Production checks:

```bash
npm test
npm run build
```

Progress is stored in the browser using versioned `localStorage`; use **New Game** to reset and **Continue** to restore the last chapter/checkpoint. Controls are WASD, mouse look (pointer lock), E to interact, J for the Memory Journal, M to mute, and Escape to pause/release the mouse. Audio starts after the player enters a chapter.

## Challenge mechanism: PATH A â€” THE DOMINO PROTOCOL

**Mechanism: THE MEMORY RIPPLE.** Its core causal chain is:

`Player activates the House music box â†’ memory stability is set â†’ collision-gated House route changes â†’ House/City puzzle requirements change â†’ a distinct memory history and route carry into Endless City and onward to the Forgotten Garden.`

The typed, centralized engine is `triggerMemoryRipple` in `src/game/narrativeState.ts`. One interaction has two persistent outcomes based on the memories already reconstructed. The outcome is idempotent, saved in `lost-progress-v1`, and migrates older saves safely.

### Interconnected systems

1. **Narrative state:** earlier House clues and stillness determine coherent or fragmented memory stability.
2. **Physical navigation:** the House's center exit or side door is actually collision-gated; the City opens either the familiar crossing or the quiet alley.
3. **Puzzle rules:** coherent memory asks for chronological House photographs and the City landmark sequence. Fragmented memory relies on House stillness and investigation, then City stillness and quiet-alley clues.
4. **Future progression:** the selected path, stability, clues, puzzle flags, and checkpoint persist across reloads and show distinct Garden placeholder text.

### Domino Protocol mapping

- **At least three connected systems:** memory stability, House route collision, chapter puzzle requirements, and future City/Garden progression.
- **One action, multiple consequences:** activating the music box updates stability, opens one physical House route, selects puzzle requirements, and fixes the downstream City route.
- **Situation-dependent result:** activating after the drawing, letter, paper boat, and five-second stillness memory gives the coherent path. The chronological photo puzzle follows and is required to leave the House. Activating earlier locks the fragmented path.
- **Future effects:** the saved path controls City landmarks, route barriers, puzzle, graffiti evolution, completion text, and the Garden's carried-memory line.
- **Meaningful decision:** players can investigate and reconstruct memories before the music box, or activate it before they feel ready. Neither result is scored as morally better.
- **Causal connection:** the City route and puzzle mirror the stability and pathway produced by the same House interaction.

## Show both paths to judges

Start with **New Game** for each demo. The Station opening is unchanged; inspect its four clues and enter the House.

**Coherent path:** in the House, find the paper boat, all three photos, drawing, and letter; inspect the mirror; sit quietly by the bedroom chair for five seconds; then interact with the small music box. The familiar doorway opens. Return to the living room, solve the chronological photo puzzle, collect any remaining clue, and use the exit. In the City, inspect the stopped clock, crossing, and boat; arrange them clock â†’ crossing â†’ boat at the route marker; cross the familiar center gate and reach the far exit.

**Fragmented path:** in the House, find the three photos to enter the bedroom, then activate the music box before solving the photo board or hearing the stillness memory. Inspect the drawing, letter, mirror, boat, and photos; remain still at the bedroom chair for five seconds. The side exit opens without requiring the chronological photo puzzle. In the City, find the boat and quiet street sign, stand still at the sign-side alcove for five seconds, use the quiet-route marker, cross through the right-hand alley, and reach the far exit.

## Milestone 5: The Forgotten Garden

The Garden carries the same Memory Ripple path from the House through the City. The coherent path opens the central stone walk; the fragmented path opens the physically separate quiet walk. Three 3D glass fragments reveal a drawing, the recurring paper boat, and a family photograph. Collect all three and arrange them to connect their memories. The fragmented route also requires reading the pond inscription and remaining still by the pond for five seconds before the photograph clears. The coherent route uses the recalled House context and a different fragment order.

After solving the glass memory puzzle, interact with the central memory tree. The journal records the connected memory, the ambience and lighting warm, and the Final Room arch opens. E at the arch transitions to a Final Room placeholder; the complete final chapter and ending are not part of this milestone.

**Coherent Garden demo:** finish the coherent House/City route above. Enter the Garden, follow the central stones, inspect the three glass fragments, arrange drawing → photograph → boat, activate the memory tree, then use the opened Final Room doorway.

**Fragmented Garden demo:** finish the fragmented House/City route above. Enter the Garden, follow the right quiet route, examine the pond inscription, stop by the pond until the whisper is heard, then inspect the now-clear photograph and the other fragments. Arrange boat → drawing → photograph, activate the memory tree, and use the Final Room doorway.

Garden fragments, clues, stillness, puzzle state, tree activation, Ripple path, and player checkpoint are stored in `lost-progress-v1`. `lost-audio-v1` preserves mute and volume across chapters. Garden shapes and ambience are procedural; there are no external assets or asset downloads.

For a clean second run, select **New Game**; it clears the game save and clue journals. A previous City placeholder save without a recorded path migrates to the coherent route so Continue remains playable.

## Development notes

The special mechanism work began after the official 3:00 PM reveal. Procedural Three.js geometry/materials and synthesized Howler audio are used; no external asset licenses or downloads are required. `LOST.pptx` is the preserved source brief and should remain local/uncommitted.


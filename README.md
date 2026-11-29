# LOST — OUT OF BOUNDS

**A story about finding what you never knew you lost.**

LOST is a quiet, single-player first-person 3D narrative adventure about following the trail of a missing child. Explore five connected places, notice what changes, and let the memories come at their own pace. There is no combat, score, or boss fight.

## Run locally

```bash
npm install
npm run dev
```

Production checks:

```bash
npm test
npm run build
```

## Controls

- WASD — move
- Mouse — look (pointer lock)
- E — interact
- J — Memory Journal
- M — mute/unmute
- Escape — release mouse and pause

Audio begins after entering a chapter by user gesture. Volume and mute are saved locally. Chapter progress is stored in `lost-progress-v1`; Continue restores the last scene and checkpoint. Starting a New Game asks for confirmation before clearing progress, clues, and the optional keepsake from this browser.

## Chapters

1. **The Station** — cold blue-grey rain, lanterns, an unsigned letter, a paper boat, changing graffiti, and a clock stopped at the player's local hour.
2. **The Abandoned House** — a dusty golden family home, three photographs, an unfinished drawing, a shifting letter, a mirror, and a five-second stillness memory.
3. **The Endless City** — concrete streets, rain, anonymous crowds, quiet spaces, and consequences carried forward from the House.
4. **The Forgotten Garden** — the Memory Ripple shapes the walkable route and glass-memory order. Reconstruct the fragments and awaken the central tree.
5. **The Final Room** — an intimate childhood room that brings the memories together and offers three personal, unranked emotional conclusions.

Geometry, textures, ambience, footsteps, whispers, and the Final Room music-box motif are generated locally. There are no external asset downloads. Chapter scenes are lazy-loaded and their procedural environment components can be replaced by licensed GLTF/GLB assets later.

## The Domino Protocol: The Memory Ripple

The House music-box decision is deterministic, idempotent, and saved in `lost-progress-v1`. Reconstructing the drawing, letter, paper boat, and stillness memory before activating it chooses the coherent path. An earlier activation chooses the fragmented path. The choice changes collision-gated routes and puzzle requirements in the House, City, and Garden. Both paths remain completable and converge at the memory tree and the Final Room. Final Room progress and the ending choice do not modify that original decision.

### Judge demonstration walkthrough — SPOILERS

**The following section reveals the final identity and the ending flow.**

Start a New Game and inspect all four Station clues before entering the House.

**Coherent route:** in the House, find the paper boat, all three photographs, drawing, and letter; inspect the mirror and stay still by the bedroom chair for five seconds; activate the music box after those memories. Solve the chronological photo puzzle and exit. In the City, find the clock, crossing, and boat; order them clock → crossing → boat and leave by the open familiar crossing. In the Garden, take the central stones, inspect the three glass fragments, order drawing → photograph → boat, activate the memory tree, and enter the open arch.

**Fragmented route:** in the House, enter the bedroom and activate the music box before reconstructing the earlier memories. Then gather the clues and stillness memory and leave by the side passage. In the City, follow the quiet alley, inspect the quiet sign and boat, and stay still at the sign-side alcove for five seconds before using the route marker. In the Garden, take the side path, read the pond inscription, remain still by the pond for five seconds, inspect the fragments, and order boat → drawing → photograph. Activate the memory tree and enter the open arch.

In the Final Room, interact with the folded letter, framed House memory, City clock, and Garden glass. Stand still beside the mirror for five seconds to hear the subtitled whisper. The coherent route can then interact with the mirror for the reveal. The fragmented route interacts with the mirror once to reconnect its memories, closes the brief note with E, and interacts again for the reveal. **The Little Wanderer is the Traveller's forgotten younger self.** Choose to carry the memories forward, make peace with the past, or stay a little longer. All three conclusions are valid and saved. Continue restores the ending screen.

## Keepsake privacy

The optional letter to the younger self is saved only in this browser under `lost-keepsake-v1`. It is never sent to a server. The player may skip it, download a plain-text copy, or delete the local copy from the keepsake screen.

## Development status

The original `LOST.pptx` is preserved as the narrative reference and is not to be committed. Save parsing and puzzle validation remain pure in `src/game/narrativeState.ts`, covered by `npm test`. No commit, push, merge, or deployment is performed without owner approval.

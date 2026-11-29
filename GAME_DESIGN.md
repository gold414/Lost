# LOST - Game Design

**Tagline:** A story about finding what you never knew you lost.

LOST is a real-time 3D first-person psychological narrative adventure. The player follows clues about the missing Little Wanderer through the Station, Abandoned House, Endless City, Forgotten Garden, and Final Room, eventually discovering that the child is their forgotten younger self. The reveal belongs near the end; early chapters use implication and recurring objects instead of confirmation. There is no combat, enemy, score, or boss fight.

## Story and recurring motifs

The opening asks the player to find a child last seen at the Station. A paper boat appears in multiple places, an unsigned letter changes pronouns, a local-time clock is stopped, graffiti changes as memories return, and a reflection suggests a childlike presence. The Memory Journal records discoveries. The final sequence is emotional and ends with a private keepsake letter.

## Chapters

1. **The Station:** cold blue-grey rain and warm lamps. The unsigned letter, paper boat, "Someone is waiting" graffiti, and clock stopped at the player's local hour open the route to the House.
2. **The Abandoned House:** a dusty golden afternoon across the hall, living room, and childhood bedroom. Three dated photos form a chronological puzzle; a five-second stillness reveals a whisper. The small music box is the central memory interaction. An early activation leaves the memory fragmented; investigating prior clues and stillness before activation lets it settle coherently.
3. **The Endless City:** cold concrete streets, wet reflections, moving anonymous silhouettes, lamps, empty benches, and a quiet alley. The House outcome changes the City route, clue set, and puzzle. The wall message evolves to "You were waiting" after the City route is reconstructed.
4. **The Forgotten Garden:** a sage-green, lavender, and dusty-gold return to a remembered place. The saved coherent/fragmented Memory Ripple path changes the collision-gated familiar or quiet route and the glass-fragment reconstruction requirements. A five-second pond stillness helps recover the missing photo memory on the fragmented route. The connected memories open the central tree, warm the garden, and unlock the Final Room.
5. **The Final Room:** an intimate golden childhood room. Four chapter memories converge; stillness at the mirror reveals the Little Wanderer as the Traveller's forgotten younger self. The fragmented path performs one additional restoration interaction before the reveal. Three equally valid emotional choices lead to the final wall message, completion screen, journal, and optional private keepsake letter.

## The Memory Ripple / Domino Protocol

`Music-box interaction -> stability state -> collision-gated House route -> House and City puzzle rules -> persistent City history -> collision-gated Garden route and glass puzzle -> memory tree -> Final Room unlock.`

The coherent route is chosen only after the House drawing, letter, boat, and stillness memory are found. It opens the familiar House passage; the chronological photo puzzle follows and remains necessary to leave the House. It leads to the City clock/crossing/boat landmark sequence, then the Garden's familiar stone path and drawing/photo/boat memory order. The fragmented route is chosen by earlier activation; it opens the House side passage and makes investigation plus stillness the House challenge, then the City quiet-sign/boat/stillness challenge through the separate alley, and finally the Garden's side path, pond clue/stillness requirement, and boat/drawing/photo order. Both paths remain completable, converge at the memory tree, and carry their history into the Final Room. Coherent memories connect through the four chapter keepsakes; fragmented memories need a separate stillness-led restoration before the mirror reveal. The emotional ending choice is saved independently and does not alter or rank the Ripple path.

## Controls and implementation

React and Vite provide the menu and overlays. TypeScript with Three.js, React Three Fiber, and Drei supplies the first-person world. Shared movement, collision gates, proximity interactions, pointer lock, scene fades, journal/save helpers, and Howler audio support the chapter modules. Audio begins after a user action. Geometry, textures, silhouettes, rain, and sound are procedural and can be replaced with licensed GLTF/GLB assets later. Saves use versioned localStorage and tolerate missing/older data.

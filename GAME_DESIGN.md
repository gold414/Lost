# LOST — Game Design
**Tagline:** A story about finding what you never knew you lost.

LOST is an immersive, real-time 3D first-person psychological narrative adventure for the browser. The player follows traces of a missing child, the Little Wanderer, through places suspended between memory and dream, and discovers the child is their forgotten younger self.

## Experience
First-person exploration through atmospheric 3D spaces, with story puzzles, a memory journal, dynamic graffiti, a five-second stillness mechanic, and a clock synchronized to the player's system time. No combat, enemies, scores, or boss fights. Progress is saved locally with story flags and checkpoints.

## Journey
1. The Station
2. Abandoned House
3. Endless City
4. Forgotten Garden
5. The Final Room

The journey ends with an emotional reveal and a private keepsake letter. Five recurring clues foreshadow the reveal: a paper boat, an unfinished drawing, a stopped clock, shifting pronouns in letters, and a reflection. The opening begins with an unsigned letter and a changing wall message. The prototype establishes the first-person 3D Station foundation; later work adds the full narrative, puzzles, journal, stillness trigger, reactive audio, and robust save-state content.

## Web implementation
React provides the title menu and diegetic overlays. React Three Fiber and Drei render and control the Three.js world. Procedural set pieces are organized for later GLTF/GLB and texture replacement. Howler.js plays original generated wind, rail, and footstep audio after user interaction; localStorage retains story flags and checkpoints.

## The Station opening
The first chapter opens in darkness with an unsigned note asking the player to find the Little Wanderer. Explore the platforms and discover four essential details: the letter, a folded paper boat, the wall message “Someone is waiting,” and the station clock stopped at the player's local hour. E examines nearby objects; J opens the persistent memory journal. Discovering all four opens the station gate toward the Abandoned House. The clock and graffiti foreshadow the story without exposing its final truth.

## The Abandoned House
The second chapter shifts from the Station's cold blue-grey to a dusty, nostalgic gold. The player can walk through an entrance hall, living room, and childhood bedroom, finding the recurring paper boat, an unfinished drawing, three photographs, a stopped 4:15 clock, a letter whose pronouns subtly shift, and a mirror that hints at a familiar child without confirming the reveal.

The three photographs carry dates and environmental context. Finding all three enables an in-world arrangement puzzle; placing them in chronological order reveals a short memory and opens the bedroom passage. The player can also remain still near the bedroom chair: five uninterrupted seconds trigger a quiet whisper and a journal memory. Movement resets the moment. The house exit opens only after the essential objects, photo memory, and stillness memory have been found. The Endless City is currently a transition placeholder.

House geometry, surfaces, and audio are generated locally and organized for later model and texture replacement. House checkpoints, clues, puzzle state, and stillness state are stored in the versioned `lost-progress-v1` save alongside the current scene and player position; the existing Station journal remains intact.

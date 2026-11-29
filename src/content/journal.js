/**
 * journal.js — Evolving notebook entries derived from player progress.
 * All text lives in src/content/.
 * Never reveal that the child is the traveller before the Garden.
 */

export function buildJournalEntries(state) {
  const entries = [];
  const clues = Array.isArray(state.clues) ? state.clues : [];
  const whispers = Array.isArray(state.whispers) ? state.whispers : [];
  const memories = Array.isArray(state.memories) ? state.memories : [];
  const choices = state.choices || {};

  // Opening entry (evolves as clues & memories grow)
  if (clues.length === 0 && memories.length === 0) {
    entries.push({
      id: 'opening',
      title: 'Empty Pages',
      body: 'I woke on a wet station platform with cold fog around my boots and a tunnel ahead that stays dark. When I stop moving, the air seems to listen back.',
      tag: 'Station',
    });
  } else if (clues.length < 4) {
    entries.push({
      id: 'opening',
      title: 'Piecing Things Together',
      body: `These fragments don't belong to a stranger — every quiet corner feels like an echo I walked out of years ago. (${clues.length} of 5 fragments found.)`,
      tag: 'Reflection',
    });
  } else if (!clues.includes(5)) {
    entries.push({
      id: 'opening',
      title: 'At the Edge of Remembering',
      body: 'The ticket, the photograph, the drawing, the boat — they all circle the same quiet afternoon. Whatever waits behind the Garden gate knows the rest.',
      tag: 'Reflection',
    });
  } else {
    entries.push({
      id: 'opening',
      title: 'The Glass',
      body: 'All along, the missing piece was never someone left behind. It was me.',
      tag: 'Garden',
    });
  }

  // Stillness memories & whispers
  if (memories.includes('station_bench_memory') || whispers.includes('station_bench')) {
    entries.push({
      id: 'whisper_bench',
      title: 'Echo from the Bench',
      body: '"Wait here. Don\'t move until the rails begin to hum." Sitting still beneath the lamp let the memory surface, and the dark tunnel ahead finally softened.',
      tag: 'Memory',
    });
  }

  if (memories.includes('station_boat_memory') || whispers.includes('station_boat')) {
    entries.push({
      id: 'whisper_boat',
      title: 'Rainwater Fleet',
      body: 'Beside the paper boat, a small laugh lingered in the puddle\'s reflection — careless and bright, before the rain stopped.',
      tag: 'Discovery',
    });
  }

  if (memories.includes('station_train_memory') || whispers.includes('station_train')) {
    entries.push({
      id: 'whisper_train',
      title: 'The Far Windows',
      body: 'Watching the distant train cars across the rails brought a brief voice from the dark: someone counting yellow windows like stars.',
      tag: 'Discovery',
    });
  }

  if (whispers.includes('station_letter')) {
    entries.push({
      id: 'whisper_letter',
      title: 'Unsigned Note',
      body: 'Whoever left the letter knew the fog only yields to stillness — not hurried footsteps.',
      tag: 'Station',
    });
  }

  // House entries
  if (state.flags?.houseClockTime) {
    const { hours, minutes } = state.flags.houseClockTime;
    const hh = String(hours).padStart(2, '0');
    const mm = String(minutes).padStart(2, '0');
    entries.push({
      id: 'house_clock',
      title: 'Frozen Hands',
      body: `The hallway clock stopped at ${hh}:${mm}. Time stopped here, waiting for someone to look closely at what was left behind.`,
      tag: 'House',
    });
  }

  if (choices.house_empathy === true) {
    entries.push({
      id: 'choice_house',
      title: 'Cedar & Wool',
      body: 'Folding the sweater on the armchair felt natural — like tidying up a room I still cared for.',
      tag: 'Memory',
    });
  } else if (choices.house_empathy === false) {
    entries.push({
      id: 'choice_house',
      title: 'Untouched Room',
      body: 'I left the sweater just as it lay. It felt wrong to rearrange someone else\'s evening.',
      tag: 'Memory',
    });
  }

  if (memories.includes('house_shadow_memory') || whispers.includes('house_shadow')) {
    entries.push({
      id: 'house_shadow',
      title: 'A Roof of Shadow',
      body: 'Moving the lantern cast a shadow roof onto the unfinished drawing. For a heartbeat, the house looked safe from the rain.',
      tag: 'Discovery',
    });
  }

  // City entries
  if (memories.includes('city_stillness_memory') || state.flags?.cityTicketFound) {
    entries.push({
      id: 'city_ticket',
      title: 'The Return Ticket',
      body: 'Stopping in the middle of the concrete rush slowed everything down. The return ticket was lying right in the white light, and the endless street finally opened.',
      tag: 'City',
    });
  }

  if (choices.city_empathy === true) {
    entries.push({
      id: 'choice_city',
      title: 'Oranges on the Step',
      body: 'Nobody stopped to look at me gathering the spilled fruit, yet it felt right not to leave them in the gutter.',
      tag: 'Memory',
    });
  } else if (choices.city_empathy === false) {
    entries.push({
      id: 'choice_city',
      title: 'Keeping Pace',
      body: 'I kept my eyes on the pavement like everyone else on the street.',
      tag: 'Memory',
    });
  }

  // Choice-sensitive reflections
  if (choices.market_kind === true) {
    entries.push({
      id: 'choice_market',
      title: 'Warmth Under the Awning',
      body: 'Shielding that small lantern felt instinctive. Even forgotten habits stay in the hands.',
      tag: 'Memory',
    });
  } else if (choices.market_kind === false) {
    entries.push({
      id: 'choice_market',
      title: 'Cold Aisles',
      body: 'I kept my distance from the flame. Looking back feels safer from across the street.',
      tag: 'Memory',
    });
  }

  if (choices.school_accept === true) {
    entries.push({
      id: 'choice_school',
      title: 'Chalk on My Fingers',
      body: 'The red door in that drawing was crooked on purpose. Whoever drew it was proud of the colour.',
      tag: 'Memory',
    });
  } else if (choices.school_accept === false) {
    entries.push({
      id: 'choice_school',
      title: 'Blank Slate',
      body: 'I wiped the dust away before the shape could finish forming. It hurt less to leave it blank.',
      tag: 'Memory',
    });
  }

  return entries;
}

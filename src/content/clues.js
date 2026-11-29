/**
 * clues.js — Clue metadata, descriptions, and evolving notebook notes.
 * Note: Never reveal that the child is the traveller before the Garden.
 */

const clues = [
  {
    id: 1,
    name: 'Torn Ticket',
    area: 'station',
    description: 'A fragment of a train ticket. The destination is smudged beyond reading.',
    journalText: 'Where was this bound for? The ink is torn across the middle — only the stamp of a small town remains.',
    evolvedText: [
      {
        requiresWhisper: 'station_bench',
        text: 'Sitting on the cold bench, the stamp on the ticket felt oddly familiar — like a place visited in summer.',
      },
      {
        requiresClue: 2,
        text: 'Beside the family photograph from the House, the ticket date matches the handwriting on the back.',
      },
    ],
  },
  {
    id: 2,
    name: 'Family Photograph',
    area: 'house',
    description: 'A warm sepia photograph tucked behind the stopped clock face.',
    journalText: 'Three figures stand in a sunlit doorway. One small face is blurred by thumbprints, yet the house behind them is unmistakable.',
    evolvedText: [
      {
        requiresClue: 3,
        text: 'The red door in this picture matches the chalk drawing found at the School.',
      },
    ],
  },
  {
    id: 3,
    name: 'Chalk Drawing',
    area: 'school',
    description: "A child's chalk drawing on a slate. A house with a red door.",
    journalText: 'Careful, uneven lines. Someone drew this slowly, pressing hard enough to leave white dust in the grain.',
    evolvedText: [
      {
        requiresClue: 4,
        text: 'Behind the house in the drawing, a blue line winds past the fence — the same bend as the River.',
      },
    ],
  },
  {
    id: 4,
    name: 'Paper Boat',
    area: 'river',
    description: 'A small paper boat, folded from a letter. The ink has run.',
    journalText: 'Someone sent this downstream. The words inside are washed pale, yet the creases are sharp and deliberate.',
    evolvedText: [
      {
        requiresClue: 5,
        text: 'Now the folded note makes sense. It was never meant for someone else to find.',
      },
    ],
  },
  {
    id: 5,
    name: 'Small Mirror',
    area: 'garden',
    description: 'A small hand mirror, its edge worn smooth.',
    journalText: 'The glass is clear now. I finally know whose memories I have been gathering.',
    evolvedText: [],
  },
];

export default clues;

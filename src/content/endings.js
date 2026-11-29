/**
 * endings.js — Ending conditions and text.
 */

const endings = {
  forgetting: {
    id: 'forgetting',
    name: 'Forgetting',
    condition: 'Reject the mirror',
    description: 'The Traveller walks back into the fog. The Station is empty. Credits roll in silence.',
    text: [
      'You set the mirror down.',
      'The garden fades. The path behind you closes.',
      'When you reach the station again, it is empty.',
      'You sit on the bench and wait for a train that will never come.',
    ],
  },
  remembering: {
    id: 'remembering',
    name: 'Remembering',
    condition: 'Accept the mirror, fewer than 3 kind choices',
    description: 'The child remembers but carries sadness. A bittersweet farewell.',
    text: [
      'You look into the mirror and see a child.',
      'Your child. You.',
      'The memories return — not all, but enough.',
      'Enough to know what was lost.',
      'You walk through the garden, carrying the weight of remembering.',
    ],
  },
  homecoming: {
    id: 'homecoming',
    name: 'Homecoming',
    condition: 'Accept the mirror, 3 or more kind choices',
    description: 'The world brightens. The child walks through the Garden gate into sunlight.',
    text: [
      'You look into the mirror and see a child.',
      'Your child. You.',
      'The world brightens. Colour bleeds back into everything.',
      'The gate opens, and beyond it — sunlight.',
      'You step through, and you are home.',
    ],
  },
  trueEnding: {
    id: 'trueEnding',
    name: 'True Ending',
    condition: 'Homecoming conditions + Music Box upgrade',
    description: 'After credits, the child arrives home. The lullaby plays.',
    text: [
      'You look into the mirror and see a child.',
      'Your child. You.',
      'The music box hums in your pocket. The melody has always been there.',
      'The gate opens, and beyond it — sunlight.',
      'You step through, and you are home.',
      '...',
      'The lullaby plays on.',
    ],
  },
};

export default endings;

/**
 * dialogue.js — All NPC and object dialogue trees.
 * Story text lives in src/content/ as required.
 * Note: Never reveal that the child is the traveller before the Garden.
 */

export const stationDialogue = {
  ticketMachine: {
    speaker: '',
    lines: [
      'The ticket machine is cracked and dark.',
      'Something is jammed in the brass slot... a torn scrap of heavy card.',
    ],
    choice: {
      id: 'station_ticket_machine',
      prompt: 'Reach into the jammed slot?',
      options: [
        {
          label: 'Pull the torn ticket free',
          choiceValue: 'took_ticket',
          clueId: 1,
          puzzleId: 'station_ticket',
          reply: [
            'Your fingers brush against dry cardboard. With a gentle tug, half a train ticket slides loose.',
            'It feels lighter than it looks, yet your chest tightens as you slip it into your coat.',
          ],
        },
        {
          label: 'Leave it for now',
          choiceValue: 'left_ticket',
          reply: [
            'You let your hand fall back to your side. The machine hums faintly, then goes quiet.',
          ],
        },
      ],
    },
  },
  ticketMachineDone: {
    speaker: '',
    lines: [
      'The slot is empty now. Only fine dust sits behind the cracked glass.',
    ],
  },
  unsignedLetter: {
    speaker: 'Unsigned Letter',
    lines: [
      'A folded sheet of station stationery rests beneath a paperweight, the signature smudged away by damp air.',
      '"If the tunnel at the end of the platform stays dark, stop pacing the stone."',
      '"Sit on the wooden bench beneath the warm lantern, stay completely still, and let the quiet return."',
    ],
    choice: {
      id: 'station_letter',
      prompt: 'Keep the letter folded on the crate?',
      options: [
        {
          label: 'Leave it weighted down for whoever comes next',
          choiceValue: 'left_letter',
          reply: [
            'You smooth the damp corner flat beneath the stone. The lamp above warms the ink.',
          ],
        },
        {
          label: 'Tuck the corner note into your journal',
          choiceValue: 'kept_letter',
          whisperId: 'station_letter',
          reply: [
            'The paper crackles softly as you fold it away. Somewhere nearby, a lantern steadies.',
          ],
        },
      ],
    },
  },
  paperBoat: {
    speaker: '',
    lines: [
      'A small boat folded from yesterday\'s timetable rests in a shallow rain puddle.',
      'The lantern light shimmers across its paper hull. If you stand very still beside it, the water settles like glass.',
    ],
  },
  bench: {
    speaker: '',
    lines: [
      'The wooden bench is damp around its iron armrests, warmed slightly by the post lantern overhead.',
      'Press [W] or [↑] to sit quietly, and [S] or [↓] when you want to stand again.',
    ],
  },
  tunnelLocked: {
    speaker: '',
    lines: [
      'The stone tunnel ahead swallows the platform light in thick fog.',
      'A quiet weight holds you back — something waiting by the station bench has not been remembered yet.',
    ],
  },
  tunnelOpen: {
    speaker: '',
    lines: [
      'Warm light now reaches partway into the brick arch, thinning the fog.',
      'Press [W] or [↑] to step through the tunnel toward The House.',
    ],
  },
};

export const stationStillnessSpots = {
  bench: {
    id: 'station_bench_memory',
    whisperId: 'station_bench',
    speaker: 'Child’s Whisper',
    subtitle: '“Wait here. Don’t move until the rails begin to hum.”',
    pan: -0.72,
  },
  boat: {
    id: 'station_boat_memory',
    whisperId: 'station_boat',
    speaker: 'Child’s Whisper',
    subtitle: '“Careful—if you blow too hard, it’ll tip before the puddle ends!”',
    pan: 0.7,
  },
  train: {
    id: 'station_train_memory',
    whisperId: 'station_train',
    speaker: 'Child’s Whisper',
    subtitle: '“Look at the far windows... they look like fallen stars.”',
    pan: 0.78,
  },
};

export const houseDialogue = {
  drawingUnfinished: {
    speaker: '',
    lines: [
      'A charcoal drawing of a house is pinned to the plaster wall — walls, a crooked door, two small windows.',
      'The roof is missing, left blank above the rafters.',
    ],
  },
  drawingCompletedByShadow: {
    speaker: '',
    lines: [
      'The lantern casts a sharp triangular shadow right above the drawn rafters.',
      'For a quiet second, the unfinished house looks whole.',
    ],
  },
  armchairEmpathy: {
    speaker: '',
    lines: [
      'A worn armchair sits in a slant of dusty gold light, a folded wool sweater draped over one arm.',
      'Someone left in the middle of an ordinary evening.',
    ],
    choice: {
      id: 'house_empathy',
      prompt: 'Straighten the folded sweater?',
      options: [
        {
          label: 'Fold it neatly and smooth the cushion',
          choiceValue: true,
          whisperId: 'house_empathy',
          reply: [
            'The wool still smells faintly of cedar and rain. The room feels a little warmer for the care.',
          ],
        },
        {
          label: 'Leave it undisturbed as you found it',
          choiceValue: false,
          reply: [
            'You step back quietly, letting the dust motes settle where they belong.',
          ],
        },
      ],
    },
  },
  clockLocked: (timeStr) => ({
    speaker: '',
    lines: [
      `A tall pendulum clock stands silent against the wainscot. Its brass hands are frozen at ${timeStr}.`,
      'Time stopped here. Behind the glass, a small latch waits for four framed memories to be set in order.',
    ],
  }),
  clockSolved: (timeStr) => ({
    speaker: '',
    lines: [
      `The clock case stands open beneath its frozen hands (${timeStr}).`,
      'Inside lay the family photograph — three people smiling in a warm doorway.',
    ],
  }),
  shadowLantern: (posLabel) => ({
    speaker: '',
    lines: [
      `You shift the brass table lantern (${posLabel}).`,
      'Its shadow stretches across the wall beside the unfinished drawing.',
    ],
  }),
  shadowSolved: {
    speaker: 'Quiet Whisper',
    whisperId: 'house_shadow',
    lines: [
      'The angled shadow of the wooden house-block lands neatly atop the drawn walls, forming a roof.',
      '“There—now the rain won’t get in!” a faint voice laughs from the doorway.',
    ],
  },
  doorwayLocked: {
    speaker: '',
    lines: [
      'The back hallway door is latched from within.',
      'The mantelpiece photographs and the silent clock still hold something you need to see.',
    ],
  },
  doorwayOpen: {
    speaker: '',
    lines: [
      'The hallway latch clicks free. Beyond it, chalk-scented air drifts down a quiet corridor.',
      'Press [W] or [↑] to step toward The School.',
    ],
  },
};

export const houseStillnessSpot = {
  id: 'house_gold_memory',
  whisperId: 'house_dust',
  speaker: 'Child’s Whisper',
  subtitle: '“Stand still—watch the dust turn into gold.”',
  pan: 0.65,
};

export const cityDialogue = {
  empathyStep: {
    speaker: '',
    lines: [
      'A torn paper bag lies spilled across the wet concrete steps as hurried shoes step right past it.',
      'Oranges roll softly toward the curb.',
    ],
    choice: {
      id: 'city_empathy',
      prompt: 'Pause in the rush to gather them?',
      options: [
        {
          label: 'Kneel down and gather the spilled fruit onto the step',
          choiceValue: true,
          whisperId: 'city_empathy',
          reply: [
            'The crowd parts around your shoulders without slowing, yet the cold concrete feels less empty.',
          ],
        },
        {
          label: 'Step over them and keep moving with the street',
          choiceValue: false,
          reply: [
            'Your boots click onward into the white glare.',
          ],
        },
      ],
    },
  },
  returnTicket: {
    speaker: '',
    lines: [
      'As the street noise fades, a stiff return ticket catches in the pale light by the curb.',
      'The stamp on the corner matches the torn half from the Station.',
    ],
  },
  graffiti: (line) => ({
    speaker: '',
    lines: [
      `Stenciled across the damp concrete wall in faded paint: "${line}"`,
    ],
  }),
  loopExitLocked: {
    speaker: '',
    lines: [
      'The concrete avenue stretches into another identical block of cold white lamps.',
      'Walking faster only brings the same corner back again.',
    ],
  },
  loopExitOpen: {
    speaker: '',
    lines: [
      'Beyond the last white lamp, the concrete gives way to a quiet iron fence.',
      'Press [W] or [↑] to walk toward The School.',
    ],
  },
};

export const cityStillnessSpot = {
  id: 'city_stillness_memory',
  whisperId: 'city_stillness',
  speaker: 'Child’s Whisper',
  subtitle: '“Stop running—the ticket fell right behind you.”',
  pan: -0.68,
};

export const areaDialogues = {
  market: {
    stall: {
      speaker: '',
      lines: [
        'Crates of paper-wrapped citrus sit untouched under a striped awning.',
        'The scent of peel and rain lingers in the warm air.',
      ],
      choice: {
        id: 'market_kind',
        prompt: 'A wooden lantern beside the stall flickers weakly.',
        options: [
          {
            label: 'Shield the flame with your sleeve',
            choiceValue: true,
            clueId: 2,
            reply: [
              'The warmth steadies. Tucked beneath the crate lid lies a bleached photograph.',
            ],
          },
          {
            label: 'Walk past without touching it',
            choiceValue: false,
            reply: [
              'The light gutters softly as you move on through the quiet aisle.',
            ],
          },
        ],
      },
    },
  },
  school: {
    desk: {
      speaker: '',
      lines: [
        'A small wooden desk sits by the tall window, dusted in pale chalk.',
      ],
      choice: {
        id: 'school_accept',
        prompt: 'A slate rests half-erased on top.',
        options: [
          {
            label: 'Trace the chalk lines gently',
            choiceValue: true,
            clueId: 3,
            reply: [
              'The smudges clear into a simple drawing of a house with a red door.',
            ],
          },
          {
            label: 'Wipe the slate clean',
            choiceValue: false,
            reply: [
              'White dust settles onto the floorboards, leaving the room even stiller.',
            ],
          },
        ],
      },
    },
  },
  river: {
    pier: {
      speaker: '',
      lines: [
        'Silver water laps softly against old timber pilings.',
        'Something white catches briefly against the reeds.',
      ],
      choice: {
        id: 'river_brave',
        prompt: 'Reach out from the bank?',
        options: [
          {
            label: 'Step into the shallow water to catch it',
            choiceValue: true,
            clueId: 4,
            reply: [
              'Cold water laps your boots as you lift a small folded paper boat.',
            ],
          },
          {
            label: 'Wait on the dry planks',
            choiceValue: false,
            reply: [
              'The current circles it back within reach anyway, soaking the edges.',
            ],
          },
        ],
      },
    },
  },
  garden: {
    pedestal: {
      speaker: '',
      lines: [
        'Golden light spills through the ivy-covered gate.',
        'On the stone pedestal rests a small hand mirror, warm to the touch.',
      ],
      choice: {
        id: 'garden_mirror',
        prompt: 'Look into the glass?',
        options: [
          {
            label: 'Hold the mirror up and remember',
            choiceValue: 'accept',
            clueId: 5,
            finishTrigger: true,
            reply: [
              'You look into the glass — and the face staring back is a child.',
              'Your own eyes. Your own small hands. Everything returns at once.',
            ],
          },
          {
            label: 'Set the mirror face down',
            choiceValue: 'reject',
            finishTrigger: true,
            reply: [
              'You turn away from the glass, letting the golden light soften back into fog.',
            ],
          },
        ],
      },
    },
  },
};

/**
 * areas.js — Area metadata and one-line Continue recaps.
 * Station, House, and City flow continuously in WorldScene.
 */

const areas = [
  {
    id: 'station',
    name: 'The Station',
    mood: 'Liminal, grey',
    keyColor: 0x4a5568,
    unlockedBy: null,
    sceneKey: 'WorldScene',
    spawnX: 320,
    recap: 'The Station — Rain hangs in the cold air, and the distant rails hum in the fog.',
  },
  {
    id: 'house',
    name: 'The House',
    mood: 'Dusty gold, nostalgic',
    keyColor: 0xd69e2e,
    unlockedBy: 'station_bench_memory',
    sceneKey: 'WorldScene',
    spawnX: 4100,
    recap: 'The House — Dusty gold light slants across quiet floorboards where a clock stands frozen.',
  },
  {
    id: 'city',
    name: 'The City',
    mood: 'Cold white, hurried',
    keyColor: 0xdce6f2,
    unlockedBy: 'house_photos',
    sceneKey: 'WorldScene',
    spawnX: 6760,
    recap: 'The City — Cold white streetlamps wash over concrete walls and a crowd that never looks up.',
  },
  {
    id: 'school',
    name: 'The School',
    mood: 'Anxious, echoing',
    keyColor: 0x8fbc8f,
    unlockedBy: 'city_stillness_memory',
    sceneKey: 'SchoolScene',
    spawnX: 400,
    recap: 'The School — Chalk dust drifts down quiet corridors where a bell never rings.',
  },
  {
    id: 'river',
    name: 'The River',
    mood: 'Peaceful, bittersweet',
    keyColor: 0x4fd1c5,
    unlockedBy: 3,
    sceneKey: 'RiverScene',
    spawnX: 400,
    recap: 'The River — Dark silver water carries folded paper past the tall reeds.',
  },
  {
    id: 'garden',
    name: 'The Garden',
    mood: 'Revelation, golden',
    keyColor: 0xecc94b,
    unlockedBy: [4, 5],
    sceneKey: 'GardenScene',
    spawnX: 400,
    recap: 'The Garden — Golden light settles over the overgrown gate at the end of the path.',
  },
];

export function getAreaById(id) {
  return areas.find((a) => a.id === id) || areas[0];
}

export default areas;

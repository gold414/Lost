import test from 'node:test'
import assert from 'node:assert/strict'
import { canSolvePhotoTimeline, continueScene, decodeProgress, readProgress, writeProgress, PHOTO_CHRONOLOGY } from '../src/game/narrativeState.ts'

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
}

test('photo timeline requires all photographs and exact chronological order', () => {
  const photos = PHOTO_CHRONOLOGY.map(id => 'photo-' + id)
  assert.equal(canSolvePhotoTimeline(photos.slice(0, 2), PHOTO_CHRONOLOGY), false)
  assert.equal(canSolvePhotoTimeline(photos, ['birthday-2000', 'summer-1998', 'summer-2001']), false)
  assert.equal(canSolvePhotoTimeline(photos, PHOTO_CHRONOLOGY), true)
})

test('missing and malformed progress restores to a safe station checkpoint', () => {
  assert.equal(decodeProgress(null).scene, 'station')
  assert.equal(decodeProgress('{bad json').room, 'entrance-hall')
  assert.equal(continueScene(decodeProgress(null), 'abandoned-house'), 'house')
})

test('save restoration keeps house scene, room, clues, puzzle and position', () => {
  const storage = memoryStorage()
  writeProgress({
    scene: 'house', room: 'childhood-bedroom', houseClues: ['paper-boat', 'photo-summer-1998'],
    photosSolved: true, stillnessHeard: true, position: [3.2, 1.68, -9.4],
  }, storage)
  const restored = readProgress(storage)
  assert.equal(restored.scene, 'house')
  assert.equal(restored.room, 'childhood-bedroom')
  assert.equal(restored.photosSolved, true)
  assert.equal(restored.stillnessHeard, true)
  assert.deepEqual(restored.position, [3.2, 1.68, -9.4])
  assert.deepEqual(restored.houseClues, ['paper-boat', 'photo-summer-1998'])
})

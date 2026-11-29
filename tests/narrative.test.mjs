import test from 'node:test'
import assert from 'node:assert/strict'
import { canSolvePhotoTimeline, canCompleteCity, canCompleteHouse, cityRouteAccess, houseExitAccess, continueScene, decodeProgress, readProgress, writeProgress, triggerMemoryRipple, PHOTO_CHRONOLOGY } from '../src/game/narrativeState.ts'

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

test('Memory Ripple chooses coherent only after earlier memories are reconstructed', () => {
  const base=decodeProgress(null)
  const ready={...base,scene:'house',photosSolved:true,stillnessHeard:true,houseClues:['unfinished-drawing','personal-letter','paper-boat']}
  const result=triggerMemoryRipple(ready)
  assert.equal(result.path,'coherent')
  assert.equal(result.changed,true)
  assert.equal(result.consequences.stability,88)
  assert.equal(result.consequences.houseRoute,'familiar')
  assert.equal(result.consequences.housePuzzle,'chronology')
  assert.equal(result.consequences.cityRoute,'landmarks')
  assert.equal(result.consequences.cityPuzzle,'landmarks')
  assert.deepEqual(houseExitAccess(result.path,true),{familiar:true,side:false})
  assert.deepEqual(cityRouteAccess(result.path,true),{familiar:true,quietAlley:false})
  const coherentReady={...result.progress,houseClues:[...result.progress.houseClues,...PHOTO_CHRONOLOGY.map(id=>'photo-'+id),'central-memory','bedroom-mirror','stillness-memory'],stillnessHeard:true}
  assert.equal(canCompleteHouse({...coherentReady,photosSolved:false}),false)
  assert.equal(canCompleteHouse({...coherentReady,photosSolved:true}),true)
})

test('same Memory Ripple interaction before earlier memories locks the fragmented path', () => {
  const early=decodeProgress(null)
  const result=triggerMemoryRipple({...early,scene:'house',houseClues:['photo-summer-1998']})
  assert.equal(result.path,'fragmented')
  assert.equal(result.consequences.stability,24)
  assert.equal(result.consequences.houseRoute,'alley')
  assert.equal(result.consequences.housePuzzle,'stillness-clues')
  assert.equal(result.consequences.cityRoute,'quiet-alley')
  assert.equal(result.consequences.cityPuzzle,'stillness')
  assert.deepEqual(houseExitAccess(result.path,true),{familiar:false,side:true})
  assert.deepEqual(cityRouteAccess(result.path,true),{familiar:false,quietAlley:true})
  const fragmentedReady={...result.progress,houseClues:[...result.progress.houseClues,...PHOTO_CHRONOLOGY.map(id=>'photo-'+id),'paper-boat','unfinished-drawing','personal-letter','central-memory','bedroom-mirror','stillness-memory'],stillnessHeard:true}
  assert.equal(canCompleteHouse({...fragmentedReady,photosSolved:false}),true)
  const previouslyChanged={...result.progress,memoryStability:31}
  const repeated=triggerMemoryRipple(previouslyChanged)
  assert.equal(repeated.changed,false)
  assert.equal(repeated.path,'fragmented')
  assert.equal(repeated.progress,previouslyChanged)
})

test('both City routes require their distinct evidence and solve state', () => {
  const coherent={...decodeProgress(null),memoryPath:'coherent',cityClues:['city-clock','city-crossing','city-boat'],cityPuzzleSolved:true}
  assert.equal(canCompleteCity(coherent),true)
  assert.equal(canCompleteCity({...coherent,cityPuzzleSolved:false}),false)
  const fragmented={...decodeProgress(null),memoryPath:'fragmented',cityClues:['city-quiet-sign','city-boat'],cityStillnessHeard:true,cityPuzzleSolved:true}
  assert.equal(canCompleteCity(fragmented),true)
  assert.equal(canCompleteCity({...fragmented,cityStillnessHeard:false}),false)
})

test('Ripple path and City consequences survive save restoration and legacy saves migrate', () => {
  const storage=memoryStorage()
  writeProgress({scene:'city',memoryPath:'fragmented',memoryStability:24,cityClues:['city-quiet-sign','city-boat'],cityStillnessHeard:true,cityPuzzleSolved:true,position:[6,1.68,-20]},storage)
  const loaded=readProgress(storage)
  assert.equal(loaded.memoryPath,'fragmented')
  assert.equal(loaded.memoryStability,24)
  assert.equal(loaded.cityStillnessHeard,true)
  assert.equal(canCompleteCity(loaded),true)
  const old=decodeProgress(JSON.stringify({scene:'house',room:'living-room',houseClues:['paper-boat'],photosSolved:true,stillnessHeard:true,position:[1,1.68,2]}))
  assert.equal(old.memoryPath,'unresolved')
  assert.deepEqual(old.cityClues,[])
  const oldCity=decodeProgress(JSON.stringify({scene:'city',houseClues:['paper-boat'],position:[0,1.68,0]}))
  assert.equal(oldCity.memoryPath,'coherent')
  assert.equal(cityRouteAccess(oldCity.memoryPath,false).familiar,false)
})

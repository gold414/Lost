import test from 'node:test'
import assert from 'node:assert/strict'
import { readAudioPreferences, writeAudioPreferences } from '../src/game/audio.ts'
import { activateGardenTree, canEnterFinalRoom, canSolveGardenPuzzle, canSolvePhotoTimeline, canCompleteCity, canCompleteHouse, cityRouteAccess, houseExitAccess, gardenMemoryOrder, gardenRouteAccess, discoverGardenFragment, continueScene, decodeProgress, readProgress, writeProgress, triggerMemoryRipple, GARDEN_FRAGMENTS, PHOTO_CHRONOLOGY, FINAL_MEMORY_IDS, discoverFinalMemory, canRestoreFinalMemory, canRevealIdentity, revealIdentity, chooseEnding, endingText } from '../src/game/narrativeState.ts'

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

test('Garden route and glass puzzle requirements follow the saved Ripple path', () => {
  const coherent={...decodeProgress(null),scene:'garden',memoryPath:'coherent'}
  const fragmented={...decodeProgress(null),scene:'garden',memoryPath:'fragmented'}
  assert.deepEqual(gardenRouteAccess(coherent.memoryPath),{familiar:true,quiet:false})
  assert.deepEqual(gardenRouteAccess(fragmented.memoryPath),{familiar:false,quiet:true})
  assert.deepEqual(gardenMemoryOrder(coherent.memoryPath),['garden-drawing','garden-photo','garden-boat'])
  assert.deepEqual(gardenMemoryOrder(fragmented.memoryPath),['garden-boat','garden-drawing','garden-photo'])
  const allCoherent={...coherent,gardenFragments:[...GARDEN_FRAGMENTS]}
  assert.equal(canSolveGardenPuzzle(allCoherent,gardenMemoryOrder('coherent')),true)
  assert.equal(canSolveGardenPuzzle(allCoherent,gardenMemoryOrder('fragmented')),false)
  const allFragmented={...fragmented,gardenFragments:[...GARDEN_FRAGMENTS]}
  assert.equal(canSolveGardenPuzzle(allFragmented,gardenMemoryOrder('fragmented')),false)
  assert.equal(canSolveGardenPuzzle({...allFragmented,gardenStillnessHeard:true,gardenClues:['garden-pond-inscription']},gardenMemoryOrder('fragmented')),true)
})

test('fragment collection, Garden puzzle, tree activation, and Final Room are idempotent and gated', () => {
  let progress={...decodeProgress(null),scene:'garden',memoryPath:'coherent'}
  assert.equal(activateGardenTree(progress).changed,false)
  for(const id of GARDEN_FRAGMENTS)progress=discoverGardenFragment(id,progress)
  const duplicate=discoverGardenFragment(GARDEN_FRAGMENTS[0],progress)
  assert.equal(duplicate.gardenFragments.length,3)
  assert.equal(canEnterFinalRoom(progress),false)
  const solved={...progress,gardenMemoriesSolved:canSolveGardenPuzzle(progress,gardenMemoryOrder('coherent'))}
  assert.equal(canEnterFinalRoom(solved),false)
  const activated=activateGardenTree(solved)
  assert.equal(activated.changed,true)
  assert.equal(canEnterFinalRoom(activated.progress),true)
  assert.equal(activateGardenTree(activated.progress).changed,false)
  assert.equal(activated.progress.gardenClues.filter(id=>id==='garden-memory-tree').length,1)
})

test('mute and volume preferences persist across chapter reloads',()=>{
  const storage=memoryStorage()
  writeAudioPreferences({muted:true,volume:.61},storage)
  assert.deepEqual(readAudioPreferences(storage),{muted:true,volume:.61})
  writeAudioPreferences({volume:2},storage)
  assert.deepEqual(readAudioPreferences(storage),{muted:true,volume:1})
})

test('Garden checkpoint and memory history survive reload; older City saves remain compatible',()=>{
  const storage=memoryStorage()
  writeProgress({scene:'garden',memoryPath:'fragmented',memoryStability:24,position:[6.2,1.68,-17],gardenClues:['garden-pond-inscription','garden-pond-stillness'],gardenFragments:['garden-boat','garden-drawing','garden-photo'],gardenStillnessHeard:true,gardenMemoriesSolved:true,gardenTreeAwakened:true},storage)
  const restored=readProgress(storage)
  assert.equal(restored.scene,'garden')
  assert.equal(restored.memoryPath,'fragmented')
  assert.deepEqual(restored.position,[6.2,1.68,-17])
  assert.deepEqual(restored.gardenFragments,['garden-boat','garden-drawing','garden-photo'])
  assert.equal(canEnterFinalRoom(restored),true)
  assert.equal(continueScene(decodeProgress(JSON.stringify({scene:'final-room'})),null),'garden')
  assert.equal(continueScene(restored,null),'garden')
  const old=decodeProgress(JSON.stringify({scene:'city',memoryPath:'fragmented',cityPuzzleSolved:true}))
  assert.equal(old.memoryPath,'fragmented')
  assert.deepEqual(old.gardenClues,[])
  assert.equal(old.gardenTreeAwakened,false)
})

test('Final Room entry stays gated by the Garden convergence and both Ripple paths initialize safely',()=>{
  const coherent={...decodeProgress(null),memoryPath:'coherent',scene:'final-room'}
  const fragmented={...decodeProgress(null),memoryPath:'fragmented',scene:'final-room'}
  assert.equal(canEnterFinalRoom(coherent),false)
  assert.equal(canEnterFinalRoom(fragmented),false)
  assert.deepEqual(coherent.finalMemories,[])
  assert.equal(coherent.finalMemoryRestored,false)
  const gate={...fragmented,gardenMemoriesSolved:true,gardenTreeAwakened:true}
  assert.equal(canEnterFinalRoom(gate),true)
})

test('Final convergence records the four chapter memories once and coherence can reveal after stillness',()=>{
  let p={...decodeProgress(null),scene:'final-room',memoryPath:'coherent',finalStillnessHeard:true}
  for(const id of FINAL_MEMORY_IDS)p=discoverFinalMemory(p,id)
  p=discoverFinalMemory(p,'station')
  assert.equal(p.finalMemories.length,4)
  assert.equal(canRevealIdentity(p),true)
  const result=revealIdentity(p)
  assert.equal(result.changed,true)
  assert.equal(revealIdentity(result.progress).changed,false)
})

test('fragmented path needs gathered memories, stillness, and a separate restoration action before revelation',()=>{
  let p={...decodeProgress(null),scene:'final-room',memoryPath:'fragmented',finalStillnessHeard:true}
  for(const id of FINAL_MEMORY_IDS)p=discoverFinalMemory(p,id)
  assert.equal(canRestoreFinalMemory(p),true)
  assert.equal(canRevealIdentity(p),false)
  const restored={...p,finalMemoryRestored:true}
  assert.equal(canRevealIdentity(restored),true)
  assert.equal(canRevealIdentity({...restored,finalStillnessHeard:false}),false)
})

test('all three emotional endings are reachable, distinct, idempotent, and do not change Ripple path',()=>{
  const endings=['carry-forward','make-peace','stay-longer']
  const base={...decodeProgress(null),memoryPath:'fragmented',finalRevealed:true}
  const texts=endings.map(choice=>endingText(choice))
  assert.equal(new Set(texts).size,3)
  for(const choice of endings){
    const picked=chooseEnding(base,choice)
    assert.equal(picked.changed,true)
    assert.equal(picked.progress.endingChoice,choice)
    assert.equal(picked.progress.memoryPath,'fragmented')
    assert.equal(chooseEnding(picked.progress,'carry-forward').changed,false)
  }
  assert.equal(chooseEnding({...base,finalRevealed:false},'stay-longer').changed,false)
})

test('Final Room memories, restoration, reveal and ending choice persist and tolerate old saves',()=>{
  const storage=memoryStorage()
  const saved=writeProgress({scene:'final-room',memoryPath:'fragmented',gardenMemoriesSolved:true,gardenTreeAwakened:true,finalMemories:[...FINAL_MEMORY_IDS],finalStillnessHeard:true,finalMemoryRestored:true,finalRevealed:true,endingChoice:'make-peace',position:[1.2,1.68,-2]},storage)
  const restored=readProgress(storage)
  assert.equal(restored.scene,'final-room')
  assert.deepEqual(restored.finalMemories,[...FINAL_MEMORY_IDS])
  assert.equal(restored.finalMemoryRestored,true)
  assert.equal(restored.finalRevealed,true)
  assert.equal(restored.endingChoice,'make-peace')
  assert.deepEqual(restored.position,[1.2,1.68,-2])
  assert.equal(continueScene(restored,null),'final-room')
  assert.equal(saved.memoryPath,'fragmented')
  const legacy=decodeProgress(JSON.stringify({scene:'final-room',memoryPath:'fragmented',gardenTreeAwakened:true}))
  assert.deepEqual(legacy.finalMemories,[])
  assert.equal(legacy.endingChoice,null)
  assert.equal(legacy.finalRevealed,false)
  assert.equal(continueScene(legacy,null),'garden')
})

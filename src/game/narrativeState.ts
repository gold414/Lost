export const PROGRESS_KEY = 'lost-progress-v1'
export type SceneId = 'station' | 'house' | 'city' | 'garden' | 'final-room'
export type HouseRoom = 'entrance-hall' | 'living-room' | 'childhood-bedroom' | 'exit-doorway'
export type PhotoId = 'summer-1998' | 'birthday-2000' | 'summer-2001'
export type MemoryPath = 'unresolved' | 'coherent' | 'fragmented'
export type CityPuzzlePath = 'landmarks' | 'stillness'
export type GardenFragmentId = 'garden-drawing' | 'garden-boat' | 'garden-photo'
export type EndingChoice = 'carry-forward' | 'make-peace' | 'stay-longer'
export interface GameProgress {
  version: 1
  scene: SceneId
  room: HouseRoom
  houseClues: string[]
  photosSolved: boolean
  stillnessHeard: boolean
  position: [number, number, number]
  memoryPath: MemoryPath
  memoryStability: number
  cityClues: string[]
  cityStillnessHeard: boolean
  cityPuzzleSolved: boolean
  gardenClues: string[]
  gardenFragments: GardenFragmentId[]
  gardenStillnessHeard: boolean
  gardenMemoriesSolved: boolean
  gardenTreeAwakened: boolean
  finalMemories: string[]
  finalStillnessHeard: boolean
  finalMemoryRestored: boolean
  finalRevealed: boolean
  endingChoice: EndingChoice | null
}
export const PHOTO_CHRONOLOGY: readonly PhotoId[] = ['summer-1998', 'birthday-2000', 'summer-2001']
const validScenes: SceneId[] = ['station', 'house', 'city', 'garden', 'final-room']
const validRooms: HouseRoom[] = ['entrance-hall', 'living-room', 'childhood-bedroom', 'exit-doorway']
const initial: GameProgress = { version: 1, scene: 'station', room: 'entrance-hall', houseClues: [], photosSolved: false, stillnessHeard: false, position: [0, 1.68, 13], memoryPath:'unresolved', memoryStability:50, cityClues:[], cityStillnessHeard:false, cityPuzzleSolved:false, gardenClues:[], gardenFragments:[], gardenStillnessHeard:false, gardenMemoriesSolved:false, gardenTreeAwakened:false, finalMemories:[], finalStillnessHeard:false, finalMemoryRestored:false, finalRevealed:false, endingChoice:null }
export type StoragePort = Pick<Storage, 'getItem' | 'setItem'>

export function decodeProgress(raw: string | null): GameProgress {
  if (!raw) return { ...initial, houseClues: [], position: [...initial.position] }
  try {
    const parsed: Partial<GameProgress> = JSON.parse(raw)
    const pos = Array.isArray(parsed.position) && parsed.position.length === 3 && parsed.position.every(Number.isFinite)
      ? parsed.position as [number, number, number] : [...initial.position] as [number, number, number]
    return {
      version: 1,
      scene: validScenes.includes(parsed.scene as SceneId) ? parsed.scene as SceneId : 'station',
      room: validRooms.includes(parsed.room as HouseRoom) ? parsed.room as HouseRoom : 'entrance-hall',
      houseClues: Array.isArray(parsed.houseClues) ? [...new Set(parsed.houseClues.filter((item): item is string => typeof item === 'string'))] : [],
      photosSolved: parsed.photosSolved === true,
      stillnessHeard: parsed.stillnessHeard === true,
      position: pos,
      memoryPath: parsed.memoryPath==='coherent'||parsed.memoryPath==='fragmented'?parsed.memoryPath:(parsed.scene==='city'||parsed.scene==='garden'||parsed.scene==='final-room')?'coherent':'unresolved',
      memoryStability: Number.isFinite(parsed.memoryStability)?Math.max(0,Math.min(100,Number(parsed.memoryStability))):(parsed.scene==='city'||parsed.scene==='garden'||parsed.scene==='final-room')?88:50,
      cityClues: Array.isArray(parsed.cityClues)?[...new Set(parsed.cityClues.filter((item):item is string=>typeof item==='string'))]:[],
      cityStillnessHeard: parsed.cityStillnessHeard===true,
      cityPuzzleSolved: parsed.cityPuzzleSolved===true,
      gardenClues: Array.isArray(parsed.gardenClues)?[...new Set(parsed.gardenClues.filter((item):item is string=>typeof item==='string'))]:[],
      gardenFragments: Array.isArray(parsed.gardenFragments)?[...new Set(parsed.gardenFragments.filter((item):item is GardenFragmentId=>['garden-drawing','garden-boat','garden-photo'].includes(item)))]:[],
      gardenStillnessHeard: parsed.gardenStillnessHeard===true,
      gardenMemoriesSolved: parsed.gardenMemoriesSolved===true,
      gardenTreeAwakened: parsed.gardenTreeAwakened===true,
      finalMemories: Array.isArray(parsed.finalMemories)?[...new Set(parsed.finalMemories.filter((item):item is string=>['station','house','city','garden'].includes(item)))]:[],
      finalStillnessHeard: parsed.finalStillnessHeard===true,
      finalMemoryRestored: parsed.finalMemoryRestored===true,
      finalRevealed: parsed.finalRevealed===true,
      endingChoice: ['carry-forward','make-peace','stay-longer'].includes(parsed.endingChoice as string)?parsed.endingChoice as EndingChoice:null,
    }
  } catch { return { ...initial, houseClues: [], position: [...initial.position] } }
}

export function readProgress(storage: StoragePort = localStorage): GameProgress {
  try { return decodeProgress(storage.getItem(PROGRESS_KEY)) } catch { return decodeProgress(null) }
}

export function writeProgress(patch: Partial<GameProgress>, storage: StoragePort = localStorage): GameProgress {
  const next = { ...readProgress(storage), ...patch, version: 1 as const }
  try { storage.setItem(PROGRESS_KEY, JSON.stringify(next)) } catch { /* Keep the current play session usable if storage is unavailable. */ }
  return next
}

export function discoverHouseClue(id: string, progress: GameProgress): GameProgress {
  return progress.houseClues.includes(id) ? progress : { ...progress, houseClues: [...progress.houseClues, id] }
}

export function canSolvePhotoTimeline(discovered: readonly string[], order: readonly PhotoId[]): boolean {
  return PHOTO_CHRONOLOGY.every(id => discovered.includes('photo-' + id))
    ? PHOTO_CHRONOLOGY.every((id, index) => order[index] === id)
    : false
}

export function continueScene(progress: GameProgress, legacyScene: string | null): SceneId {
  let target: SceneId = progress.scene
  if (progress.scene === 'station') {
    if (legacyScene === 'abandoned-house') target = 'house'
    else if (legacyScene === 'endless-city') target = 'city'
    else if (legacyScene === 'forgotten-garden') target = 'garden'
    else if (legacyScene === 'final-room') target = 'final-room'
  }
  return target === 'final-room' && !canEnterFinalRoom(progress) ? 'garden' : target
}

export interface MemoryRippleResult {
  progress: GameProgress
  changed: boolean
  path: Exclude<MemoryPath,'unresolved'>
  consequences: { stability:number; houseRoute:'familiar'|'alley'; housePuzzle:'chronology'|'stillness-clues'; cityRoute:'landmarks'|'quiet-alley'; cityPuzzle:CityPuzzlePath }
}

/** One idempotent interaction updates memory state, physical route, puzzle demand, and future chapter state. */
export function triggerMemoryRipple(progress:GameProgress):MemoryRippleResult {
  const alreadyTriggered=progress.memoryPath!=='unresolved'
  const path:Exclude<MemoryPath,'unresolved'>=alreadyTriggered
    ? progress.memoryPath as Exclude<MemoryPath,'unresolved'>
    : progress.stillnessHeard&&['unfinished-drawing','personal-letter','paper-boat'].every(id=>progress.houseClues.includes(id))?'coherent':'fragmented'
  const coherent=path==='coherent'
  const next:GameProgress=alreadyTriggered?progress:{...progress,memoryPath:path,memoryStability:coherent?88:24}
  return {progress:next,changed:!alreadyTriggered,path,consequences:{
    stability:next.memoryStability,
    houseRoute:coherent?'familiar':'alley',
    housePuzzle:coherent?'chronology':'stillness-clues',
    cityRoute:coherent?'landmarks':'quiet-alley',
    cityPuzzle:coherent?'landmarks':'stillness',
  }}
}

export function houseExitAccess(path:MemoryPath,unlocked:boolean){return{familiar:path==='coherent'&&unlocked,side:path==='fragmented'&&unlocked}}
export function cityRouteAccess(path:MemoryPath,puzzleSolved:boolean){return{familiar:path==='coherent'&&puzzleSolved,quietAlley:path==='fragmented'&&puzzleSolved}}

export function canCompleteCity(progress:GameProgress):boolean {
  if(progress.memoryPath==='coherent')return progress.cityPuzzleSolved&&['city-clock','city-crossing','city-boat'].every(id=>progress.cityClues.includes(id))
  if(progress.memoryPath==='fragmented')return progress.cityPuzzleSolved&&progress.cityStillnessHeard&&['city-quiet-sign','city-boat'].every(id=>progress.cityClues.includes(id))
  return false
}

export function canCompleteHouse(progress:GameProgress):boolean {
  const clues=[...PHOTO_CHRONOLOGY.map(id=>'photo-'+id),'paper-boat','unfinished-drawing','personal-letter','bedroom-mirror','central-memory','stillness-memory']
  return progress.memoryPath!=='unresolved'&&progress.stillnessHeard&&clues.every(id=>progress.houseClues.includes(id))&&(progress.memoryPath==='fragmented'||progress.photosSolved)
}

export function discoverCityClue(id:string,progress:GameProgress):GameProgress {
  return progress.cityClues.includes(id)?progress:{...progress,cityClues:[...progress.cityClues,id]}
}

export const GARDEN_FRAGMENTS:readonly GardenFragmentId[]=['garden-drawing','garden-boat','garden-photo']
export function gardenRouteAccess(path:MemoryPath){return{familiar:path==='coherent',quiet:path==='fragmented'}}
export function gardenMemoryOrder(path:MemoryPath):readonly GardenFragmentId[] {
  return path==='fragmented'?['garden-boat','garden-drawing','garden-photo']:['garden-drawing','garden-photo','garden-boat']
}
export function canSolveGardenPuzzle(progress:GameProgress,order:readonly GardenFragmentId[]):boolean {
  const hasFragments=GARDEN_FRAGMENTS.every(id=>progress.gardenFragments.includes(id))
  const investigated=progress.memoryPath!=='fragmented'||(progress.gardenStillnessHeard&&progress.gardenClues.includes('garden-pond-inscription'))
  const expected=gardenMemoryOrder(progress.memoryPath)
  return hasFragments&&investigated&&expected.every((id,index)=>order[index]===id)
}
export function discoverGardenClue(id:string,progress:GameProgress):GameProgress {
  return progress.gardenClues.includes(id)?progress:{...progress,gardenClues:[...progress.gardenClues,id]}
}
export function discoverGardenFragment(id:GardenFragmentId,progress:GameProgress):GameProgress {
  return progress.gardenFragments.includes(id)?progress:{...progress,gardenFragments:[...progress.gardenFragments,id]}
}
export function activateGardenTree(progress:GameProgress):{progress:GameProgress;changed:boolean} {
  if(!progress.gardenMemoriesSolved||progress.gardenTreeAwakened)return{progress,changed:false}
  return{progress:{...progress,gardenTreeAwakened:true,gardenClues:progress.gardenClues.includes('garden-memory-tree')?progress.gardenClues:[...progress.gardenClues,'garden-memory-tree']},changed:true}
}
export function canEnterFinalRoom(progress:GameProgress):boolean{return progress.gardenMemoriesSolved&&progress.gardenTreeAwakened}

export const FINAL_MEMORY_IDS = ['station','house','city','garden'] as const
export function discoverFinalMemory(progress:GameProgress,id:string):GameProgress {
  if(!FINAL_MEMORY_IDS.includes(id as typeof FINAL_MEMORY_IDS[number])||progress.finalMemories.includes(id))return progress
  return {...progress,finalMemories:[...progress.finalMemories,id]}
}
export function canRestoreFinalMemory(progress:GameProgress):boolean {
  return progress.memoryPath==='fragmented'&&FINAL_MEMORY_IDS.every(id=>progress.finalMemories.includes(id))&&progress.finalStillnessHeard
}
export function canRevealIdentity(progress:GameProgress):boolean {
  return FINAL_MEMORY_IDS.every(id=>progress.finalMemories.includes(id))&&(progress.memoryPath!=='fragmented'||progress.finalMemoryRestored)&&progress.finalStillnessHeard
}
export function revealIdentity(progress:GameProgress):{progress:GameProgress;changed:boolean} {
  if(!canRevealIdentity(progress)||progress.finalRevealed)return{progress,changed:false}
  return{progress:{...progress,finalRevealed:true},changed:true}
}
export function chooseEnding(progress:GameProgress,choice:EndingChoice):{progress:GameProgress;changed:boolean} {
  if(!progress.finalRevealed||progress.endingChoice)return{progress,changed:false}
  return{progress:{...progress,endingChoice:choice},changed:true}
}
export function endingText(choice:EndingChoice):string {
  return choice==='carry-forward'?'I will carry the small voice with me. It was never asking me to turn back.':choice==='make-peace'?'I can let the past be whole without asking it to happen again.':'There is no hurry in this room. I can stay until the quiet feels like mine.'
}

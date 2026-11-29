export const PROGRESS_KEY = 'lost-progress-v1'
export type SceneId = 'station' | 'house' | 'city'
export type HouseRoom = 'entrance-hall' | 'living-room' | 'childhood-bedroom' | 'exit-doorway'
export type PhotoId = 'summer-1998' | 'birthday-2000' | 'summer-2001'
export interface GameProgress {
  version: 1
  scene: SceneId
  room: HouseRoom
  houseClues: string[]
  photosSolved: boolean
  stillnessHeard: boolean
  position: [number, number, number]
}
export const PHOTO_CHRONOLOGY: readonly PhotoId[] = ['summer-1998', 'birthday-2000', 'summer-2001']
const validScenes: SceneId[] = ['station', 'house', 'city']
const validRooms: HouseRoom[] = ['entrance-hall', 'living-room', 'childhood-bedroom', 'exit-doorway']
const initial: GameProgress = { version: 1, scene: 'station', room: 'entrance-hall', houseClues: [], photosSolved: false, stillnessHeard: false, position: [0, 1.68, 13] }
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
  if (progress.scene !== 'station') return progress.scene
  if (legacyScene === 'abandoned-house') return 'house'
  if (legacyScene === 'endless-city') return 'city'
  return 'station'
}

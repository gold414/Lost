import { lazy, Suspense, useEffect, useState } from 'react'
import { continueScene, readProgress, writeProgress, type SceneId } from './game/narrativeState'
import './game/city.css'
const SAVE_KEY = 'lost-save-v1'
const StationExperience = lazy(() => import('./game/StationScene').then((module) => ({ default: module.StationExperience })))
const HouseExperience = lazy(() => import('./game/AbandonedHouseScene').then((module) => ({ default: module.AbandonedHouseExperience })))
const CityExperience = lazy(() => import('./game/EndlessCityScene').then((module) => ({ default: module.EndlessCityExperience })))
const GardenExperience = lazy(() => import('./game/ForgottenGardenScene').then((module) => ({ default: module.ForgottenGardenExperience })))
function GameView({ onExit, fresh, scene, onSceneChange }: { onExit: () => void; fresh: boolean; scene: SceneId; onSceneChange: (scene: SceneId) => void }) {
  return <Suspense fallback={<div className="station-loading">The next room is coming into focus…</div>}>
    {scene==='house'?<HouseExperience onExit={onExit} onAdvance={()=>onSceneChange('city')}/>:scene==='city'?<CityExperience onExit={onExit} onAdvance={()=>onSceneChange('garden')}/>:scene==='garden'?<GardenExperience onExit={onExit} onAdvance={()=>onSceneChange('final-room')}/>:scene==='final-room'?
      <main className="city-placeholder final-room-placeholder"><p className="eyebrow">CHAPTER FIVE · THE FINAL ROOM</p><h1>The Final Room</h1><p>The garden has brought the memories this far. The last room is being prepared; the story has not yet asked its final question.</p><button className="primary-button" onClick={onExit}>Return to title</button></main>:
      <StationExperience onExit={onExit} onAdvance={()=>onSceneChange('house')} fresh={fresh}/>}
  </Suspense>
}
export default function App() {
  const [playing, setPlaying] = useState(false), [hasSave, setHasSave] = useState(() => localStorage.getItem(SAVE_KEY) === 'started')
  const [freshGame,setFreshGame]=useState(false)
  const [gameScene,setGameScene]=useState<SceneId>(()=>continueScene(readProgress(),localStorage.getItem('lost-scene-v1')))
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 15_000); return () => window.clearInterval(timer) }, [])
  const start = () => { localStorage.setItem(SAVE_KEY, 'started'); localStorage.removeItem('lost-journal-v1'); localStorage.removeItem('lost-house-journal-v1'); localStorage.removeItem('lost-progress-v1'); localStorage.removeItem('lost-story-v1'); localStorage.removeItem('lost-scene-v1'); writeProgress({scene:'station',room:'entrance-hall',houseClues:[],photosSolved:false,stillnessHeard:false,position:[0,1.68,13]});setGameScene('station');setHasSave(true);setFreshGame(true);setPlaying(true) }
  const continueGame = () => { const scene=continueScene(readProgress(),localStorage.getItem('lost-scene-v1'));setGameScene(scene);setFreshGame(false);setPlaying(true) }
  const changeScene=(scene:SceneId)=>{setGameScene(scene);writeProgress({scene,room:scene==='house'?'entrance-hall':'exit-doorway',position:[0,1.68,scene==='city'?12:13]});localStorage.setItem('lost-scene-v1',scene==='house'?'abandoned-house':scene==='city'?'endless-city':scene==='garden'?'forgotten-garden':scene==='final-room'?'final-room':'station')}
  if (playing) return <GameView onExit={() => setPlaying(false)} fresh={freshGame} scene={gameScene} onSceneChange={changeScene}/>
  return <main className="title-screen">
    <div className="grain" /><div className="moon" />
    <div className="title-art" aria-hidden="true"><div className="art-stars" /><div className="horizon horizon-back" /><div className="horizon horizon-front" /><div className="platform" /><div className="wanderer"><i /></div><div className="rail rail-one" /><div className="rail rail-two" /></div>
    <header className="topline"><span>AN INTERACTIVE STORY</span><span>LOCAL TIME · {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></header>
    <section className="title-content"><p className="eyebrow">SOMEWHERE BETWEEN THEN AND NOW</p><h1>LOST</h1><p className="tagline">A story about finding what you never knew you lost.</p><div className="menu-actions"><button className="primary-button" onClick={start}>{hasSave ? 'New Game' : 'Begin'}</button><button className="secondary-button" disabled={!hasSave} onClick={continueGame}>Continue <span>↗</span></button></div><p className="menu-note">A quiet journey. Take your time.</p></section>
    <footer className="title-footer"><span>◌ &nbsp; HEADPHONES RECOMMENDED</span><span className="sound-button">SOUND · COMING SOON</span><span>© LOST</span></footer>
  </main>
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls, Text } from '@react-three/drei'
import * as THREE from 'three'
import { Howl, Howler } from 'howler'
import { Interactable, InteractionRoot, type InteractionInfo } from './interaction'
import { Movement, type MovementBlocker, type MovementGate } from './StationScene'
import { StillnessTrigger } from './StillnessTrigger'
import { SceneTransition } from './SceneTransition'
import { proceduralSound, readAudioPreferences, writeAudioPreferences } from './audio'
import { canCompleteCity, cityRouteAccess, discoverCityClue, readProgress, writeProgress, type GameProgress, type MemoryPath } from './narrativeState'
import './city.css'

type Props={onExit:()=>void;onAdvance:()=>void}
const PATH_ORDER=['city-clock','city-crossing','city-boat'] as const
const CITY_TEXT:Record<string,{title:string;text:string}>={
 'city-clock':{title:'The clock above the crossing',text:'The hands are stopped at 4:15. The traffic signals keep changing beneath it, though the streets are empty.'},
 'city-crossing':{title:'A crossing to nowhere',text:'Three pale stripes are worn away. The remaining marks lead toward the old bus shelter.'},
 'city-boat':{title:'A paper boat in the rain',text:'A small paper boat has lodged against the curb. The ink inside has run into a tiny map.'},
 'city-quiet-sign':{title:'The quiet street sign',text:'The arrow points into a lane with no traffic lights. Beside it someone has written: WAIT UNTIL THE CITY FORGETS YOU.'},
 'city-stillness':{title:'The city holds its breath',text:'For a few seconds, the city moved around you without asking you to follow.'},
}
function readOldClues(key:string){try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.filter((row):row is string=>typeof row==='string'):[]}catch{return[]}}
const OLD_NAMES:Record<string,string>={'unsigned-letter':'The unsigned letter','paper-boat':'The paper boat','wall-message':'Someone is waiting','stopped-clock':'The stopped clock','unfinished-drawing':'The unfinished drawing','personal-letter':'A letter kept in a drawer','bedroom-mirror':'The mirror','photo-timeline':'The photographs, in order','stillness-memory':'A moment of stillness'}
const BOUNDS:readonly[number,number,number,number]=[-9.4,9.4,-39,15]
const BLOCKERS:MovementBlocker[]=[
 {x:-4.5,z:-3,halfX:.7,halfZ:1.15},{x:4.5,z:-3,halfX:.7,halfZ:1.15},
 {x:-3,z:-8,halfX:1.3,halfZ:.55},{x:3,z:-8,halfX:1.3,halfZ:.55},
 {x:-5.7,z:-20,halfX:.55,halfZ:1.5},{x:5.7,z:-23,halfX:.55,halfZ:1.5},
 {x:-3.6,z:-29,halfX:1.1,halfZ:.5},{x:3.8,z:-29,halfX:1.1,halfZ:.5},
]
function Building({x,z,height=13,width=5,tone=0}:{x:number;z:number;height?:number;width?:number;tone?:number}){
 const base=['#343e47','#414950','#555c60','#303a42'][tone%4]
 return <group position={[x,height/2,z]}>
  <mesh castShadow receiveShadow><boxGeometry args={[width,height,12]}/><meshStandardMaterial color={base} roughness={.94}/></mesh>
  <mesh position={[0,height/2+.08,0]}><boxGeometry args={[width+.2,.16,12.2]}/><meshStandardMaterial color="#777b79" roughness={.95}/></mesh>
  {Array.from({length:3},(_,row)=>Array.from({length:2},(_,col)=><mesh key={`${row}-${col}`} position={[x<0?width/2+.012:-width/2-.012,1.9+row*2.4,(col?1:-1)*2.3]} rotation={[0,x<0?Math.PI/2:-Math.PI/2,0]}>
   <planeGeometry args={[1.05,.82]}/><meshStandardMaterial color={(row+col+tone)%3===0?'#ceae74':'#626e73'} emissive={(row+col+tone)%3===0?'#e5a75d':'#384650'} emissiveIntensity={(row+col+tone)%3===0?.78:.08} roughness={.7}/>
  </mesh>))}
 </group>
}
function Streetlamp({x,z,warm=false}:{x:number;z:number;warm?:boolean}){
 return <group position={[x,0,z]}><mesh position={[0,3.3,0]} castShadow><cylinderGeometry args={[.075,.12,6.6,8]}/><meshStandardMaterial color="#343c40" metalness={.62} roughness={.7}/></mesh><mesh position={[0,6.62,0]}><boxGeometry args={[.48,.15,.3]}/><meshStandardMaterial color={warm?'#e2b66e':'#bfccd1'} emissive={warm?'#f1ae5e':'#a7bfce'} emissiveIntensity={warm?2.1:1.05}/></mesh><pointLight position={[0,6.35,0]} color={warm?'#ffc778':'#b8cedc'} intensity={warm?8:3.6} distance={warm?10:8} decay={2}/></group>
}
function CrowdFigure({start,speed}:{start:[number,number,number];speed:number}){
 const group=useRef<THREE.Group>(null)
 useFrame((_,dt)=>{if(group.current){group.current.position.z-=dt*speed;if(group.current.position.z<-33)group.current.position.z=8}})
 return <group ref={group} position={start}>
  <mesh position={[0,.82,0]}><capsuleGeometry args={[.22,.82,4,7]}/><meshBasicMaterial color="#d6dde0" transparent opacity={.13} depthWrite={false}/></mesh>
  <mesh position={[0,1.52,0]}><sphereGeometry args={[.19,8,6]}/><meshBasicMaterial color="#d6dde0" transparent opacity={.12} depthWrite={false}/></mesh>
 </group>
}
function Rain(){
 const points=useRef<THREE.Points>(null)
 const positions=useMemo(()=>{let seed=124;const random=()=>{seed=(seed*48271)%2147483647;return seed/2147483647};const data=new Float32Array(180*3);for(let i=0;i<180;i++){data[i*3]=-10+random()*20;data[i*3+1]=random()*10;data[i*3+2]=-38+random()*55}return data},[])
 useFrame((_,dt)=>{const p=points.current?.geometry.attributes.position;if(!p)return;for(let i=0;i<p.count;i++){p.setY(i,p.getY(i)-dt*3.2);if(p.getY(i)<0)p.setY(i,9)}p.needsUpdate=true})
 return <points ref={points}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry><pointsMaterial color="#cbd5d9" size={.018} transparent opacity={.24} depthWrite={false}/></points>
}
function CitySilenceMixer({enabled,onMix}:{enabled:boolean;onMix:(volume:number)=>void}){
 const {camera}=useThree(),point=useMemo(()=>new THREE.Vector3(6,1.68,-8.3),[]),last=useRef(new THREE.Vector3()),initialized=useRef(false),elapsed=useRef(0)
 useFrame((_,dt)=>{if(!initialized.current){last.current.copy(camera.position);initialized.current=true}const moved=last.current.distanceToSquared(camera.position)>.0007,near=point.distanceTo(camera.position)<1.9;last.current.copy(camera.position);if(enabled&&near&&!moved)elapsed.current=Math.min(5,elapsed.current+dt);else elapsed.current=Math.max(0,elapsed.current-dt*2);onMix(.16-.13*(elapsed.current/5))})
 return null
}
function CityArchitecture({path,completed}:{path:MemoryPath;completed:boolean}){
 const buildings=useMemo(()=>Array.from({length:16},(_,i)=>({side:i%2?1:-1,z:10-Math.floor(i/2)*5.2,height:11+(i*7%12),tone:i%4})),[])
 return <group>
  <mesh position={[0,-.19,-12]} receiveShadow><boxGeometry args={[20,.38,58]}/><meshStandardMaterial color="#384147" roughness={.28} metalness={.19}/></mesh>
  {[-9.55,9.55].map(x=><mesh key={x} position={[x,0,-12]}><boxGeometry args={[.9,.24,58]}/><meshStandardMaterial color="#879093" roughness={.8}/></mesh>)}
  {buildings.map((b,i)=><Building key={i} x={b.side*12.2} z={b.z} height={b.height} width={4.8+(i%3)*.35} tone={b.tone}/>)}
  {Array.from({length:7},(_,i)=><Streetlamp key={i} x={i%2?7.7:-7.7} z={8-i*8.4} warm={i===1||i===5}/>) }
  {/* Worn zebra crossing */}{[-1.25,-.42,.42,1.25].map(x=><mesh key={x} position={[x,.014,-2]}><boxGeometry args={[.48,.025,4.7]}/><meshStandardMaterial color="#b9c2c0" roughness={.88} transparent opacity={.7}/></mesh>)}
  {/* Bus shelter and benches */}
  <group position={[-5.7,0,-18]}>
   <mesh position={[0,1.45,0]}><boxGeometry args={[3.2,.15,.14]}/><meshStandardMaterial color="#576268" metalness={.5}/></mesh>
   {[-1.5,1.5].map(x=><mesh key={x} position={[x,.8,0]}><boxGeometry args={[.12,1.6,.14]}/><meshStandardMaterial color="#657177" metalness={.5}/></mesh>)}
   <mesh position={[0,1.45,-.1]}><boxGeometry args={[3,.1,.07]}/><meshStandardMaterial color="#92a4a9" transparent opacity={.25}/></mesh>
   <mesh position={[0,.48,.8]} castShadow><boxGeometry args={[2.7,.12,.55]}/><meshStandardMaterial color="#786b53"/></mesh>
  </group>
  <mesh position={[4.5,.02,-20]} castShadow><boxGeometry args={[2.6,.15,.6]}/><meshStandardMaterial color="#72664f"/></mesh>{[3.6,5.4].map(x=><mesh key={x} position={[x,.42,-20]}><boxGeometry args={[.12,.8,.48]}/><meshStandardMaterial color="#4d5559" metalness={.55}/></mesh>)}
  {/* Puddle strips catch the lamps without costly planar reflections. */}{[-6,-15,-27].map((z,i)=><mesh key={z} position={[i===1?5:-4,.012,z]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[1.1,24]}/><meshStandardMaterial color="#8b9da3" roughness={.12} metalness={.45} transparent opacity={.28}/></mesh>)}
  <mesh position={[-5.7,1.5,-12.3]}><boxGeometry args={[7.8,3,.22]}/><meshStandardMaterial color="#535b5f" roughness={.9}/></mesh>
  <mesh position={[2.95,1.5,-12.3]}><boxGeometry args={[2.3,3,.22]}/><meshStandardMaterial color="#535b5f" roughness={.9}/></mesh>
  <mesh position={[8.6,1.5,-12.3]}><boxGeometry args={[1.6,3,.22]}/><meshStandardMaterial color="#535b5f" roughness={.9}/></mesh>
  <mesh position={[0,1.5,-12.3]}><boxGeometry args={[3.6,3,.22]}/><meshStandardMaterial color={path==='coherent'&&completed?'#343e40':'#5a5f5f'} roughness={.85} transparent={path==='coherent'&&completed} opacity={path==='coherent'&&completed ? .12 : 1}/></mesh>
  <mesh position={[5.95,1.5,-12.3]}><boxGeometry args={[3.7,3,.22]}/><meshStandardMaterial color={path==='fragmented'&&completed?'#343e40':'#5a5f5f'} roughness={.85} transparent={path==='fragmented'&&completed} opacity={path==='fragmented'&&completed ? .12 : 1}/></mesh>
  <Text position={[0,2,-12.15]} fontSize={.15} color="#cbb986" anchorX="center">FAMILIAR CROSSING</Text><Text position={[5.9,2,-12.15]} fontSize={.15} color="#aebbb9" anchorX="center">QUIET ALLEY</Text>
  {Array.from({length:5},(_,i)=><CrowdFigure key={i} start={[(i%2?1:-1)*(2.8+(i%3)*1.5),0,5-i*7]} speed={.7+(i%3)*.15}/>) }
  <mesh position={[0,0,-34]}><boxGeometry args={[2.6,.02,.02]}/><meshStandardMaterial color={completed?'#efcd87':'#66747a'} emissive={completed?'#edbd6a':'#28343a'} emissiveIntensity={completed?1.3:.1}/></mesh>
  <Rain/>
 </group>
}
function PaperBoat(){return <group position={[0,-.92,0]} rotation={[-Math.PI/2,0,0]}><mesh castShadow><coneGeometry args={[.42,.22,3]}/><meshStandardMaterial color="#d5d0bd" side={THREE.DoubleSide}/></mesh><mesh position={[0,.02,0]} rotation={[0,0,Math.PI]}><shapeGeometry args={[(()=>{const s=new THREE.Shape();s.moveTo(-.4,-.14);s.lineTo(.4,-.14);s.lineTo(0,.16);s.closePath();return s})()]}/><meshStandardMaterial color="#ded5bd" side={THREE.DoubleSide}/></mesh></group>}
function Clock(){return <group position={[0,0,-0.06]}><mesh><circleGeometry args={[.62,24]}/><meshStandardMaterial color="#c9c4b5"/></mesh><mesh><torusGeometry args={[.68,.06,8,24]}/><meshStandardMaterial color="#3f484b" metalness={.6}/></mesh><mesh position={[0,0,.04]} rotation={[0,0,-Math.PI*4/12]}><boxGeometry args={[.04,.34,.025]}/><meshStandardMaterial color="#30383b"/></mesh></group>}
function Graffiti({changed}:{changed:boolean}){return <group><mesh><boxGeometry args={[3.2,1.25,.1]}/><meshStandardMaterial color="#4a5151"/></mesh><Text position={[0,.12,.06]} fontSize={.24} maxWidth={3} textAlign="center" color="#c29e81" anchorX="center" anchorY="middle">{changed?'You were waiting.':'Someone is waiting.'}</Text><Text position={[0,-.32,.06]} fontSize={.09} color="#a7b0ad" anchorX="center">{changed?'THE CITY REMEMBERS':'THE PAINT IS STILL WET'}</Text></group>}

export function EndlessCityExperience({onExit,onAdvance}:Props){
 const [progress,setProgress]=useState<GameProgress>(()=>readProgress())
 const [locked,setLocked]=useState(false),[paused,setPaused]=useState(true),[journal,setJournal]=useState(false)
 const [dialog,setDialog]=useState<{title:string;text:string}|null>(null),[active,setActive]=useState<InteractionInfo|null>(null)
 const [puzzle,setPuzzle]=useState(false),[order,setOrder]=useState<string[]>(['city-boat','city-clock','city-crossing']),[feedback,setFeedback]=useState('')
 const [complete,setComplete]=useState(false),[transitioning,setTransitioning]=useState(false),[muted,setMuted]=useState(()=>readAudioPreferences().muted),[volume,setVolume]=useState(()=>readAudioPreferences().volume)
 const screen=useRef<HTMLDivElement>(null),audio=useRef<{city:Howl;crowd:Howl;step:Howl;memory:Howl}|null>(null)
 const path=progress.memoryPath
 const coherent=path==='coherent'
 const clueIds=progress.cityClues
 const done=canCompleteCity(progress)
 const cameraStart:[number,number,number]=progress.scene==='city'?progress.position:[0,1.68,12]
 useEffect(()=>{writeProgress({scene:'city'});return()=>{audio.current?.city.unload();audio.current?.crowd.unload();audio.current?.step.unload();audio.current?.memory.unload();Howler.mute(false)}},[])
 const startAudio=useCallback(()=>{if(!audio.current){audio.current={city:new Howl({src:[proceduralSound('city')],format:['wav'],loop:true,volume:.35}),crowd:new Howl({src:[proceduralSound('crowd')],format:['wav'],loop:true,volume:.16}),step:new Howl({src:[proceduralSound('step')],format:['wav'],volume:.24}),memory:new Howl({src:[proceduralSound('memory')],format:['wav'],volume:.25})};audio.current.city.play();audio.current.crowd.play()}else if(!audio.current.city.playing()){audio.current.city.play();audio.current.crowd.play()}},[])
 const begin=()=>{startAudio();Howler.volume(volume);Howler.mute(muted);setPaused(false);screen.current?.requestPointerLock()}
 const record=useCallback((id:string)=>{const next=discoverCityClue(id,progress);if(next!==progress)setProgress(writeProgress({cityClues:next.cityClues,scene:'city'}))},[progress])
 const mixCrowd=useCallback((value:number)=>{audio.current?.crowd.volume(value)},[])
 const onInteract=useCallback((id:string)=>{
  if(id==='city-puzzle'){
   if(coherent){if(!PATH_ORDER.every(clueIds.includes.bind(clueIds))){setDialog({title:'Three landmarks',text:'The clock, the crossing, and the paper boat are still out of order. Find each mark before tracing the familiar route.'});return}document.exitPointerLock?.();setFeedback('');setPuzzle(true);return}
   if(!progress.cityStillnessHeard||!clueIds.includes('city-quiet-sign')||!clueIds.includes('city-boat')){setDialog({title:'The alley has not answered',text:'Find the small boat and the quiet street sign. Then stand still where the traffic cannot reach.'});return}
   const saved=writeProgress({cityPuzzleSolved:true,scene:'city'});setProgress(saved);audio.current?.memory.play();setDialog({title:'A route without a name',text:'The alley opens onto the same far light. You remember the way by the silence it left behind.'});return
  }
  if(id==='city-exit'){if(!done){setDialog({title:'The street goes on',text:coherent?'The familiar route still needs its landmarks placed in order.':'The quiet route is close. The sign, the boat, and the stillness belong together.'});return}document.exitPointerLock?.();writeProgress({scene:'garden',room:'exit-doorway'});localStorage.setItem('lost-scene-v1','forgotten-garden');setTransitioning(true);return}
  const clue=CITY_TEXT[id];if(clue){record(id);setDialog(clue)}
 },[coherent,clueIds,done,progress,record])
 const onWhisper=useCallback(()=>{const saved=writeProgress({cityStillnessHeard:true,cityClues:[...new Set([...progress.cityClues,'city-stillness'])],scene:'city'});setProgress(saved);audio.current?.memory.play();setDialog({title:CITY_TEXT['city-stillness'].title,text:'“You can stop now. The street will keep moving without you.”'})},[progress])
 const onLock=()=>{setLocked(true);setPaused(false)},onUnlock=()=>{setLocked(false);setPaused(true)}
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.code==='KeyJ'&&!e.repeat){e.preventDefault();if(!journal)document.exitPointerLock?.();setJournal(v=>!v);setDialog(null)}if(e.code==='KeyM'&&!e.repeat)setMuted(v=>{const next=!v;writeAudioPreferences({muted:next});Howler.mute(next);return next});if(e.code==='KeyE'&&dialog){e.preventDefault();setDialog(null)}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[journal,dialog])
 const move=(i:number,d:number)=>setOrder(old=>{const n=[...old],j=i+d;if(j<0||j>=n.length)return old;[n[i],n[j]]=[n[j],n[i]];return n})
 const solve=()=>{if(order.every((id,i)=>id===PATH_ORDER[i])){setProgress(writeProgress({cityPuzzleSolved:true,cityClues:[...new Set([...clueIds,'city-sequence'])],scene:'city'}));setPuzzle(false);audio.current?.memory.play()}else setFeedback('The route still runs backward. Read the marks from the oldest light to the newest.')}
 const gateZ=-12.2
 const cityRoutes=cityRouteAccess(path,progress.cityPuzzleSolved)
 const gates:MovementGate[]=[{minX:-9.4,maxX:-1.8,z:gateZ,open:false},{minX:-1.8,maxX:1.8,z:gateZ,open:cityRoutes.familiar},{minX:1.8,maxX:4.1,z:gateZ,open:false},{minX:4.1,maxX:7.8,z:gateZ,open:cityRoutes.quietAlley},{minX:7.8,maxX:9.4,z:gateZ,open:false}]
 const onTransition=useCallback(()=>{setTransitioning(false);setComplete(true)},[])
 return <div id="game-screen" className="station-screen city-screen" ref={screen}>
  <Canvas shadows dpr={[1,1.35]} camera={{position:cameraStart,fov:74,near:.1,far:90}} gl={{antialias:true,powerPreference:'high-performance'}}>
   <color attach="background" args={['#303a42']}/><fog attach="fog" args={['#69747a',14,58]}/>
   <ambientLight color="#9aa8b1" intensity={.45}/><hemisphereLight args={['#b9c4ca','#303438',.55]}/>
   <directionalLight position={[-7,14,-12]} color="#d6d5cc" intensity={1.05} castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={25} shadow-camera-bottom={-25}/>
   <CityArchitecture path={path} completed={progress.cityPuzzleSolved}/>
   <CitySilenceMixer enabled={locked&&!journal} onMix={mixCrowd}/>
   <InteractionRoot enabled={locked&&!journal&&!dialog&&!puzzle&&!complete&&!transitioning} onActive={setActive} onInteract={onInteract}>
    <Interactable id="city-graffiti" label="Read the wall message" position={[8.9,1.68,-3]} radius={3}><group position={[-.2,1.1,0]} rotation={[0,-Math.PI/2,0]}><Graffiti changed={progress.cityPuzzleSolved}/></group></Interactable>
    {coherent?<>
     <Interactable id="city-clock" label="Examine the stopped city clock" position={[-5.5,1.68,-1]} radius={3}><group position={[0,2.3,.1]}><Clock/></group></Interactable>
     <Interactable id="city-crossing" label="Follow the crossing marks" position={[0,1.68,-5.5]} radius={3}><group position={[0,.02,0]}><mesh><boxGeometry args={[1.6,.04,1.2]}/><meshStandardMaterial color="#b9c2c0"/></mesh></group></Interactable>
     <Interactable id="city-boat" label="Pick up the paper boat" position={[2.8,1.68,-9]} radius={3}><PaperBoat/></Interactable>
     <Interactable id="city-puzzle" label="Reconstruct the familiar route" position={[0,1.68,-10]} radius={3}/>
    </>:<>
     <Interactable id="city-boat" label="Pick up the paper boat" position={[-3.5,1.68,-5]} radius={3}><PaperBoat/></Interactable>
     <Interactable id="city-quiet-sign" label="Read the quiet street sign" position={[6.1,1.68,-6]} radius={3}><group position={[0,1.2,0]} rotation={[0,-Math.PI/2,0]}><Text position={[0,.35,.1]} fontSize={.13} color="#bbc4c4" anchorX="center">WAIT UNTIL THE CITY FORGETS YOU</Text></group></Interactable>
     <Interactable id="city-puzzle" label="Follow the quiet route" position={[6,1.68,-10]} radius={3}/>
     <StillnessTrigger position={[6,1.68,-8.3]} radius={1.8} enabled={locked&&!journal&&!dialog&&!progress.cityStillnessHeard} onTrigger={onWhisper}/>
    </>}
    <Interactable id="city-exit" label={done?'Enter the garden':'Walk toward the far light'} position={coherent?[0,1.68,-35]:[6,1.68,-35]} radius={3}/>
    <Movement canWalk={locked&&!journal&&!dialog&&!puzzle&&!complete&&!transitioning} exitUnlocked={progress.cityPuzzleSolved} onFootstep={()=>audio.current?.step.play()} bounds={BOUNDS} blockers={BLOCKERS} gates={gates}/>
    <CityPositionSaver enabled={locked}/>
   </InteractionRoot>
   <PointerLockControls selector="#game-screen" onLock={onLock} onUnlock={onUnlock}/>
  </Canvas>
  <div className="city-time">A CITY WITHOUT ARRIVAL<small>THE ENDLESS CITY · {coherent?'FAMILIAR ROUTE':'QUIET ALLEY'}</small></div>
  {locked&&!journal&&!dialog&&!puzzle&&!complete&&<><div className="reticle">·</div><div className="station-bottom"><span>W A S D · WALK</span><span>{active?'E · '+active.label.toUpperCase():coherent?'FOLLOW THE LANDMARKS':'FIND THE QUIET STREET'}</span><span>ESC · PAUSE · J · JOURNAL · M · MUTE</span></div></>}
  {paused&&!journal&&!dialog&&!puzzle&&!complete&&<div className="pause-overlay"><section className="pause-card"><p className="eyebrow">CHAPTER THREE · THE ENDLESS CITY</p><h2>{locked?'The city can wait.':'People pass without looking up.'}</h2><p>{coherent?'A familiar crossing waits beyond the traffic.':'One narrow street is quiet enough to hear.'}</p><button className="primary-button" onClick={begin}>{locked?'Resume':'Enter the city'}</button><button className="secondary-button" onClick={onExit}>Return to title</button><div className="sound-controls"><button onClick={()=>{setMuted(!muted);writeAudioPreferences({muted:!muted});Howler.mute(!muted)}}>{muted?'Unmute':'Mute'}</button><label>VOLUME <input aria-label="Volume" type="range" min="0" max="1" step=".01" value={volume} onChange={e=>{const value=Number(e.target.value);setVolume(value);writeAudioPreferences({volume:value});Howler.volume(value)}}/></label></div><small>WASD walk · Mouse look · E interact · J journal · Esc pause</small></section></div>}
  {dialog&&<div className="story-dialog"><article className="letter-card"><p className="eyebrow">A MEMORY, FOUND</p><h2>{dialog.title}</h2><p>{dialog.text}</p><small>Press E to continue.</small></article></div>}
  {journal&&<div className="journal-overlay"><article className="journal-card"><header><div><p className="eyebrow">LOST · FIELD NOTES</p><h2>Memory journal</h2></div><span>{clueIds.length} city entries</span></header>{readOldClues('lost-journal-v1').length>0&&<section><h3>The Station</h3><p>{readOldClues('lost-journal-v1').map(id=>OLD_NAMES[id]||id.replaceAll('-',' ')).join(' · ')}</p></section>}{progress.houseClues.length>0&&<section><h3>The Abandoned House · {progress.memoryPath==='coherent'?'A coherent memory':'A fragmented memory'}</h3><p>{progress.houseClues.map(id=>OLD_NAMES[id]||id.replaceAll('-',' ')).join(' · ')}</p></section>}{clueIds.length?clueIds.map(id=>{const c=CITY_TEXT[id];return c?<section key={id}><h3>{c.title}</h3><p>{c.text}</p></section>:null}):<p className="journal-empty">The street names have faded.</p>}<small>J · CLOSE JOURNAL</small></article></div>}
  {puzzle&&<div className="city-puzzle-overlay"><article className="timeline-card"><p className="eyebrow">THE FAMILIAR CROSSING</p><h2>Follow the marks through time.</h2><p className="timeline-hint">The crossing points to the clock above it, then onward to the boat at the curb. Arrange the landmarks in that order.</p><ol>{order.map((id,i)=><li key={id}><div className="city-mark"/><div><b>{id==='city-clock'?'The stopped clock':id==='city-crossing'?'The crossing':'The paper boat'}</b><small>{i+1} · LANDMARK</small></div><div className="order-buttons"><button disabled={!i} onClick={()=>move(i,-1)}>↑</button><button disabled={i===order.length-1} onClick={()=>move(i,1)}>↓</button></div></li>)}</ol>{feedback&&<p className="puzzle-feedback">{feedback}</p>}<footer><button className="secondary-button" onClick={()=>{setPuzzle(false);setPaused(true)}}>Close</button><button className="primary-button" onClick={solve}>Trace the route</button></footer></article></div>}
  {complete&&<div className="city-complete"><p className="eyebrow">CHAPTER THREE · COMPLETE</p><h2>{coherent?'A way remembered':'A way found in the quiet'}</h2><p>{coherent?'The route holds its shape as the city falls away behind you.':'You found a passage the noise could not fill.'}</p><small>{coherent?'A coherent memory travels with you.':'A fragment of silence travels with you.'}</small><button className="primary-button" onClick={onAdvance}>Enter the Forgotten Garden</button></div>}
  {locked&&<span className="mute-chip">{muted?'SOUND MUTED':'M · MUTE'}</span>}
  <SceneTransition active={transitioning} destination="The Forgotten Garden" onComplete={onTransition}/>
 </div>
}
function CityPositionSaver({enabled}:{enabled:boolean}){
 const {camera}=useThree(),timer=useRef(0),last=useRef(new THREE.Vector3())
 useFrame((_,dt)=>{if(!enabled)return;timer.current+=dt;if(timer.current>2&&last.current.distanceToSquared(camera.position)>.4){writeProgress({scene:'city',position:[Number(camera.position.x.toFixed(2)),1.68,Number(camera.position.z.toFixed(2))]});last.current.copy(camera.position);timer.current=0}})
 return null
}

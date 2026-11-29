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
import { readProgress, writeProgress, discoverHouseClue, canSolvePhotoTimeline, canCompleteHouse, PHOTO_CHRONOLOGY, triggerMemoryRipple, houseExitAccess, type GameProgress, type HouseRoom, type PhotoId } from './narrativeState'
import { surfaceTexture } from './textures'
import './house.css'

type Props = { onExit: () => void; onAdvance: () => void }
const PHOTO_INFO: Record<PhotoId,{ title:string; date:string; note:string; image:'house'|'cake'|'garden' }> = {
  'summer-1998': { title:'The first summer', date:'10 JUNE 1998', note:'A small family stands in front of the house. The upstairs window has just been painted. On the back: “Before the birthday.”', image:'house' },
  'birthday-2000': { title:'The birthday', date:'04 MAY 2000 · 4:15 PM', note:'A cake sits on the living-room table. The clock behind it reads 4:15. On the back: “After the first summer.”', image:'cake' },
  'summer-2001': { title:'The later summer', date:'14 AUGUST 2001', note:'The garden is overgrown. A paper boat rests on the front step. On the back: “The summer after.”', image:'garden' },
}
const HOUSE_CLUE_TEXT: Record<string,{title:string;text:string}> = {
  'paper-boat': {title:'The paper boat',text:'A little boat sits in the hallway bowl. The folds are soft from being opened and closed. Someone has written “home” beneath one wing.'},
  'unfinished-drawing': {title:'An unfinished drawing',text:'A child has drawn this house from memory: the long hall, the bay window, and a door at the end. One small figure is left uncolored.'},
  'photo-summer-1998': {title:PHOTO_INFO['summer-1998'].title,text:PHOTO_INFO['summer-1998'].date+' — '+PHOTO_INFO['summer-1998'].note},
  'photo-birthday-2000': {title:PHOTO_INFO['birthday-2000'].title,text:PHOTO_INFO['birthday-2000'].date+' — '+PHOTO_INFO['birthday-2000'].note},
  'photo-summer-2001': {title:PHOTO_INFO['summer-2001'].title,text:PHOTO_INFO['summer-2001'].date+' — '+PHOTO_INFO['summer-2001'].note},
  'photo-timeline': {title:'The photographs, in order',text:'The dates fall into place. For one quiet moment the room returns to a summer afternoon: a paper boat on the sill, dust in a square of light, and a clock waiting at 4:15.'},
  'personal-letter': {title:'A letter kept in a drawer',text:'“They folded paper boats whenever the house felt too large. I told them someone would come back before the light left the hall.”'},
  'bedroom-mirror': {title:'The mirror',text:'For a blink, a smaller outline stands where your reflection should be. Its face blurs in the glass. A paper boat is held carefully in both hands.'},
  'stillness-memory': {title:'A moment of stillness',text:'A child’s whisper rises from the quiet room: “I thought if I stayed very quiet, someone would come back.”'},
}
HOUSE_CLUE_TEXT['central-memory']={title:'The small music box',text:'Its little tune cannot find the final note. The house seems to change around what you remember.'}
const HOUSE_BLOCKERS: MovementBlocker[] = [
  {x:-6,z:6,halfX:4.1,halfZ:.22},{x:6,z:6,halfX:4.1,halfZ:.22},
  {x:-6,z:-5,halfX:4.1,halfZ:.22},{x:6,z:-5,halfX:4.1,halfZ:.22},
  {x:-6.5,z:12.4,halfX:1.25,halfZ:.5},{x:6.5,z:12.2,halfX:.9,halfZ:.55},
  {x:-6,z:.4,halfX:2.05,halfZ:.8},{x:-2.5,z:.5,halfX:1.05,halfZ:.6},
  {x:6,z:1.2,halfX:.85,halfZ:.8},{x:8.9,z:2.3,halfX:.48,halfZ:2},
  {x:-8.9,z:-2.5,halfX:.45,halfZ:1.5},
  {x:-5,z:-10.5,halfX:2.2,halfZ:1.2},{x:5.5,z:-12.5,halfX:1.3,halfZ:.55},
  {x:8.9,z:-8.5,halfX:.45,halfZ:1.2},{x:-8,z:-7.5,halfX:.7,halfZ:.6},
  {x:6,z:-8.7,halfX:.55,halfZ:.5},
]
const HOUSE_BOUNDS: readonly [number,number,number,number]=[-9.45,9.45,-14.3,14.3]

function Wall({position,size,brick=false}:{position:[number,number,number];size:[number,number,number];brick?:boolean}) {
  const surface=brick?'brick':'wallpaper'
  return <mesh position={position} receiveShadow castShadow><boxGeometry args={size}/><meshStandardMaterial color={brick?'#978474':'#a79b87'} map={surfaceTexture(surface)} roughness={.96} bumpMap={surfaceTexture(surface)} bumpScale={.045}/></mesh>
}
function Window({position,side='front'}:{position:[number,number,number];side?:'front'|'side'}) {
  const rotation=side==='side'?[0,position[0]>0?-Math.PI/2:Math.PI/2,0] as [number,number,number]:[0,0,0] as [number,number,number]
  return <group position={position} rotation={rotation}>
    <mesh position={[0,2.45,0]}><boxGeometry args={[3.2,2.15,.18]}/><meshStandardMaterial color="#877453" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[0,2.45,.105]}><boxGeometry args={[2.78,1.76,.025]}/><meshStandardMaterial color="#d4bd87" emissive="#d7ad60" emissiveIntensity={.28} transparent opacity={.56} roughness={.25}/></mesh>
    <mesh position={[0,2.45,.14]}><boxGeometry args={[.07,1.8,.06]}/><meshStandardMaterial color="#684f39" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[0,2.45,.14]}><boxGeometry args={[2.8,.07,.06]}/><meshStandardMaterial color="#684f39" map={surfaceTexture('wood')}/></mesh>
    {[-1.9,1.9].map(x=><mesh key={x} position={[x,2.28,0]} castShadow><boxGeometry args={[.45,2.55,.25]}/><meshStandardMaterial color="#79634d" map={surfaceTexture('wood')} roughness={.92}/></mesh>)}
    <mesh position={[0,1.06,.15]} castShadow><boxGeometry args={[3.95,.12,.48]}/><meshStandardMaterial color="#725c44" map={surfaceTexture('wood')}/></mesh>
  </group>
}
function DoorFrame({z,locked=false}:{z:number;locked?:boolean}) {
  return <group position={[0,0,z]}>
    {[-2.05,2.05].map(x=><mesh key={x} position={[x,1.45,0]} castShadow><boxGeometry args={[.22,2.9,.35]}/><meshStandardMaterial color="#70573e" map={surfaceTexture('wood')} roughness={.86}/></mesh>)}
    <mesh position={[0,2.92,0]} castShadow><boxGeometry args={[4.3,.22,.38]}/><meshStandardMaterial color="#70573e" map={surfaceTexture('wood')}/></mesh>
    {locked&&<group>{[-1.75,-1.05,-.35,.35,1.05,1.75].map(x=><mesh key={x} position={[x,1.35,.15]} castShadow><boxGeometry args={[.09,2.65,.1]}/><meshStandardMaterial color="#4a4439" map={surfaceTexture('rust')} metalness={.45}/></mesh>)}</group>}
  </group>
}
function DustMotes() {
  const points=useRef<THREE.Points>(null)
  const positions=useMemo(()=>{let seed=87;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};const a=new Float32Array(150*3);for(let i=0;i<150;i++){a[i*3]=-9+rand()*18;a[i*3+1]=.4+rand()*3.2;a[i*3+2]=-14+rand()*28}return a},[])
  useFrame((_,dt)=>{if(points.current)points.current.rotation.y+=dt*.003})
  return <points ref={points}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry><pointsMaterial color="#f0d49b" size={.035} transparent opacity={.42} depthWrite={false}/></points>
}
function HouseArchitecture({bedroomOpen,memoryPath}:{bedroomOpen:boolean;memoryPath:GameProgress['memoryPath']}) {
  return <group>
    <mesh position={[0,-.16,0]} receiveShadow><boxGeometry args={[20,.32,30]}/><meshStandardMaterial color="#9a7954" map={surfaceTexture('wood')} roughness={.95} bumpMap={surfaceTexture('wood')} bumpScale={.025}/></mesh>
    <mesh position={[0,4.1,0]} receiveShadow><boxGeometry args={[20,.35,30]}/><meshStandardMaterial color="#81796a" map={surfaceTexture('wallpaper')} roughness={.98}/></mesh>
    <Wall position={[-10,2,0]} size={[.4,4,30]}/><Wall position={[10,2,0]} size={[.4,4,30]}/>
    {[-7.4,7.4].map(x=><Wall key={'entry'+x} position={[x,2,15]} size={[5.2,4,.4]}/>)}
    <Wall position={[-7.4,2,-15]} size={[5.2,4,.4]}/><Wall position={[3.8,2,-15]} size={[2,4,.4]}/><Wall position={[9.1,2,-15]} size={[1.8,4,.4]}/>
    <Wall position={[0,3.3,15]} size={[4.8,1.4,.4]}/><Wall position={[0,3.3,-15]} size={[4.8,1.4,.4]}/>
    {[-6,6].map(x=><Wall key={'hall'+x} position={[x,1.5,6]} size={[8,3,.28]} brick/>)}
    {[-6,6].map(x=><Wall key={'bedroom'+x} position={[x,1.5,-5]} size={[8,3,.28]} brick/>)}
    <DoorFrame z={6}/><DoorFrame z={-5} locked={!bedroomOpen}/><DoorFrame z={-14} locked={memoryPath!=='coherent'}/>
    <group position={[6.5,0,-15]}><mesh position={[-.9,1.45,0]} castShadow><boxGeometry args={[.18,2.9,.32]}/><meshStandardMaterial color="#70573e" map={surfaceTexture('wood')}/></mesh><mesh position={[.9,1.45,0]} castShadow><boxGeometry args={[.18,2.9,.32]}/><meshStandardMaterial color="#70573e" map={surfaceTexture('wood')}/></mesh><mesh position={[0,2.92,0]}><boxGeometry args={[2,.2,.35]}/><meshStandardMaterial color="#70573e" map={surfaceTexture('wood')}/></mesh>{memoryPath==='fragmented'&&<Text position={[0,2.45,.05]} fontSize={.17} color="#b7c1be" anchorX="center">THE QUIET WAY</Text>}{memoryPath!=='fragmented'&&Array.from({length:5},(_,i)=><mesh key={i} position={[-.72+i*.36,1.4,.15]}><boxGeometry args={[.06,2.65,.08]}/><meshStandardMaterial color="#4a4439" map={surfaceTexture('rust')} metalness={.5}/></mesh>)}</group>
    {memoryPath==='coherent'&&<Text position={[0,2.4,-13.72]} fontSize={.22} color="#e6cc92" anchorX="center">THE WAY YOU REMEMBER</Text>}
    {memoryPath==='fragmented'&&<group position={[7.6,0,-13.8]}><mesh position={[0,1.1,0]}><boxGeometry args={[1.6,2.2,.12]}/><meshStandardMaterial color="#34393a"/></mesh><Text position={[0,1.1,.08]} fontSize={.14} color="#b7c1be" anchorX="center">SIDE DOOR</Text></group>}
    {[-9.6,9.6].map(x=><mesh key={'base'+x} position={[x,.34,0]}><boxGeometry args={[.16,.28,29]}/><meshStandardMaterial color="#745b42" map={surfaceTexture('wood')}/></mesh>)}
    {[-14,6].map(z=><mesh key={'beam'+z} position={[0,3.72,z]} castShadow><boxGeometry args={[19.5,.19,.22]}/><meshStandardMaterial color="#735c43" map={surfaceTexture('wood')}/></mesh>)}
    <Window position={[9.7,0,-10]} side="side"/><Window position={[-9.7,0,-10]} side="side"/>
    <mesh position={[9.2,2.6,-10]} rotation={[0,0,-.42]}><coneGeometry args={[1.5,8,16,1,true]}/><meshBasicMaterial color="#efd28e" transparent opacity={.065} depthWrite={false} side={THREE.DoubleSide}/></mesh>
    <mesh position={[-9.2,2.4,-10]} rotation={[0,0,.38]}><coneGeometry args={[1.4,7,16,1,true]}/><meshBasicMaterial color="#efd28e" transparent opacity={.05} depthWrite={false} side={THREE.DoubleSide}/></mesh>
    <DustMotes/><HouseFurniture/>
  </group>
}
function HouseFurniture() {
  return <group>
    <mesh position={[-6.5,.84,12.4]} castShadow><boxGeometry args={[2.3,.18,.72]}/><meshStandardMaterial color="#8e704f" map={surfaceTexture('wood')}/></mesh>
    {[-7.35,-5.65].map(x=><mesh key={x} position={[x,.43,12.4]} castShadow><boxGeometry args={[.14,.8,.48]}/><meshStandardMaterial color="#755d43" map={surfaceTexture('wood')}/></mesh>)}
    <mesh position={[-6.5,1.15,12.05]} castShadow><boxGeometry args={[.52,.58,.13]}/><meshStandardMaterial color="#483a30" map={surfaceTexture('rust')}/></mesh>
    <mesh position={[-3.5,.012,.5]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[7,5]}/><meshStandardMaterial color="#8d7356" roughness={1}/></mesh>
    <mesh position={[-6,1,.4]} castShadow><boxGeometry args={[4.2,1.05,1.55]}/><meshStandardMaterial color="#71644f" map={surfaceTexture('wallpaper')} roughness={.98}/></mesh>
    {[-7.4,-5.8,-4.2].map(x=><mesh key={x} position={[x,1.56,-.05]} castShadow><boxGeometry args={[1.35,.16,1.45]}/><meshStandardMaterial color="#8a765b" map={surfaceTexture('wallpaper')}/></mesh>)}
    <mesh position={[-2.2,.58,.3]} castShadow><boxGeometry args={[2.3,.18,1.1]}/><meshStandardMaterial color="#785a3f" map={surfaceTexture('wood')}/></mesh>
    {[-3.05,-1.35].map(x=><mesh key={x} position={[x,.28,.3]} castShadow><boxGeometry args={[.12,.52,.12]}/><meshStandardMaterial color="#705840" map={surfaceTexture('wood')}/></mesh>)}
    <mesh position={[6,.53,1.2]} castShadow><boxGeometry args={[1.8,1,.12]}/><meshStandardMaterial color="#795c42" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[6,.96,1.2]} castShadow><boxGeometry args={[1.8,.12,1.25]}/><meshStandardMaterial color="#8b7151" map={surfaceTexture('wood')}/></mesh>
    <Bookshelf position={[8.9,0,2.3]}/>
    <mesh position={[-8.9,1.3,-2.5]} castShadow><boxGeometry args={[.7,2.55,3.3]}/><meshStandardMaterial color="#725c44" map={surfaceTexture('wood')}/></mesh>
    {[-5,5].map(x=><mesh key={'mantel'+x} position={[x,1.25,-4.7]} castShadow><boxGeometry args={[2.2,.16,.38]}/><meshStandardMaterial color="#8f704d" map={surfaceTexture('wood')}/></mesh>)}
    <mesh position={[-5,.52,-10.5]} castShadow><boxGeometry args={[4.6,.5,2.7]}/><meshStandardMaterial color="#7a6249" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[-5,.91,-10.5]} castShadow><boxGeometry args={[4.35,.28,2.5]}/><meshStandardMaterial color="#bca985" map={surfaceTexture('wallpaper')}/></mesh>
    {[-6.2,-4.1].map(x=><mesh key={x} position={[x,1.14,-11.25]} castShadow><boxGeometry args={[.86,.16,.58]}/><meshStandardMaterial color="#e0d1b1"/></mesh>)}
    <mesh position={[-5,1.38,-11.7]} castShadow><boxGeometry args={[4.7,1.4,.18]}/><meshStandardMaterial color="#71573d" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[5.5,.92,-12.5]} castShadow><boxGeometry args={[2.6,.16,1.1]}/><meshStandardMaterial color="#795d41" map={surfaceTexture('wood')}/></mesh>
    {[-.95,.95].map(x=><mesh key={x} position={[5.5+x,.48,-12.5]} castShadow><boxGeometry args={[.12,.85,.12]}/><meshStandardMaterial color="#785e42" map={surfaceTexture('wood')}/></mesh>)}
    <mesh position={[-8,.45,-7.5]} castShadow><boxGeometry args={[1.4,.85,1.25]}/><meshStandardMaterial color="#855e3d" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[6,0,-8.7]} castShadow><boxGeometry args={[1.05,.9,1]}/><meshStandardMaterial color="#8a765c" map={surfaceTexture('wallpaper')}/></mesh>
    <mesh position={[6,1.04,-8.7]} castShadow><boxGeometry args={[1.18,.12,1.08]}/><meshStandardMaterial color="#755d42" map={surfaceTexture('wood')}/></mesh>
    <Toy position={[-2.3,.32,-7.5]} color="#a85d47"/><Toy position={[-1.3,.25,-8.3]} color="#d0ae72"/><Toy position={[-2.8,.24,-9]} color="#596b70"/>
    <mesh position={[9.8,2.4,-10]}><boxGeometry args={[.3,3.4,2.7]}/><meshStandardMaterial color="#9d714b" transparent opacity={.44} side={THREE.DoubleSide}/></mesh>
    {[-1.5,1.5].map(x=><mesh key={'curtain'+x} position={[9.75,2.3,-10+x]} castShadow><boxGeometry args={[.6,3.5,.25]}/><meshStandardMaterial color="#957553" map={surfaceTexture('wallpaper')}/></mesh>)}
  </group>
}
function Bookshelf({position}:{position:[number,number,number]}) {
  return <group position={position}>
    <mesh position={[0,1.65,0]} castShadow><boxGeometry args={[.9,3.3,.42]}/><meshStandardMaterial color="#6d543c" map={surfaceTexture('wood')}/></mesh>
    {[.6,1.45,2.3].map(y=><mesh key={y} position={[0,y,.25]} castShadow><boxGeometry args={[1.05,.12,.62]}/><meshStandardMaterial color="#94744e" map={surfaceTexture('wood')}/></mesh>)}
    {Array.from({length:18},(_,i)=><mesh key={i} position={[-.34+(i%6)*.13,.95+Math.floor(i/6)*.85,.04]} rotation={[0,0,(i%3-1)*.04]}><boxGeometry args={[.105,.58+(i%3)*.08,.23]}/><meshStandardMaterial color={['#7e4837','#9b8059','#46565b','#98704c'][i%4]} roughness={.92}/></mesh>)}
  </group>
}
function Toy({position,color}:{position:[number,number,number];color:string}) {
  return <group position={position}><mesh castShadow><dodecahedronGeometry args={[.25,0]}/><meshStandardMaterial color={color} roughness={.94}/></mesh><mesh position={[0,.22,0]}><sphereGeometry args={[.13,12,10]}/><meshStandardMaterial color={color} roughness={.9}/></mesh></group>
}

const photoTextureCache=new Map<string,THREE.CanvasTexture>()
function photoTexture(kind:'house'|'cake'|'garden') {
  const old=photoTextureCache.get(kind);if(old)return old
  const c=document.createElement('canvas');c.width=160;c.height=100;const g=c.getContext('2d')!
  const bg=g.createLinearGradient(0,0,0,100);bg.addColorStop(0,kind==='garden'?'#d6bb88':'#c9b18a');bg.addColorStop(1,kind==='house'?'#796d5d':'#8d7958');g.fillStyle=bg;g.fillRect(0,0,160,100)
  g.fillStyle=kind==='garden'?'#52604b':'#73735f';g.fillRect(0,66,160,34)
  if(kind==='house'){g.fillStyle='#9b7a57';g.fillRect(36,28,78,48);g.fillStyle='#4f4840';g.fillRect(67,48,18,28);g.fillStyle='#d9bc87';g.beginPath();g.moveTo(25,30);g.lineTo(75,5);g.lineTo(126,30);g.fill()}
  if(kind==='cake'){g.fillStyle='#d9c8a7';g.fillRect(48,56,64,20);g.fillStyle='#eee0bb';g.fillRect(53,48,54,10);g.fillStyle='#c38b56';g.fillRect(77,39,5,10);g.fillStyle='#f3d089';g.beginPath();g.arc(79,37,3,0,Math.PI*2);g.fill()}
  if(kind==='garden'){g.fillStyle='#69604b';g.fillRect(65,27,30,47);g.fillStyle='#ddc58c';g.fillRect(72,36,8,13);g.fillStyle='#4f6147';for(let i=0;i<8;i++){g.beginPath();g.arc(20+i*18,57-(i%3)*9,11,0,Math.PI*2);g.fill()}}
  g.globalAlpha=.14;g.fillStyle='#f2e5c7';for(let i=0;i<260;i++)g.fillRect((i*37)%160,(i*61)%100,1,1)
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;photoTextureCache.set(kind,t);return t
}
function PhotoFrame({kind}:{kind:'house'|'cake'|'garden'}) {
  return <group position={[0,-.18,0]}>
    <mesh position={[0,0,-.045]} castShadow><boxGeometry args={[1.02,.79,.13]}/><meshStandardMaterial color="#715a40" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[0,.02,.03]}><planeGeometry args={[.82,.52]}/><meshBasicMaterial map={photoTexture(kind)}/></mesh>
    <mesh position={[0,-.33,.04]}><boxGeometry args={[.82,.08,.02]}/><meshStandardMaterial color="#c5b38f"/></mesh>
  </group>
}
function TimelineBoard() {
  return <group position={[0,.65,0]}>
    {[-1.45,1.45].map(x=><mesh key={x} position={[x,-.83,-.12]} rotation={[0,0,x>0?-.12:.12]} castShadow><boxGeometry args={[.12,1.15,.13]}/><meshStandardMaterial color="#735b40" map={surfaceTexture('wood')}/></mesh>)}
    <mesh position={[0,-1.31,-.12]}><boxGeometry args={[3,.12,.13]}/><meshStandardMaterial color="#735b40" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[0,0,-.12]} castShadow><boxGeometry args={[3.5,1.65,.2]}/><meshStandardMaterial color="#92734f" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[0,0,.005]}><boxGeometry args={[3.26,1.42,.05]}/><meshStandardMaterial color="#8a7254" roughness={.97}/></mesh>
    {[-1,0,1].map(x=><group key={x} position={[x,.18,.05]}><mesh><boxGeometry args={[.76,.5,.035]}/><meshStandardMaterial color="#dfd0ad"/></mesh><mesh position={[0,.25,.04]}><sphereGeometry args={[.06,8,8]}/><meshStandardMaterial color="#943e37"/></mesh></group>)}
    <Text position={[0,-.53,.06]} fontSize={.13} color="#eee0c4" anchorX="center" textAlign="center">FIRST SUMMER → BIRTHDAY → LATER SUMMER</Text>
  </group>
}
function PaperBoatModel() {
  const shape=useMemo(()=>{const s=new THREE.Shape();s.moveTo(-.4,-.15);s.lineTo(.4,-.15);s.lineTo(0,.16);s.closePath();return s},[])
  return <group position={[0,-.75,0]} rotation={[-Math.PI/2,0,0]}>
    <mesh rotation={[0,0,Math.PI]} castShadow><shapeGeometry args={[shape]}/><meshStandardMaterial color="#e6d8bb" side={THREE.DoubleSide} roughness={.94}/></mesh>
    <mesh position={[0,.02,0]}><coneGeometry args={[.2,.18,3]}/><meshStandardMaterial color="#d8c9a9" side={THREE.DoubleSide}/></mesh>
  </group>
}
function DrawingModel() {
  return <group position={[0,-.68,0]}>
    <mesh rotation={[0,0,-.04]} castShadow><boxGeometry args={[.82,.04,.58]}/><meshStandardMaterial color="#e8ddc5" roughness={.94}/></mesh>
    <group position={[0,.035,0]} rotation={[-Math.PI/2,0,0]}>
      <mesh><planeGeometry args={[.63,.42]}/><meshBasicMaterial color="#dfd3b7"/></mesh>
      <mesh position={[0,0,.01]}><planeGeometry args={[.25,.16]}/><meshBasicMaterial color="#9b8467"/></mesh>
      <mesh position={[0,.12,.02]}><planeGeometry args={[.34,.14]}/><meshBasicMaterial color="#9e8060"/></mesh>
    </group>
    <Text position={[0,.13,0]} fontSize={.085} color="#665543" anchorX="center">MY HOUSE</Text>
  </group>
}
function LetterModel() {
  return <group position={[0,-.72,0]}><mesh castShadow rotation={[0,0,.08]}><boxGeometry args={[.52,.06,.38]}/><meshStandardMaterial color="#e0d3b7" roughness={.94}/></mesh><mesh position={[0,.035,0]}><boxGeometry args={[.13,.008,.12]}/><meshStandardMaterial color="#a5644c"/></mesh></group>
}
function MirrorModel() {
  return <group>
    <mesh position={[0,0,-.05]} castShadow><boxGeometry args={[1.35,2.25,.16]}/><meshStandardMaterial color="#75583d" map={surfaceTexture('wood')}/></mesh>
    <mesh position={[0,0,.05]}><planeGeometry args={[1.05,1.94]}/><meshStandardMaterial color="#657078" metalness={.78} roughness={.23} emissive="#243039" emissiveIntensity={.3}/></mesh>
    <mesh position={[.16,.28,.075]}><sphereGeometry args={[.16,12,12]}/><meshBasicMaterial color="#d9c99e" transparent opacity={.3}/></mesh>
    <mesh position={[.16,-.16,.075]}><capsuleGeometry args={[.12,.62,4,8]}/><meshBasicMaterial color="#d9c99e" transparent opacity={.22}/></mesh>
    <Text position={[0,-1.05,.09]} fontSize={.09} color="#b9ac94" anchorX="center">DON'T LOOK TOO LONG</Text>
  </group>
}
function HouseObjects({progress,exitUnlocked}:{progress:GameProgress;exitUnlocked:boolean}) {
  return <>
    <Interactable id="photo-summer-1998" label="Examine the first-summer photograph" position={[-9.6,1.68,11.3]} radius={2.8}><group rotation={[0,Math.PI/2,0]}><PhotoFrame kind="house"/></group></Interactable>
    <Interactable id="photo-birthday-2000" label="Examine the birthday photograph" position={[6,1.68,1.2]} radius={2.8}><PhotoFrame kind="cake"/></Interactable>
    <Interactable id="photo-summer-2001" label="Examine the later-summer photograph" position={[-5,1.9,-4.5]} radius={2.8}><PhotoFrame kind="garden"/></Interactable>
    <Interactable id="timeline-board" label={progress.photosSolved?'Review the photograph timeline':'Arrange the three photographs'} position={[0,1.68,-1.45]} radius={3}><TimelineBoard/></Interactable>
    <Interactable id="house-clock" label="Examine the stopped clock" position={[7.1,1.68,-1.9]} radius={2.7}>
      <group position={[1.8,1.35,0]} rotation={[0,-Math.PI/2,0]}>
        <mesh><circleGeometry args={[.62,32]}/><meshStandardMaterial color="#d8c9aa"/></mesh><mesh><torusGeometry args={[.67,.06,8,32]}/><meshStandardMaterial color="#70583d" map={surfaceTexture('wood')}/></mesh>
        <mesh position={[0,0,.03]} rotation={[0,0,-4.25*Math.PI/6]}><boxGeometry args={[.04,.31,.03]}/><meshStandardMaterial color="#43382d"/></mesh>
        <mesh position={[0,0,.05]} rotation={[0,0,-Math.PI/2]}><boxGeometry args={[.025,.43,.025]}/><meshStandardMaterial color="#43382d"/></mesh>
        <Text position={[0,-.86,.05]} fontSize={.12} color="#6b5942" anchorX="center">4:15 · STOPPED</Text>
      </group>
    </Interactable>
    <Interactable id="paper-boat" label="Examine the paper boat" position={[-6.5,1.68,12.1]} radius={2.7}><PaperBoatModel/></Interactable>
    <Interactable id="unfinished-drawing" label="Look at the unfinished house drawing" position={[5.45,1.68,-12.4]} radius={2.6}><DrawingModel/></Interactable>
    <Interactable id="personal-letter" label="Read the letter in the drawer" position={[-7.5,1.68,-7.5]} radius={2.8}><LetterModel/></Interactable>
    <Interactable id="bedroom-mirror" label="Look into the bedroom mirror" position={[9.6,1.68,-9.4]} radius={3}><group rotation={[0,-Math.PI/2,0]}><MirrorModel/></group></Interactable>
    <Interactable id="central-memory" label={progress.memoryPath==='unresolved'?'Listen to the small music box':'Listen to the music box again'} position={[3.8,1.68,-12.2]} radius={2.5}>
      <group position={[0,-.65,0]}><mesh castShadow><boxGeometry args={[.42,.28,.34]}/><meshStandardMaterial color="#967044" map={surfaceTexture('wood')} metalness={.14} roughness={.65}/></mesh><mesh position={[0,.17,0]}><torusGeometry args={[.14,.035,8,24]}/><meshStandardMaterial color="#d9b56f" emissive="#c18d41" emissiveIntensity={.7}/></mesh></group>
    </Interactable>
    <Interactable id="city-exit" label={exitUnlocked?'Step through the exit':'Try the exit doorway'} position={progress.memoryPath==='fragmented'?[7.4,1.68,-12.9]:[0,1.68,-12.9]} radius={3}/>
  </>
}
function RoomAndPositionSaver({enabled}:{enabled:boolean}) {
  const {camera}=useThree()
  const time=useRef(0),lastPosition=useRef(new THREE.Vector3()),lastRoom=useRef<HouseRoom|null>(null)
  useFrame((_,delta)=>{
    if(!enabled)return
    const p=camera.position,room:HouseRoom=p.z>6?'entrance-hall':p.z>-5?'living-room':p.z>-13.5?'childhood-bedroom':'exit-doorway'
    time.current+=delta
    if(room!==lastRoom.current||time.current>2&&lastPosition.current.distanceToSquared(p)>.35){
      writeProgress({scene:'house',room,position:[Number(p.x.toFixed(2)),1.68,Number(p.z.toFixed(2))]})
      lastRoom.current=room;lastPosition.current.copy(p);time.current=0
    }
  })
  return null
}
function safeStationClues() {
  try{const v=JSON.parse(localStorage.getItem('lost-journal-v1')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch{return[]}
}

export function AbandonedHouseExperience({onExit,onAdvance}:Props) {
  const [progress,setProgress]=useState<GameProgress>(()=>readProgress())
  const [locked,setLocked]=useState(false),[paused,setPaused]=useState(true)
  const [journalOpen,setJournalOpen]=useState(false),[dialog,setDialog]=useState<{title:string;text:string}|null>(null)
  const [puzzleOpen,setPuzzleOpen]=useState(false),[puzzleOrder,setPuzzleOrder]=useState<PhotoId[]>(['summer-2001','summer-1998','birthday-2000']),[puzzleFeedback,setPuzzleFeedback]=useState('')
  const [memorySequence,setMemorySequence]=useState(false),[whisper,setWhisper]=useState(false),[active,setActive]=useState<InteractionInfo|null>(null)
  const [transitioning,setTransitioning]=useState(false),[cityReady,setCityReady]=useState(false),[muted,setMuted]=useState(()=>readAudioPreferences().muted),[volume,setVolume]=useState(()=>readAudioPreferences().volume)
  const screen=useRef<HTMLDivElement>(null),audio=useRef<{wind:Howl;rail:Howl;step:Howl;whisper:Howl;memory:Howl}|null>(null)
  const clueIds=progress.houseClues
  const photos=PHOTO_CHRONOLOGY.map(id=>'photo-'+id)
  const photoCount=photos.filter(id=>clueIds.includes(id)).length
  const bedroomOpen=photoCount===3||progress.photosSolved
  const exitUnlocked=canCompleteHouse(progress)
  const cameraStart:[number,number,number]=progress.scene==='house'?progress.position:[0,1.68,13]
  useEffect(()=>{writeProgress({scene:'house'});return()=>{audio.current?.wind.unload();audio.current?.rail.unload();audio.current?.step.unload();audio.current?.whisper.unload();audio.current?.memory.unload();Howler.mute(false)}},[])
  const startAudio=useCallback(()=>{
    if(!audio.current){
      audio.current={wind:new Howl({src:[proceduralSound('house')],format:['wav'],loop:true,volume:.28}),rail:new Howl({src:[proceduralSound('rail')],format:['wav'],loop:true,volume:.06}),step:new Howl({src:[proceduralSound('wood-step')],format:['wav'],volume:.28}),whisper:new Howl({src:[proceduralSound('whisper')],format:['wav'],volume:.24}),memory:new Howl({src:[proceduralSound('memory')],format:['wav'],volume:.3})}
      audio.current.wind.play();audio.current.rail.play()
    }else if(!audio.current.wind.playing()){audio.current.wind.play();audio.current.rail.play()}
  },[])
  const begin=()=>{startAudio();Howler.volume(volume);Howler.mute(muted);setPaused(false);screen.current?.requestPointerLock()}
  const onUnlock=useCallback(()=>{setLocked(false);setPaused(true)},[])
  const onLock=useCallback(()=>{setLocked(true);setPaused(false)},[])
  const recordClue=useCallback((id:string)=>{
    const next=discoverHouseClue(id,progress)
    if(next!==progress){const saved=writeProgress({houseClues:next.houseClues,scene:'house'});setProgress(saved)}
  },[progress])
  const onInteract=useCallback((id:string)=>{
    if(id==='central-memory'){
      if(progress.memoryPath!=='unresolved'){setDialog({title:'A tune, held in the wood',text:progress.memoryPath==='coherent'?'The melody settles. You know which note comes next.':'The melody slips away again. The narrow passage waits beside the room.'});return}
      const ripple=triggerMemoryRipple(progress)
      const saved=writeProgress({...ripple.progress,houseClues:[...new Set([...progress.houseClues,'central-memory'])],scene:'house'})
      setProgress(saved)
      setDialog({title:ripple.path==='coherent'?'A familiar tune':'A tune in pieces',text:ripple.path==='coherent'?'The melody settles into place. A familiar route opens, and the photographs seem to hold their dates more clearly.':'The melody breaks before it can resolve. A narrow side passage opens; the missing note is somewhere in the quiet.'})
      audio.current?.memory.play();return
    }
    if(id==='timeline-board'){
      if(!photos.every(photo=>clueIds.includes(photo))){setDialog({title:'Three empty spaces',text:'The board asks for three moments: the first summer, a birthday, and the summer after. Find all three photographs before arranging them.'});return}
      document.exitPointerLock?.();setPuzzleFeedback('');setPuzzleOpen(true);return
    }
    if(id==='city-exit'){
      if(!exitUnlocked){setDialog({title:'The doorway remains shut',text:'The room is holding onto something. Find the photographs, drawing, letter, mirror, and music box. Sit quietly long enough to hear what the house remembers. If the tune settles, the photographs may fall into order.'});return}
      document.exitPointerLock?.();writeProgress({scene:'city',room:'exit-doorway'});localStorage.setItem('lost-scene-v1','endless-city');audio.current?.wind.fade(0,.02,700);setTransitioning(true);return
    }
    if(id.startsWith('photo-')){const photoId=id.slice(6) as PhotoId;recordClue(id);const item=PHOTO_INFO[photoId];setDialog({title:item.title,text:item.date+' — '+item.note});return}
    if(id==='personal-letter'){recordClue(id);setDialog({title:HOUSE_CLUE_TEXT[id].title,text:progress.photosSolved?'“You folded paper boats whenever the house felt too large. I told you someone would come back before the light left the hall.”':HOUSE_CLUE_TEXT[id].text});return}
    const clue=HOUSE_CLUE_TEXT[id]
    if(clue){recordClue(id);setDialog(clue)}
  },[clueIds,exitUnlocked,photos,progress,recordClue])
  const handleWhisper=useCallback(()=>{
    const saved=writeProgress({stillnessHeard:true,houseClues:[...new Set([...progress.houseClues,'stillness-memory'])]})
    setProgress(saved);audio.current?.whisper.play();setWhisper(true);window.setTimeout(()=>setWhisper(false),4600)
  },[progress])
  const onCompleteTransition=useCallback(()=>{setTransitioning(false);setCityReady(true)},[])
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      if(event.code==='KeyJ'&&!event.repeat){event.preventDefault();setDialog(null);if(!journalOpen)document.exitPointerLock?.();setJournalOpen(open=>!open)}
      if(event.code==='KeyM'&&!event.repeat)setMuted(value=>{const next=!value;writeAudioPreferences({muted:next});Howler.mute(next);return next})
      if(event.code==='KeyE'&&dialog){event.preventDefault();setDialog(null)}
    }
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[dialog,journalOpen])
  const movePhoto=(index:number,direction:number)=>setPuzzleOrder(old=>{const next=[...old],target=index+direction;if(target<0||target>=next.length)return old;[next[index],next[target]]=[next[target],next[index]];return next})
  const solvePuzzle=()=>{
    if(canSolvePhotoTimeline(clueIds,puzzleOrder)){
      const saved=writeProgress({photosSolved:true,houseClues:[...new Set([...clueIds,'photo-timeline'])],scene:'house'})
      setProgress(saved);setPuzzleOpen(false);setMemorySequence(true);audio.current?.memory.play();setPuzzleFeedback('')
    }else setPuzzleFeedback('The moments still feel out of order. Look again at the dates and the note on the board.')
  }
  const setVolumeValue=(value:number)=>{setVolume(value);writeAudioPreferences({volume:value});Howler.volume(value)}
  const setMuteValue=(value:boolean)=>{setMuted(value);writeAudioPreferences({muted:value});Howler.mute(value)}
  const houseRoutes=houseExitAccess(progress.memoryPath,progress.memoryPath!=='unresolved')
  const gates:MovementGate[]=[{minX:-1.9,maxX:1.9,z:-5,open:bedroomOpen},{minX:-4.8,maxX:2.8,z:-13.9,open:houseRoutes.familiar},{minX:4.8,maxX:8.2,z:-13.9,open:houseRoutes.side}]
  return <div id="game-screen" className="station-screen house-screen" ref={screen}>
    <Canvas shadows dpr={[1,1.5]} camera={{position:cameraStart,fov:73,near:.1,far:70}} gl={{antialias:true,powerPreference:'high-performance'}}>
      <color attach="background" args={['#b6a17c']}/><fog attach="fog" args={['#b5a078',15,43]}/>
      <ambientLight color="#f1d49a" intensity={.56}/><hemisphereLight args={['#f2d39a','#514337',.62]}/>
      <directionalLight position={[7,9,-9]} color="#ffdb98" intensity={2.1} castShadow shadow-mapSize={[1536,1536]} shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={20} shadow-camera-bottom={-20}/>
      <pointLight position={[7,3,-9]} color="#ffc86e" intensity={17} distance={12} decay={2}/>
      <InteractionRoot enabled={locked&&!journalOpen&&!dialog&&!puzzleOpen&&!memorySequence&&!transitioning} onActive={setActive} onInteract={onInteract}>
        <HouseArchitecture bedroomOpen={bedroomOpen} memoryPath={progress.memoryPath}/><HouseObjects progress={progress} exitUnlocked={exitUnlocked}/>
        <StillnessTrigger position={[4.15,1.68,-8.75]} radius={1.65} enabled={locked&&!journalOpen&&!dialog&&!puzzleOpen&&!memorySequence&&!progress.stillnessHeard} onTrigger={handleWhisper}/>
        <Movement canWalk={locked&&!journalOpen&&!dialog&&!puzzleOpen&&!memorySequence&&!transitioning} exitUnlocked={exitUnlocked} onFootstep={()=>audio.current?.step.play()} bounds={HOUSE_BOUNDS} blockers={HOUSE_BLOCKERS} gates={gates}/>
        <RoomAndPositionSaver enabled={locked}/>
      </InteractionRoot>
      <PointerLockControls selector="#game-screen" onLock={onLock} onUnlock={onUnlock}/>
    </Canvas>
    <div className="house-time">AFTERNOON, HELD IN DUST<small>THE ABANDONED HOUSE</small></div>
    {locked&&!journalOpen&&!dialog&&!puzzleOpen&&!memorySequence&&<><div className="reticle">·</div><div className="station-bottom"><span>W A S D · WALK</span><span>{active?'E · '+active.label.toUpperCase():progress.photosSolved?'J · MEMORY JOURNAL':'FOLLOW THE SUNLIGHT'}</span><span>ESC · PAUSE · M · MUTE</span></div></>}
    {!locked&&!paused&&!journalOpen&&!puzzleOpen&&!memorySequence&&!cityReady&&<section className="pause-card house-entry"><p className="eyebrow">THE ABANDONED HOUSE</p><h2>Dust moves in the afternoon light.</h2><p>The rooms feel smaller than the memories they hold.</p><button className="primary-button" onClick={begin}>Step inside</button><button className="secondary-button" onClick={onExit}>Return to title</button><small>WASD walk · Mouse look · E examine · J journal · Esc pause</small></section>}
    {paused&&!journalOpen&&!dialog&&!puzzleOpen&&!memorySequence&&!cityReady&&<div className="pause-overlay"><section className="pause-card"><p className="eyebrow">{locked?'PAUSED':'THE ABANDONED HOUSE'}</p><h2>{locked?'Let the dust settle.':'Dust moves in the afternoon light.'}</h2><p>{locked?'The house keeps its quiet.':'The rooms feel smaller than the memories they hold.'}</p><button className="primary-button" onClick={begin}>{locked?'Resume':'Step inside'}</button><button className="secondary-button" onClick={onExit}>Return to title</button><div className="sound-controls"><button onClick={()=>setMuteValue(!muted)}>{muted?'Unmute':'Mute'}</button><label>VOLUME <input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={volume} onChange={e=>setVolumeValue(Number(e.target.value))}/></label></div><small>WASD walk · Mouse look · E examine · J journal · Esc pause · M mute</small></section></div>}
    {dialog&&<div className="story-dialog house-story-dialog"><article className="letter-card"><p className="eyebrow">THE HOUSE REMEMBERS</p><h2>{dialog.title}</h2><p>{dialog.text}</p><small>Press E to close.</small></article></div>}
    {journalOpen&&<div className="journal-overlay house-journal"><article className="journal-card"><header><div><p className="eyebrow">LOST · FIELD NOTES</p><h2>Memory journal</h2></div><span>{safeStationClues().length+clueIds.length} entries</span></header>
      {safeStationClues().length>0&&<section><h3>The Station</h3><p>Earlier notes are still here: {safeStationClues().map(id=>id.replaceAll('-',' ')).join(' · ')}.</p></section>}
      {clueIds.length===0?<p className="journal-empty">The pages are blank. Let the house take shape around you.</p>:clueIds.map(id=>{const clue=HOUSE_CLUE_TEXT[id];if(!clue)return null;const text=id==='personal-letter'&&progress.photosSolved?'“You folded paper boats whenever the house felt too large. I told you someone would come back before the light left the hall.”':clue.text;return <section key={id}><h3>{clue.title}</h3><p>{text}</p></section>})}
      {progress.photosSolved&&<section><h3>The photographs, in order</h3><p>{HOUSE_CLUE_TEXT['photo-timeline'].text}</p></section>}
      <small>J · CLOSE JOURNAL</small></article></div>}
    {puzzleOpen&&<div className="timeline-overlay"><article className="timeline-card"><p className="eyebrow">THE LIVING ROOM · PHOTO TIMELINE</p><h2>Put the summers back in order.</h2><p className="timeline-hint">A note on the board says the birthday falls between the first summer and the one after. Read each date, then arrange earliest to latest.</p>
      <ol>{puzzleOrder.map((id,index)=>{const info=PHOTO_INFO[id];return <li key={id}><div className="photo-thumb" data-kind={info.image}></div><div><b>{info.title}</b><small>{info.date}</small><p>{info.note.split('.')[0]}.</p></div><div className="order-buttons"><button aria-label={'Move '+info.title+' earlier'} disabled={index===0} onClick={()=>movePhoto(index,-1)}>↑</button><button aria-label={'Move '+info.title+' later'} disabled={index===puzzleOrder.length-1} onClick={()=>movePhoto(index,1)}>↓</button></div></li>})}</ol>
      {puzzleFeedback&&<p className="puzzle-feedback">{puzzleFeedback}</p>}<footer><button className="secondary-button" onClick={()=>{setPuzzleOpen(false);setPaused(true)}}>Close</button><button className="primary-button" onClick={solvePuzzle}>Check the sequence</button></footer><small>All three photographs found: {photoCount}/3</small></article></div>}
    {memorySequence&&<div className="memory-sequence"><p className="eyebrow">A MEMORY RETURNS</p><h2>Late summer. The house is full of light.</h2><p>A boat rests on the sill. Someone laughs in the garden, just beyond the open window. The clock reads 4:15.</p><small>The bedroom door has opened.</small><button className="primary-button" onClick={()=>{setMemorySequence(false);setPaused(true)}}>Return to the room</button></div>}
    {whisper&&<div className="whisper-subtitle"><span>“I thought if I stayed very quiet, someone would come back.”</span></div>}
    {cityReady&&<div className="next-chapter house-next"><p className="eyebrow">THE HOUSE · CHAPTER COMPLETE</p><h2>The Endless City</h2><p>The door opens to cold white light and footsteps moving in every direction.</p><small>The city chapter is prepared as a transition point.</small><button className="primary-button" onClick={onAdvance}>Enter the Endless City</button></div>}
    {locked&&<span className="mute-chip">{muted?'SOUND MUTED':'M · MUTE'}</span>}
    <SceneTransition active={transitioning} destination="The Endless City" onComplete={onCompleteTransition}/>
  </div>
}

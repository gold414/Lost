import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls, Text } from '@react-three/drei'
import * as THREE from 'three'
import { Howl, Howler } from 'howler'
import { Interactable, InteractionRoot, type InteractionInfo } from './interaction'
import { proceduralSound, readAudioPreferences, writeAudioPreferences } from './audio'
import { SceneTransition } from './SceneTransition'
import { surfaceTexture } from './textures'
import './station.css'

type Props = { onExit: () => void; onAdvance?: () => void; fresh?: boolean }
const stationTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const JOURNAL_KEY = 'lost-journal-v1'
const CLUES = ['unsigned-letter', 'paper-boat', 'wall-message', 'stopped-clock'] as const
type ClueId = typeof CLUES[number]
const clueCopy: Record<ClueId, { title: string; text: string }> = {
  'unsigned-letter': { title: 'The unsigned letter', text: '“Find the Little Wanderer. I saw them board the last train from the station. Follow the paper boats.” There is no name. The ink has run where the rain touched it.' },
  'paper-boat': { title: 'A paper boat', text: 'Its folds are uneven, but made with care. A small name is written inside: Little Wanderer. The paper smells faintly of a room you almost remember.' },
  'wall-message': { title: 'Someone is waiting', text: 'The words are scratched into the old brick: “Someone is waiting.” Beneath them, a smaller line is nearly lost to damp: “Don’t keep them here much longer.”' },
  'stopped-clock': { title: 'The stopped clock', text: 'The station clock has stopped at the hour on your own clock. Its minute hand rests at twelve. It has been waiting for you to notice.' },
}

function readClues(): ClueId[] {
  try { const value = JSON.parse(localStorage.getItem(JOURNAL_KEY) || '[]'); return Array.isArray(value) ? value.filter((id): id is ClueId => CLUES.includes(id)) : [] } catch { return [] }
}

function Lantern({ position }: { position: [number, number, number] }) {
  return <group position={position}>
    <mesh castShadow><cylinderGeometry args={[0.1, 0.14, 0.34, 8]} /><meshStandardMaterial color="#a1a3a0" map={surfaceTexture('rust')} metalness={0.62} roughness={0.52} /></mesh>
    <mesh position={[0, -0.03, 0]}><sphereGeometry args={[0.08, 12, 12]} /><meshStandardMaterial color="#ffc975" emissive="#ff9c3b" emissiveIntensity={4} /></mesh>
    <pointLight position={[0, -0.05, 0]} color="#ffb75e" intensity={14} distance={8} decay={2} />
    <mesh position={[0,0.2,0]}><torusGeometry args={[0.14,0.018,5,12]} /><meshStandardMaterial color="#665944" metalness={0.8} /></mesh>
  </group>
}

function Bench({ position, rotation = 0 }: { position: [number, number, number], rotation?: number }) {
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, 0.52, 0]} castShadow receiveShadow><boxGeometry args={[2.3, 0.12, 0.52]} /><meshStandardMaterial color="#9d805e" map={surfaceTexture('wood')} roughness={0.88} bumpMap={surfaceTexture('wood')} bumpScale={0.025} /></mesh>
    {[-0.85, 0.85].map(x => <group key={x} position={[x, 0, 0]}>
      <mesh position={[0, 0.25, 0]} castShadow><boxGeometry args={[0.12, 0.5, 0.42]} /><meshStandardMaterial color="#73716c" map={surfaceTexture('rust')} metalness={0.58} roughness={0.5} /></mesh>
      <mesh position={[0, 0.48, 0]} castShadow><boxGeometry args={[0.2, 0.08, 0.62]} /><meshStandardMaterial color="#907653" map={surfaceTexture('wood')} roughness={0.88} /></mesh>
    </group>)}
  </group>
}

function StationArchitecture() {
  const sleepers = useMemo(() => Array.from({ length: 43 }, (_, i) => -29 + i * 1.38), [])
  const pillars = useMemo(() => Array.from({ length: 7 }, (_, i) => -25 + i * 8), [])
  const rafters = useMemo(() => Array.from({ length: 16 }, (_, i) => -31 + i * 4.1), [])
  return <group>
    {/* Swap these procedural set pieces for GLTFs later without changing movement or interactions. */}
    <mesh position={[0, -0.16, 0]} receiveShadow><boxGeometry args={[25, 0.32, 68]} /><meshStandardMaterial color="#8c918e" map={surfaceTexture('concrete')} roughness={0.96} bumpMap={surfaceTexture('concrete')} bumpScale={0.065} /></mesh>
    <mesh position={[0, 8.5, 0]} receiveShadow><boxGeometry args={[25, 0.5, 68]} /><meshStandardMaterial color="#777d80" map={surfaceTexture('concrete')} roughness={0.95} /></mesh>
    {[-12, 12].map(x => <group key={x}>
      <mesh position={[x, 4.1, 0]} receiveShadow><boxGeometry args={[0.5, 8.5, 68]} /><meshStandardMaterial color="#92928a" map={surfaceTexture('concrete')} roughness={0.95} bumpMap={surfaceTexture('concrete')} bumpScale={0.04} /></mesh>
      <mesh position={[x > 0 ? x-0.27 : x+0.27, 1.4, 0]} receiveShadow><boxGeometry args={[0.06, 2.8, 67]} /><meshStandardMaterial color="#a28d7c" map={surfaceTexture('brick')} roughness={0.96} /></mesh>
      {[-25,-9,7,23].map(z => <mesh key={z} position={[x > 0 ? x-0.24 : x+0.24, 6.4, z]}><boxGeometry args={[0.04, 2.4, 1.5]} /><meshStandardMaterial color="#4c4541" transparent opacity={0.48} /></mesh>)}
    </group>)}
    {[-34,34].map(z => <mesh key={z} position={[0,4.2,z]} receiveShadow><boxGeometry args={[25,8.4,0.5]} /><meshStandardMaterial color="#777d80" map={surfaceTexture('concrete')} roughness={0.96} /></mesh>)}
    {pillars.flatMap(z => [-8.4, 8.4].map(x => <group key={String(x)+':'+String(z)} position={[x, 0, z]}>
      <mesh position={[0, 3.9, 0]} castShadow receiveShadow><boxGeometry args={[1.05, 7.8, 1.05]} /><meshStandardMaterial color="#a0a09a" map={surfaceTexture('concrete')} roughness={0.92} bumpMap={surfaceTexture('concrete')} bumpScale={0.05} /></mesh>
      <mesh position={[0, 7.85, 0]} castShadow><boxGeometry args={[1.32, 0.2, 1.32]} /><meshStandardMaterial color="#6e6255" map={surfaceTexture('rust')} metalness={0.35} roughness={0.75} /></mesh>
    </group>))}
    {rafters.map(z => <group key={z} position={[0,7.95,z]}>
      <mesh castShadow><boxGeometry args={[23.8,0.22,0.26]} /><meshStandardMaterial color="#504b44" map={surfaceTexture('rust')} metalness={0.35} roughness={0.8} /></mesh>
      {[-10.8,-6,0,6,10.8].map(x => <mesh key={x} position={[x,-0.24,0]} rotation={[0,0,x===0?0:Math.sign(x)*0.21]}><boxGeometry args={[0.13,0.54,0.18]} /><meshStandardMaterial color="#49443f" map={surfaceTexture('rust')} metalness={0.4} /></mesh>)}
    </group>)}
    {[-10,10].map(x => <mesh key={x} position={[x,7.5,0]} castShadow><boxGeometry args={[0.24,0.4,67]} /><meshStandardMaterial color="#49443f" map={surfaceTexture('rust')} metalness={0.38} /></mesh>)}
    {[-2.4, -1.6, 1.6, 2.4].map(x => <mesh key={x} position={[x, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.085, 0.085, 65, 10]} /><meshStandardMaterial color="#aaa59b" map={surfaceTexture('rust')} metalness={0.78} roughness={0.38} /></mesh>)}
    {sleepers.map(z => <mesh key={z} position={[0, 0.02, z]} receiveShadow><boxGeometry args={[6.2, 0.12, 0.22]} /><meshStandardMaterial color="#786146" map={surfaceTexture('wood')} roughness={0.97} /></mesh>)}
    {[-5.8, 5.8].map(x => <group key={x}>
      <mesh position={[x, 0.18, 0]} receiveShadow><boxGeometry args={[5.2, 0.35, 67]} /><meshStandardMaterial color="#a0a09a" map={surfaceTexture('concrete')} roughness={0.96} bumpMap={surfaceTexture('concrete')} bumpScale={0.035} /></mesh>
      <mesh position={[x > 0 ? 3.1 : -3.1, 0.375, 0]} receiveShadow><boxGeometry args={[0.13,0.035,66]} /><meshStandardMaterial color="#b59b66" roughness={0.9} /></mesh>
    </group>)}
    {[-16, -1, 12, 26].map((z,i) => <mesh key={'puddle'+z} position={[i%2?2.95:-2.95,0.006,z]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[0.8,24]} /><meshStandardMaterial color="#26333b" roughness={0.14} metalness={0.25} transparent opacity={0.45} /></mesh>)}
    {[-25, -12, 1, 14, 27].map(z => <Lantern key={z} position={[-7.6, 6.8, z]} />)}
    {[-19, -6, 7, 20].map(z => <Lantern key={z} position={[7.6, 6.8, z]} />)}
    <Bench position={[-5.2, 0, -4]} rotation={Math.PI/2} /><Bench position={[5.3, 0, -3]} rotation={-Math.PI/2} />
    <Bench position={[-5.2, 0, 15]} rotation={Math.PI/2} /><Bench position={[5.3, 0, 15]} rotation={-Math.PI/2} />
    {[-25, -10, 8, 25].map(z => <mesh key={z} position={[0, 5.2, z]} castShadow><boxGeometry args={[1.4, 0.18, 1.6]} /><meshStandardMaterial color="#49453e" map={surfaceTexture('rust')} metalness={0.25} /></mesh>)}
    {[-19,-7,5,17,29].map(z=><group key={'rib'+z} position={[0,7.45,z]}>
      <mesh castShadow><boxGeometry args={[23.6,0.12,0.16]} /><meshStandardMaterial color="#6c6559" map={surfaceTexture('rust')} metalness={0.32} roughness={0.75} /></mesh>
      <mesh position={[-11.5,-0.48,0]} castShadow><boxGeometry args={[0.13,0.95,0.18]} /><meshStandardMaterial color="#665e52" map={surfaceTexture('rust')} metalness={0.35} /></mesh>
      <mesh position={[11.5,-0.48,0]} castShadow><boxGeometry args={[0.13,0.95,0.18]} /><meshStandardMaterial color="#665e52" map={surfaceTexture('rust')} metalness={0.35} /></mesh>
    </group>)}
    {[-15, 3, 22].map(z=><group key={'board'+z} position={[0,5.15,z]}>
      <mesh castShadow><boxGeometry args={[3.3,0.7,0.13]} /><meshStandardMaterial color="#282b2b" map={surfaceTexture('rust')} metalness={0.35} roughness={0.78} /></mesh>
      <Text position={[0,0.04,0.075]} fontSize={0.29} color="#d6c39b" anchorX="center" anchorY="middle" letterSpacing={0.06}>THE STATION</Text>
      <Text position={[0,-0.23,0.075]} fontSize={0.1} color="#a69a83" anchorX="center" anchorY="middle" letterSpacing={0.11}>LAST TRAIN · 11:40 PM</Text>
    </group>)}
    {[-7.3,7.3].map(x=><group key={'post'+x} position={[x,2.4,28]}>
      <mesh position={[0,0.4,0]} castShadow><boxGeometry args={[0.11,4.8,0.11]} /><meshStandardMaterial color="#71604d" map={surfaceTexture('rust')} metalness={0.45} /></mesh>
      <mesh position={[0,2.65,0]} castShadow><boxGeometry args={[1.4,0.8,0.12]} /><meshStandardMaterial color="#25292b" map={surfaceTexture('rust')} /></mesh>
      <Text position={[0,2.64,0.075]} fontSize={0.2} color="#d2bd91" anchorX="center" anchorY="middle">01</Text>
    </group>)}
  </group>
}

export type MovementBlocker = { x: number; z: number; halfX: number; halfZ: number }
export type MovementGate = { minX: number; maxX: number; z: number; open: boolean }
const STATION_BLOCKERS: MovementBlocker[] = [
  ...[-8.4,8.4].flatMap(x=>[-25,-17,-9,-1,7,15,23].map(z=>({x,z,halfX:.95,halfZ:.95}))),
  ...[-5.3,5.3].flatMap(x=>[-3,15].map(z=>({x,z,halfX:.62,halfZ:1.3}))),
]
export function Movement({ canWalk, exitUnlocked, onFootstep, bounds=[-10.6,10.6,-31.5,31.5], blockers=STATION_BLOCKERS, gates }: {
  canWalk: boolean; exitUnlocked: boolean; onFootstep: () => void
  bounds?: readonly [number,number,number,number]; blockers?: readonly MovementBlocker[]; gates?: readonly MovementGate[]
}) {
  const { camera } = useThree()
  const keys = useRef(new Set<string>())
  const velocity = useRef(new THREE.Vector3())
  const bobPhase = useRef(0), stepClock = useRef(0)
  const forward = useMemo(() => new THREE.Vector3(), [])
  const right = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => {
    const down = (e: KeyboardEvent) => keys.current.add(e.code)
    const up = (e: KeyboardEvent) => keys.current.delete(e.code)
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])
  useFrame((_, delta) => {
    const active = canWalk
    const x = (active && keys.current.has('KeyD') ? 1 : 0) - (active && keys.current.has('KeyA') ? 1 : 0)
    const z = (active && keys.current.has('KeyS') ? 1 : 0) - (active && keys.current.has('KeyW') ? 1 : 0)
    const input = new THREE.Vector3(x, 0, z)
    if (input.lengthSq()) input.normalize()
    camera.getWorldDirection(forward); forward.y = 0; forward.normalize()
    right.crossVectors(forward, camera.up).normalize().negate()
    const target = forward.multiplyScalar(-input.z).add(right.multiplyScalar(input.x)).multiplyScalar(5)
    if (active) velocity.current.lerp(target, 1 - Math.exp(-9 * Math.min(delta, 0.05)))
    else velocity.current.set(0,0,0)
    const next = camera.position.clone().addScaledVector(velocity.current, Math.min(delta, 0.05))
    next.x = THREE.MathUtils.clamp(next.x, bounds[0], bounds[1]); next.z = THREE.MathUtils.clamp(next.z, bounds[2], bounds[3])
    for(const obstacle of blockers) if(Math.abs(next.x-obstacle.x)<obstacle.halfX&&Math.abs(next.z-obstacle.z)<obstacle.halfZ){next.x=camera.position.x;next.z=camera.position.z}
    const activeGates=gates??[{minX:-2.3,maxX:2.3,z:-28.7,open:exitUnlocked}]
    for(const gate of activeGates)if(!gate.open&&next.z<gate.z&&next.x>gate.minX&&next.x<gate.maxX)next.z=camera.position.z
    const speed = Math.hypot(velocity.current.x, velocity.current.z)
    if (speed > 0.8 && active) {
      bobPhase.current += delta * 9.2
      stepClock.current += delta
      if (stepClock.current > 0.48) { onFootstep(); stepClock.current = 0 }
    } else stepClock.current = 0
    next.y = 1.68 + (speed > 0.15 && active ? Math.sin(bobPhase.current) * 0.035 : 0)
    camera.position.copy(next)
  })
  return null
}

function LetterModel() {
  return <group position={[0,-1.04,0]}>
    <mesh rotation={[-0.08,0.03,0.06]} castShadow><boxGeometry args={[0.4,0.035,0.29]} /><meshStandardMaterial color="#dfd0ad" roughness={0.94} /></mesh>
    <mesh position={[0,0.023,0]} rotation={[-0.08,0.03,0.06]}><boxGeometry args={[0.075,0.006,0.075]} /><meshStandardMaterial color="#985e4d" /></mesh>
    <pointLight position={[0,0.4,0]} color="#e8bd82" intensity={0.55} distance={2} />
    <Text position={[0,0.48,0]} fontSize={0.16} color="#e6d8bf" anchorX="center">UNSIGNED</Text>
  </group>
}

function PaperBoat() {
  return <group position={[0,-1.47,0]} rotation={[-Math.PI/2,0,0]}>
    <mesh rotation={[0,0,Math.PI]} castShadow><shapeGeometry args={[(() => { const s=new THREE.Shape();s.moveTo(-0.36,-0.13);s.lineTo(0.36,-0.13);s.lineTo(0,0.13);s.closePath();return s })()]} /><meshStandardMaterial color="#e4d5b5" side={THREE.DoubleSide} roughness={0.94} /></mesh>
    <mesh position={[0,0.015,0]}><coneGeometry args={[0.18,0.16,3]} /><meshStandardMaterial color="#c8b99d" side={THREE.DoubleSide} /></mesh>
    <mesh position={[0,0.36,0]}><sphereGeometry args={[0.05,10,10]} /><meshStandardMaterial color="#dbbd83" emissive="#a57837" emissiveIntensity={1.2} /></mesh>
  </group>
}

function Graffiti() {
  return <group position={[0,0.7,0]} rotation={[0,-Math.PI/2,0]}>
    <mesh position={[0,0,0.12]}><boxGeometry args={[3.4,1.28,0.08]} /><meshStandardMaterial color="#292d30" map={surfaceTexture('brick')} roughness={0.96} /></mesh>
    <Text position={[0,0.12,0.17]} fontSize={0.29} maxWidth={3.1} textAlign="center" color="#b97962" anchorX="center" anchorY="middle" letterSpacing={0.015}>Someone is waiting.</Text>
    <Text position={[0,-0.37,0.17]} fontSize={0.105} maxWidth={3} textAlign="center" color="#948779" anchorX="center" anchorY="middle">THE INK HAS RUN WITH THE RAIN</Text>
  </group>
}

function ClockFace({ hour }: { hour: number }) {
  const angle=((hour%12)/12)*Math.PI*2
  return <group position={[0,4.2,-7.5]}>
    <mesh><circleGeometry args={[1.25,48]} /><meshStandardMaterial color="#d2c7ad" roughness={0.88} /></mesh>
    <mesh><torusGeometry args={[1.3,0.09,8,48]} /><meshStandardMaterial color="#383632" map={surfaceTexture('rust')} metalness={0.68} roughness={0.48} /></mesh>
    {Array.from({length:12},(_,i)=><mesh key={i} position={[Math.sin(i*Math.PI/6)*0.96,Math.cos(i*Math.PI/6)*0.96,0.012]}><boxGeometry args={[0.035,i%3===0?0.16:0.08,0.025]} /><meshStandardMaterial color="#4a443c" /></mesh>)}
    <mesh position={[0,0,0.025]} rotation={[0,0,-angle]}><boxGeometry args={[0.06,0.58,0.035]} /><meshStandardMaterial color="#302e2b" /></mesh>
    <mesh position={[0,0,0.045]}><boxGeometry args={[0.035,0.82,0.035]} /><meshStandardMaterial color="#746553" /></mesh>
    <mesh position={[0,0,0.075]}><circleGeometry args={[0.075,16]} /><meshStandardMaterial color="#8b6c45" /></mesh>
    <Text position={[0,-1.55,0.05]} fontSize={0.19} color="#d4c39d" anchorX="center">STOPPED · {String(hour).padStart(2,'0')}:00</Text>
    <Text position={[0,-1.82,0.05]} fontSize={0.09} color="#a89b82" anchorX="center" letterSpacing={0.14}>LOCAL TIME, HELD STILL</Text>
  </group>
}

function ExitGate({ open }: { open: boolean }) {
  return <group position={[0,-1.68,-1.2]}>
    {[-2.2,2.2].map(x=><mesh key={x} position={[x,2.1,0]} castShadow><boxGeometry args={[0.22,4.2,0.22]} /><meshStandardMaterial color="#443b31" map={surfaceTexture('rust')} metalness={0.6} /></mesh>)}
    <mesh position={[0,4.2,0]} castShadow><boxGeometry args={[4.6,0.25,0.25]} /><meshStandardMaterial color="#443b31" map={surfaceTexture('rust')} metalness={0.6} /></mesh>
    {!open&&Array.from({length:9},(_,i)=><mesh key={i} position={[-1.8+i*0.45,1.9,0.1]} castShadow><boxGeometry args={[0.09,3.6,0.09]} /><meshStandardMaterial color="#51463a" map={surfaceTexture('rust')} metalness={0.72} roughness={0.48} /></mesh>)}
    <mesh position={[0,4.7,0]} castShadow><boxGeometry args={[3.4,0.58,0.2]} /><meshStandardMaterial color="#282b2b" map={surfaceTexture('rust')} /></mesh>
    <Text position={[0,4.72,0.12]} fontSize={0.22} color="#d2bd91" anchorX="center" anchorY="middle">THE HOUSE</Text>
  </group>
}

function StationStoryObjects({ hour, exitUnlocked }: { hour:number; exitUnlocked:boolean }) {
  return <>
    <Interactable id="unsigned-letter" label="Read the unsigned letter" position={[4.6,1.68,-3]} radius={2.8}><LetterModel /></Interactable>
    <Interactable id="paper-boat" label="Examine the paper boat" position={[0,1.68,8]} radius={2.8}><PaperBoat /></Interactable>
    <Interactable id="wall-message" label="Read the wall graffiti" position={[11.9,1.68,-6]} radius={3.4}><Graffiti /></Interactable>
    <Interactable id="stopped-clock" label="Examine the stopped clock" position={[0,1.68,-25.7]} radius={3.6}><ClockFace hour={hour} /></Interactable>
    <Interactable id="station-exit" label={exitUnlocked?'Enter the Abandoned House':'Try the station exit'} position={[0,1.68,-27.5]} radius={3.1}><ExitGate open={exitUnlocked} /></Interactable>
  </>
}

export function StationExperience({ onExit, onAdvance, fresh = false }: Props) {
  const [locked,setLocked]=useState(false), [paused,setPaused]=useState(true)
  const [intro,setIntro]=useState(fresh), [introLeaving,setIntroLeaving]=useState(false)
  const [journalOpen,setJournalOpen]=useState(false), [dialogId,setDialogId]=useState<string|null>(null)
  const [active,setActive]=useState<InteractionInfo|null>(null)
  const [discovered,setDiscovered]=useState<ClueId[]>(readClues)
  const [time,setTime]=useState(stationTime), [hour,setHour]=useState(()=>new Date().getHours())
  const [muted,setMuted]=useState(()=>readAudioPreferences().muted), [volume,setVolume]=useState(()=>readAudioPreferences().volume)
  const [transitioning,setTransitioning]=useState(false), [nextChapter,setNextChapter]=useState(false)
  const screen=useRef<HTMLDivElement>(null)
  const audio=useRef<{wind:Howl;rail:Howl;step:Howl}|null>(null)
  useEffect(()=>{const id=window.setInterval(()=>{setTime(stationTime());setHour(new Date().getHours())},15000);return()=>window.clearInterval(id)},[])
  useEffect(()=>()=>{audio.current?.wind.unload();audio.current?.rail.unload();audio.current?.step.unload();Howler.mute(false)},[])
  const startAudio=useCallback(()=>{
    if(!audio.current){
      audio.current={wind:new Howl({src:[proceduralSound('wind')],format:['wav'],loop:true,volume:0.42}),rail:new Howl({src:[proceduralSound('rail')],format:['wav'],loop:true,volume:0.16}),step:new Howl({src:[proceduralSound('step')],format:['wav'],volume:0.34})}
      audio.current.wind.play();audio.current.rail.play()
    }else if(!audio.current.wind.playing()){audio.current.wind.play();audio.current.rail.play()}
  },[])
  const setGameVolume=(value:number)=>{setVolume(value);writeAudioPreferences({volume:value});Howler.volume(value)}
  const setGameMute=(value:boolean)=>{setMuted(value);writeAudioPreferences({muted:value});Howler.mute(value)}
  const onUnlock=useCallback(()=>{setLocked(false);setPaused(true)},[])
  const onLock=useCallback(()=>{setLocked(true);setPaused(false)},[])
  const begin=()=>{
    startAudio()
    Howler.volume(volume);Howler.mute(muted)
    if(intro){setIntroLeaving(true);window.setTimeout(()=>{setIntro(false);setIntroLeaving(false)},900)}
    setPaused(false);screen.current?.requestPointerLock()
  }
  const onInteract=useCallback((id:string)=>{
    if(id==='station-exit'){
      if(CLUES.every(clue=>discovered.includes(clue))){document.exitPointerLock?.();localStorage.setItem('lost-scene-v1','abandoned-house');audio.current?.wind.fade(0,0.03,700);audio.current?.rail.fade(0,0.02,700);setTransitioning(true)}
      else setDialogId('exit-locked')
      return
    }
    if(CLUES.includes(id as ClueId)){
      const clue=id as ClueId
      setDiscovered(previous=>{const next=previous.includes(clue)?previous:[...previous,clue];localStorage.setItem(JOURNAL_KEY,JSON.stringify(next));return next})
      setDialogId(clue)
    }
  },[discovered])
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      if(event.code==='KeyJ'&&!event.repeat&&!intro&&!nextChapter){event.preventDefault();setDialogId(null);if(!journalOpen)document.exitPointerLock?.();setJournalOpen(value=>!value)}
      if(event.code==='KeyM'&&!event.repeat)setGameMute(!muted)
      if(event.code==='KeyE'&&dialogId){event.preventDefault();setDialogId(null)}
    }
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[dialogId,intro,journalOpen,muted,nextChapter])
  const transitionComplete=useCallback(()=>{setTransitioning(false);setNextChapter(true)},[])
  const discoveredCount=CLUES.filter(clue=>discovered.includes(clue)).length
  const dialog=dialogId&&dialogId!=='exit-locked'?clueCopy[dialogId as ClueId]:null
  return <div id="game-screen" className="station-screen" ref={screen}>
    <Canvas shadows dpr={[1,1.5]} camera={{position:[0,1.68,27],fov:73,near:0.1,far:100}} gl={{antialias:true,powerPreference:'high-performance'}}>
      <color attach="background" args={['#17232f']} /><fog attach="fog" args={['#17232f',17,68]} />
      <ambientLight color="#93a5b5" intensity={0.24} /><hemisphereLight args={['#aab9c4','#27221d',0.5]} />
      <directionalLight position={[-10,14,-10]} color="#b6c5d0" intensity={0.7} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={24} shadow-camera-bottom={-24} />
      <InteractionRoot enabled={locked&&!journalOpen&&!dialogId&&!transitioning} onActive={setActive} onInteract={onInteract}>
        <StationArchitecture />
        <StationStoryObjects hour={hour} exitUnlocked={CLUES.every(clue=>discovered.includes(clue))}/>
        <Movement canWalk={locked&&!journalOpen&&!dialogId&&!transitioning} exitUnlocked={CLUES.every(clue=>discovered.includes(clue))} onFootstep={()=>audio.current?.step.play()}/>
      </InteractionRoot>
      <PointerLockControls selector="#game-screen" onLock={onLock} onUnlock={onUnlock}/>
    </Canvas>
    <div className="diegetic-time">{time}<small>LOCAL STATION TIME</small></div>
    {locked&&!journalOpen&&!dialogId&&<><div className="reticle" aria-hidden="true">·</div><div className="station-bottom"><span>W A S D · WALK</span><span>{active?(active.id==='station-exit'&&!CLUES.every(clue=>discovered.includes(clue))?'E · EXIT SEALED ('+discoveredCount+'/4)': 'E · '+active.label.toUpperCase()):'J · MEMORY JOURNAL'}</span><span>ESC · PAUSE · M · MUTE</span></div></>}
    {intro&&!nextChapter&&<div className={'opening-overlay'+(introLeaving?' is-leaving':'')}><p className="eyebrow">THE STATION · 11:40 PM</p><h2>A letter arrived without a name.</h2><p>One line was underlined twice: <em>Find the Little Wanderer.</em></p><p>Outside, a train is leaving in the rain.</p><button className="primary-button" onClick={begin}>Look for them</button><small>Move with WASD · Look with the mouse · J opens your journal</small></div>}
    {paused&&!intro&&!journalOpen&&!dialogId&&!nextChapter&&<div className="pause-overlay"><section className="pause-card"><p className="eyebrow">{locked?'PAUSED':'THE STATION'}</p><h2>{locked?'The station is still here.':'Somewhere, after midnight.'}</h2><p>{locked?'The night can wait.':'A child has gone missing between the platforms.'}</p><button className="primary-button" onClick={begin}>{locked?'Resume':'Enter the station'}</button><button className="secondary-button" onClick={onExit}>Return to title</button><div className="sound-controls"><button onClick={()=>setGameMute(!muted)}>{muted?'Unmute':'Mute'}</button><label>VOLUME <input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={volume} onChange={e=>setGameVolume(Number(e.target.value))}/></label></div><small>WASD walk · Mouse look · E interact · J journal · Esc pause · M mute</small></section></div>}
    {dialog&&<div className="story-dialog"><article className="letter-card"><p className="eyebrow">A MEMORY, FOUND</p><h2>{dialog.title}</h2><p>{dialog.text}</p><small>Press E to fold this memory into your journal.</small></article></div>}
    {dialogId==='exit-locked'&&<div className="story-dialog"><article className="letter-card"><p className="eyebrow">THE STATION GATE</p><h2>Something is still unfinished.</h2><p>Four details keep returning: the letter, the boat, the words on the wall, and the stopped clock. You have found {discoveredCount} of 4.</p><small>Press E to step away.</small></article></div>}
    {journalOpen&&<div className="journal-overlay"><article className="journal-card"><header><div><p className="eyebrow">LOST · FIELD NOTES</p><h2>Memory journal</h2></div><span>{discovered.length} / {CLUES.length}</span></header>{discovered.length===0?<p className="journal-empty">The pages are blank. Look closely at the station.</p>:discovered.map(id=><section key={id}><h3>{clueCopy[id].title}</h3><p>{clueCopy[id].text}</p></section>)}<small>J · CLOSE JOURNAL</small></article></div>}
    {nextChapter&&<div className="next-chapter"><p className="eyebrow">THE STATION · CHAPTER COMPLETE</p><h2>The Abandoned House</h2><p>The gate opens onto a path swallowed by rain. Beyond it, one upstairs window still glows.</p><small>A warm light waits beyond the doorway.</small><button className="primary-button" onClick={onAdvance??onExit}>Enter the house</button></div>}
    {locked&&<span className="mute-chip">{muted?'SOUND MUTED':'M · MUTE'}</span>}
    <SceneTransition active={transitioning} destination="The Abandoned House" onComplete={transitionComplete}/>
  </div>
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PointerLockControls, Text } from '@react-three/drei'
import * as THREE from 'three'
import { Howl, Howler } from 'howler'
import { Interactable, InteractionRoot, type InteractionInfo } from './interaction'
import { Movement, type MovementBlocker, type MovementGate } from './StationScene'
import { StillnessTrigger } from './StillnessTrigger'
import { SceneTransition } from './SceneTransition'
import { proceduralSound, readAudioPreferences, writeAudioPreferences } from './audio'
import { activateGardenTree, canEnterFinalRoom, canSolveGardenPuzzle, discoverGardenClue, discoverGardenFragment, gardenMemoryOrder, gardenRouteAccess, readProgress, writeProgress, GARDEN_FRAGMENTS, type GameProgress, type GardenFragmentId, type MemoryPath } from './narrativeState'
import './garden.css'

type Props={onExit:()=>void;onAdvance:()=>void}
const FRAGMENT_COPY:Record<GardenFragmentId,{title:string;coherent:string;fragmented:string}>= {
 'garden-drawing':{title:'A drawing in glass',coherent:'The house in the child’s drawing has one open window. A small figure is standing beside the gate, almost in the right place.',fragmented:'The house is drawn without a path. A pencil line returns to the edge again and again.'},
 'garden-boat':{title:'Water folded into a boat',coherent:'A paper boat crosses a still pond. The water holds the pale shape of a window at 4:15.',fragmented:'The boat folds inward. Its bow points toward a place the drawing cannot quite show.'},
 'garden-photo':{title:'A photograph held in glass',coherent:'A family stands in a familiar garden. One small face turns toward the open gate; the stopped clock reads 4:15.',fragmented:'The photograph has no date. A quiet voice says the missing detail is where the light fell.'},
}
const GARDEN_CLUES:Record<string,{title:string;text:string}>={
 'garden-paper-boat':{title:'The paper boat by the pond',text:'The folded edges are softened by water, but the boat still floats. Inside, a tiny line points past the old gate.'},
 'garden-pond-inscription':{title:'An inscription at the pond',text:'A stone at the water’s edge reads: “Wait until the leaves stop asking you to follow.” Beneath it, a small mark points to the glass.'},
 'garden-pond-stillness':{title:'The pond remembers',text:'A child’s whisper drifts over the water: “The picture is not missing. I was looking away.”'},
 'garden-memory-sequence':{title:'Three pieces, one remembered place',text:'A home drawn from memory. A family gathered in the garden. A small boat set free on the water. The pictures no longer feel separate.'},
 'garden-memory-tree':{title:'The memory tree',text:'The branches open toward a doorway. For a moment the garden sounds like somewhere you have been before.'},
}
const BOUNDS:readonly[number,number,number,number]=[-13,13,-35,18]
const blockers:MovementBlocker[]=[
 {x:-3.2,z:-9.2,halfX:.42,halfZ:11.5},{x:3.2,z:-9.2,halfX:.42,halfZ:11.5},
 {x:3.65,z:-9.2,halfX:.4,halfZ:11.5},{x:8.65,z:-9.2,halfX:.4,halfZ:11.5},
 {x:-10.5,z:5.8,halfX:.6,halfZ:.65},{x:-8.8,z:5.8,halfX:.11,halfZ:.7},
 {x:-8.3,z:7,halfX:1.55,halfZ:.35},{x:-10,z:3,halfX:.65,halfZ:.4},
 {x:-8.1,z:-8.5,halfX:1.2,halfZ:.42},{x:10.5,z:-6,halfX:.7,halfZ:1.2},
 {x:-10,z:-19,halfX:1.1,halfZ:1.2},{x:10.4,z:-18,halfX:1.1,halfZ:1.6},
]
function InstancedField({kind,count,area}:{kind:'grass'|'flower';count:number;area:'bank'|'wide'}){
 const ref=useRef<THREE.InstancedMesh>(null)
 const data=useMemo(()=>{let seed=kind==='grass'?231:451;const rand=()=>{seed=(seed*48271)%2147483647;return seed/2147483647};return Array.from({length:count},()=>{let x=-12+rand()*24,z=-25+rand()*42;if(area==='bank'&&Math.abs(x)<3.7)x=x<0?-4.1:4.1;if(area==='wide'&&Math.abs(x)<4.5)x=x<0?-4.8:4.8;return{x,y:.03,z,scale:.55+rand()*1.4,rot:rand()*Math.PI*2}})},[kind,count,area])
 useLayoutEffect(()=>{if(!ref.current)return;const dummy=new THREE.Object3D();data.forEach((item,i)=>{dummy.position.set(item.x,item.y,item.z);dummy.rotation.set(0,item.rot,kind==='grass'?(i%2?.12:-.12):0);dummy.scale.set(kind==='grass'?.055:item.scale*.13,kind==='grass'?item.scale*.55:item.scale*.45,kind==='grass'?.055:item.scale*.13);dummy.updateMatrix();ref.current!.setMatrixAt(i,dummy.matrix)});ref.current.instanceMatrix.needsUpdate=true},[data,kind])
 return <instancedMesh ref={ref} args={[undefined,undefined,count]} castShadow={kind==='grass'} receiveShadow><coneGeometry args={kind==='grass'?[1,1,4]:[1,1,5]}/><meshStandardMaterial color={kind==='grass'?'#758a68':'#c5a6a7'} roughness={.84} emissive={kind==='flower'?'#5c495a':'#000000'} emissiveIntensity={kind==='flower'?.08:0}/></instancedMesh>
}
function SwayTree({position,scale=1,blossom=false}:{position:[number,number,number];scale?:number;blossom?:boolean}){
 const crown=useRef<THREE.Group>(null)
 useFrame(({clock})=>{if(crown.current)crown.current.rotation.z=Math.sin(clock.elapsedTime*.38+position[0])*.025})
 return <group position={position} scale={scale}>
  <mesh position={[0,2,0]} castShadow receiveShadow><cylinderGeometry args={[.25,.48,4,7]}/><meshStandardMaterial color="#574e42" roughness={.94}/></mesh>
  <mesh position={[.12,3.55,0]} rotation={[0,0,-.48]} castShadow><cylinderGeometry args={[.09,.16,2.5,6]}/><meshStandardMaterial color="#5d5346"/></mesh>
  <mesh position={[-.2,3.3,0]} rotation={[0,0,.5]} castShadow><cylinderGeometry args={[.08,.15,2.1,6]}/><meshStandardMaterial color="#5d5346"/></mesh>
  <group ref={crown}>{[[0,4.6,0],[-.9,4.1,.1],[.9,4.15,-.1],[0,5.3,-.2]].map((p,i)=><mesh key={i} position={p as [number,number,number]} castShadow><icosahedronGeometry args={[1.1+(i%2)*.2,1]}/><meshStandardMaterial color={blossom?['#a5aa91','#a8a1b7','#b9b28e'][i%3]:['#75846a','#819071','#697b63'][i%3]} roughness={.95}/></mesh>)}</group>
 </group>
}
function MemoryShard({fragment,position,glow}:{fragment:GardenFragmentId;position:[number,number,number];glow:boolean}){
 const ref=useRef<THREE.Group>(null)
 useFrame(({clock})=>{if(ref.current){ref.current.position.y=position[1]+Math.sin(clock.elapsedTime*1.2+position[2])*.11;ref.current.rotation.y=clock.elapsedTime*.28}})
 return <group ref={ref} position={position}>
  <mesh castShadow><octahedronGeometry args={[.46,0]}/><meshPhysicalMaterial color={glow?'#f3deab':fragment==='garden-drawing'?'#c8d4d1':fragment==='garden-boat'?'#c0ced0':'#d2c5d6'} transparent opacity={.62} roughness={.12} metalness={.16} transmission={.48} thickness={.36} emissive={glow?'#dfbd79':'#788e91'} emissiveIntensity={glow?.75:.23}/></mesh>
  <mesh scale={.55} rotation={[.2,.4,0]}><octahedronGeometry args={[.46,0]}/><meshStandardMaterial color="#e8e1d0" emissive="#c3aac6" emissiveIntensity={.6} transparent opacity={.4}/></mesh>
  <pointLight color={glow?'#ffdfa0':'#bdc7d4'} intensity={glow?2.4:1.1} distance={4}/>
 </group>
}
function Leaves({enabled}:{enabled:boolean}){
 const points=useRef<THREE.Points>(null)
 const positions=useMemo(()=>{let seed=91;const rand=()=>{seed=(seed*48271)%2147483647;return seed/2147483647};const a=new Float32Array(110*3);for(let i=0;i<110;i++){a[i*3]=-12+rand()*24;a[i*3+1]=1+rand()*8;a[i*3+2]=-27+rand()*45}return a},[])
 useFrame((_,dt)=>{if(points.current)points.current.rotation.y+=dt*(enabled?.006:.002)})
 return <points ref={points}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry><pointsMaterial color={enabled?'#f0ddaf':'#d1d4c5'} size={.055} transparent opacity={.4} depthWrite={false}/></points>
}
function GardenGate(){return <group position={[0,0,16.5]}>
 {[-4.4,4.4].map(x=><mesh key={x} position={[x,2.4,0]} castShadow><boxGeometry args={[.72,4.8,.72]}/><meshStandardMaterial color="#777467" roughness={.96}/></mesh>)}
 {[-3.5,-2.4,-1.2,0,1.2,2.4,3.5].map((x,i)=><mesh key={x} position={[x,2.6,0]} castShadow><cylinderGeometry args={[.045,.055,4.2+(i%2)*.2,6]}/><meshStandardMaterial color="#535850" metalness={.5} roughness={.74}/></mesh>)}
 <mesh position={[0,4.7,0]} castShadow><boxGeometry args={[9.6,.35,.55]}/><meshStandardMaterial color="#757366" roughness={.95}/></mesh>
 <Text position={[0,5.1,.3]} fontSize={.17} color="#ded4b6" anchorX="center">THE FORGOTTEN GARDEN</Text>
 </group>}
function BranchGate({route}:{route:'familiar'|'quiet'}){
 const segments=[{x:-7.4,width:11.2,open:false},{x:0,width:3.6,open:route==='familiar'},{x:3,width:2.4,open:false},{x:6.25,width:4.1,open:route==='quiet'},{x:10.65,width:4.7,open:false}]
 return <group>{segments.map((s,i)=><group key={i} position={[s.x,0,2.2]}>{s.open?<><mesh position={[-s.width/2+.13,1.3,0]}><boxGeometry args={[.26,2.6,.38]}/><meshStandardMaterial color="#85816f"/></mesh><mesh position={[s.width/2-.13,1.3,0]}><boxGeometry args={[.26,2.6,.38]}/><meshStandardMaterial color="#85816f"/></mesh><mesh position={[0,2.64,0]}><boxGeometry args={[s.width,.22,.4]}/><meshStandardMaterial color="#85816f"/></mesh><Text position={[0,2.94,.22]} fontSize={.12} color="#e1d5b7" anchorX="center">{route==='familiar'?'FAMILIAR STONES':'THE QUIET WAY'}</Text></>:<><mesh position={[0,1.15,0]} castShadow><boxGeometry args={[s.width,2.3,.48]}/><meshStandardMaterial color="#777867" roughness={.96}/></mesh><mesh position={[0,2.33,.02]}><boxGeometry args={[s.width+.12,.2,.55]}/><meshStandardMaterial color="#878574" roughness={.98}/></mesh></>}</group>)}</group>
}
function Pond(){return <group position={[-7.4,0,6.4]}>
 <mesh position={[0,-.04,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><circleGeometry args={[3.8,48]}/><meshStandardMaterial color="#667b79" roughness={.35} metalness={.18}/></mesh>
 <mesh position={[0,.005,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[3.35,48]}/><meshPhysicalMaterial color="#aebfbb" transparent opacity={.37} roughness={.15} metalness={.22} clearcoat={.75} clearcoatRoughness={.1}/></mesh>
 <mesh position={[0,.025,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[3.43,3.54,48]}/><meshStandardMaterial color="#b2ab8e"/></mesh>
 <InteractPondBoat/>
 </group>}
function InteractPondBoat(){
 const ref=useRef<THREE.Group>(null);useFrame(({clock})=>{if(ref.current){ref.current.position.y=.16+Math.sin(clock.elapsedTime*.8)*.035;ref.current.rotation.z=Math.sin(clock.elapsedTime*.45)*.035}})
 return <group ref={ref} position={[.5,.16,-.3]} rotation={[-Math.PI/2,0,.25]}><mesh castShadow><coneGeometry args={[.47,.2,3]}/><meshStandardMaterial color="#e1d5ba" side={THREE.DoubleSide}/></mesh><mesh position={[0,.03,0]} rotation={[0,0,Math.PI]}><shapeGeometry args={[(()=>{const s=new THREE.Shape();s.moveTo(-.46,-.13);s.lineTo(.46,-.13);s.lineTo(0,.16);s.closePath();return s})()]}/><meshStandardMaterial color="#e1d5ba" side={THREE.DoubleSide}/></mesh></group>
}
function GardenArchitecture({route,treeAwake,finalOpen}:{route:'familiar'|'quiet';treeAwake:boolean;finalOpen:boolean}){
 const stoneXs=route==='familiar'?[-.9,0,.9]:[5.35,6.25,7.15]
 const trees=Array.from({length:14},(_,i)=>({x:(i%2?1:-1)*(5.2+(i%4)*1.6),z:13-Math.floor(i/2)*4.8,scale:.78+(i%3)*.18,blossom:i%4===1})).filter(t=>route!=='quiet'||t.x<3.7||t.x>8.8||t.z>2)
 return <group>
  <mesh position={[0,-.25,-8]} receiveShadow><boxGeometry args={[32,.5,56]}/><meshStandardMaterial color="#52604e" roughness={1}/></mesh>
  <mesh position={[0,9,-8]}><boxGeometry args={[38,.25,68]}/><meshBasicMaterial color="#aeb4a1" side={THREE.DoubleSide}/></mesh>
  <GardenGate/><Pond/><BranchGate route={route}/>
  <InstancedField kind="grass" count={210} area="wide"/><InstancedField kind="flower" count={100} area="bank"/>
  {trees.map((tree,i)=><SwayTree key={i} position={[tree.x,0,tree.z]} scale={tree.scale} blossom={tree.blossom}/>)}
  <SwayTree position={[0,0,-23]} scale={1.95} blossom/>
  {/* The branch is physical: hedges prevent changing lanes after passing the memory-path gate. */}
  {[-3.2,3.2,3.65,8.65].map((x,i)=><mesh key={x} position={[x,1.15,-9.2]}><boxGeometry args={[.7,2.3,23]}/><meshStandardMaterial color={i%2?'#617456':'#5c7058'} roughness={1}/></mesh>)}
  {Array.from({length:42},(_,i)=><mesh key={i} position={[stoneXs[i%stoneXs.length],.05,14-Math.floor(i/stoneXs.length)*2.7]} rotation={[0,(i%3-1)*.07,0]} receiveShadow><boxGeometry args={[1.15,.1,1.8]}/><meshStandardMaterial color={i%2?'#858575':'#989781'} roughness={.98}/></mesh>)}
  {/* Broken stone edges lead both paths back together below the hedgerow. */}{[-2,-1,1,2].map((x,i)=><mesh key={x} position={[x,.12,-21.2]} rotation={[0,(i%2?.1:-.12),0]}><boxGeometry args={[1.2,.24,1.25]}/><meshStandardMaterial color="#948f7b"/></mesh>)}
  <group position={[-8.3,0,7]}><mesh position={[0,2,0]} castShadow><boxGeometry args={[3,.13,.7]}/><meshStandardMaterial color="#795f49"/></mesh>{[-1.15,1.15].map(x=><mesh key={x} position={[x,.95,0]} castShadow><boxGeometry args={[.12,2,.12]}/><meshStandardMaterial color="#56493d"/></mesh>)}{[-1.15,1.15].map(x=><mesh key={'foot'+x} position={[x,.35,0]}><boxGeometry args={[.16,.7,.2]}/><meshStandardMaterial color="#50483f"/></mesh>)}</group>
  {/* Childhood swing, reachable in the entrance clearing. */}<group position={[-10,0,3]}><mesh position={[-.85,2.65,0]} rotation={[0,0,-.18]}><cylinderGeometry args={[.035,.035,3.3,6]}/><meshStandardMaterial color="#66563f"/></mesh><mesh position={[.85,2.65,0]} rotation={[0,0,.18]}><cylinderGeometry args={[.035,.035,3.3,6]}/><meshStandardMaterial color="#66563f"/></mesh><mesh position={[0,1.05,0]} castShadow><boxGeometry args={[1.1,.14,.45]}/><meshStandardMaterial color="#94724b"/></mesh></group>
  <mesh position={[0,.08,-23]}><cylinderGeometry args={[.11,.11,2.5,10]}/><meshStandardMaterial color={treeAwake?'#d9bb7f':'#82775e'} emissive={treeAwake?'#dfb96c':'#000000'} emissiveIntensity={treeAwake?1.2:0}/></mesh>
  {treeAwake&&<><pointLight position={[0,4,-23]} color="#f4d89a" intensity={18} distance={20}/><pointLight position={[0,.3,-23]} color="#cfb9d8" intensity={5} distance={9}/></>}
  {/* Final Room arch */}<group position={[0,0,-31]}><mesh position={[-2.4,2.1,0]} castShadow><boxGeometry args={[.45,4.2,.42]}/><meshStandardMaterial color="#777265"/></mesh><mesh position={[2.4,2.1,0]} castShadow><boxGeometry args={[.45,4.2,.42]}/><meshStandardMaterial color="#777265"/></mesh><mesh position={[0,4.15,0]} castShadow><boxGeometry args={[5.25,.45,.5]}/><meshStandardMaterial color="#777265"/></mesh>{!finalOpen&&Array.from({length:7},(_,i)=><mesh key={i} position={[-1.8+i*.6,1.9,.16]}><boxGeometry args={[.075,3.7,.1]}/><meshStandardMaterial color="#555249" metalness={.42}/></mesh>)}<Text position={[0,4.48,.28]} fontSize={.15} color={treeAwake?'#f0d9a3':'#c4bea8'} anchorX="center">THE FINAL ROOM</Text></group>
  <Leaves enabled={treeAwake}/>
 </group>
}
function GardenPositionSaver({enabled}:{enabled:boolean}){const {camera}=useThree(),time=useRef(0),last=useRef(new THREE.Vector3());useFrame((_,dt)=>{if(!enabled)return;time.current+=dt;if(time.current>2&&last.current.distanceToSquared(camera.position)>.4){writeProgress({scene:'garden',position:[Number(camera.position.x.toFixed(2)),1.68,Number(camera.position.z.toFixed(2))]});last.current.copy(camera.position);time.current=0}});return null}
function readLegacy(key:string){try{const a=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(a)?a.filter((x):x is string=>typeof x==='string'):[]}catch{return[]}}

export function ForgottenGardenExperience({onExit,onAdvance}:Props){
 const [progress,setProgress]=useState<GameProgress>(()=>readProgress())
 const [locked,setLocked]=useState(false),[paused,setPaused]=useState(true),[journal,setJournal]=useState(false)
 const [dialog,setDialog]=useState<{title:string;text:string}|null>(null),[active,setActive]=useState<InteractionInfo|null>(null)
 const [puzzleOpen,setPuzzleOpen]=useState(false),[order,setOrder]=useState<GardenFragmentId[]>(['garden-photo','garden-drawing','garden-boat']),[feedback,setFeedback]=useState('')
 const [whisper,setWhisper]=useState(false),[transitioning,setTransitioning]=useState(false),[finalReady,setFinalReady]=useState(false)
 const [muted,setMuted]=useState(()=>readAudioPreferences().muted),[volume,setVolume]=useState(()=>readAudioPreferences().volume)
 const screen=useRef<HTMLDivElement>(null),audio=useRef<{wind:Howl;leaves:Howl;birds:Howl;water:Howl;step:Howl;whisper:Howl;memory:Howl}|null>(null)
 const path:MemoryPath=progress.memoryPath==='fragmented'?'fragmented':'coherent',route=gardenRouteAccess(path)
 const fragments=progress.gardenFragments,treeReady=progress.gardenMemoriesSolved,finalOpen=canEnterFinalRoom(progress)
 const routeX=path==='coherent'?0:6.2
 const cameraStart:[number,number,number]=progress.scene==='garden'?progress.position:[0,1.68,13]
 useEffect(()=>{writeProgress({scene:'garden'});return()=>{audio.current?.wind.unload();audio.current?.leaves.unload();audio.current?.birds.unload();audio.current?.water.unload();audio.current?.step.unload();audio.current?.whisper.unload();audio.current?.memory.unload();Howler.mute(false)}},[])
 const startAudio=useCallback(()=>{if(!audio.current){audio.current={wind:new Howl({src:[proceduralSound('garden')],format:['wav'],loop:true,volume:.21}),leaves:new Howl({src:[proceduralSound('leaves')],format:['wav'],loop:true,volume:.22}),birds:new Howl({src:[proceduralSound('birds')],format:['wav'],loop:true,volume:.17}),water:new Howl({src:[proceduralSound('water')],format:['wav'],loop:true,volume:.19}),step:new Howl({src:[proceduralSound('wood-step')],format:['wav'],volume:.2}),whisper:new Howl({src:[proceduralSound('whisper')],format:['wav'],volume:.2}),memory:new Howl({src:[proceduralSound('memory')],format:['wav'],volume:.28})};audio.current.wind.play();audio.current.leaves.play();audio.current.birds.play();audio.current.water.play()}else if(!audio.current.wind.playing()){audio.current.wind.play();audio.current.leaves.play();audio.current.birds.play();audio.current.water.play()}},[])
 const begin=()=>{startAudio();Howler.volume(volume);Howler.mute(muted);setPaused(false);screen.current?.requestPointerLock()}
 const recordClue=useCallback((id:string)=>{const next=discoverGardenClue(id,progress);if(next!==progress)setProgress(writeProgress({gardenClues:next.gardenClues,scene:'garden'}))},[progress])
 const recordFragment=useCallback((id:GardenFragmentId)=>{const next=discoverGardenFragment(id,progress);if(next!==progress)setProgress(writeProgress({gardenFragments:next.gardenFragments,scene:'garden'}))},[progress])
 const onWhisper=useCallback(()=>{const next=discoverGardenClue('garden-pond-stillness',{...progress,gardenStillnessHeard:true});const saved=writeProgress({gardenStillnessHeard:true,gardenClues:next.gardenClues,scene:'garden'});setProgress(saved);audio.current?.whisper.play();setWhisper(true);window.setTimeout(()=>setWhisper(false),4800)},[progress])
 const onInteract=useCallback((id:string)=>{
  if(id==='garden-pond-inscription'){recordClue(id);setDialog(GARDEN_CLUES[id]);return}
  if(id==='garden-paper-boat'){recordClue(id);setDialog(GARDEN_CLUES[id]);return}
  if(id==='garden-memory-knot'){
   if(!GARDEN_FRAGMENTS.every(fragment=>progress.gardenFragments.includes(fragment))){setDialog({title:'Three lights in the branches',text:'The glass pieces are still apart. Find the drawing, the boat, and the photograph along the path.'});return}
   if(path==='fragmented'&&(!progress.gardenStillnessHeard||!progress.gardenClues.includes('garden-pond-inscription'))){setDialog({title:'A missing detail',text:'The photograph remains cloudy. Read the stone beside the pond, then wait there until the garden is quiet.'});return}
   document.exitPointerLock?.();setFeedback('');setOrder([...gardenMemoryOrder(path)]);setPuzzleOpen(true);return
  }
  if(id==='garden-memory-tree'){
   if(!progress.gardenMemoriesSolved){setDialog({title:'The tree is listening',text:'The branches hold three lights apart. Reconstruct the glass memories before asking the tree to answer.'});return}
   const result=activateGardenTree(progress);if(result.changed){const saved=writeProgress({...result.progress,scene:'garden'});setProgress(saved);audio.current?.memory.play();return}
   setDialog(GARDEN_CLUES['garden-memory-tree']);return
  }
  if(id==='garden-final-door'){
   if(!finalOpen){setDialog({title:'The doorway is still',text:'The glass memories must be connected, and the central tree must be heard. Follow the path the garden opened for you.'});return}
   document.exitPointerLock?.();writeProgress({scene:'final-room',position:[0,1.68,13]});localStorage.setItem('lost-scene-v1','final-room');setTransitioning(true);return
  }
  if(id.startsWith('garden-')&&id!=='garden-memory-sequence'&&id!=='garden-memory-tree'){
   const frag=id as GardenFragmentId
   if(id==='garden-photo'&&path==='fragmented'&&(!progress.gardenStillnessHeard||!progress.gardenClues.includes('garden-pond-inscription'))){setDialog({title:'A cloudy photograph',text:'The glass is opaque. The stone beside the pond may explain what the image is waiting for.'});return}
   if(FRAGMENT_COPY[frag]){recordFragment(frag);const copy=FRAGMENT_COPY[frag];setDialog({title:copy.title,text:path==='coherent'?copy.coherent:copy.fragmented});return}
  }
 },[finalOpen,path,progress,recordClue,recordFragment])
 const solvePuzzle=()=>{if(canSolveGardenPuzzle(progress,order)){const next=discoverGardenClue('garden-memory-sequence',{...progress,gardenMemoriesSolved:true});const saved=writeProgress({gardenMemoriesSolved:true,gardenClues:next.gardenClues,scene:'garden'});setProgress(saved);setPuzzleOpen(false);audio.current?.memory.play();setDialog({title:'The fragments find each other',text:path==='coherent'?'The drawing leads to the photograph; the boat carries the memory beyond the garden. Three separate moments become one afternoon.':'The boat leads to the drawing, and the drawing points toward the photograph. The stillness gave the missing image its place.'})}else setFeedback(path==='fragmented'?'The glass still clouds around the photograph. Check the pond inscription and listen to the garden.':'Those memories do not connect in that order. Follow the drawing, then the family photograph, then the boat.')}
 const moveFragment=(index:number,delta:number)=>setOrder(old=>{const next=[...old],to=index+delta;if(to<0||to>=next.length)return old;[next[index],next[to]]=[next[to],next[index]];return next})
 const mixLeaves=useCallback((amount:number)=>{const fade=amount/.22;audio.current?.wind.volume(.21*fade);audio.current?.leaves.volume(.22*fade);audio.current?.birds.volume(.17*fade);audio.current?.water.volume(.19*fade)},[])
 const onLock=()=>{setLocked(true);setPaused(false)},onUnlock=()=>{setLocked(false);setPaused(true)}
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.code==='KeyJ'&&!e.repeat){e.preventDefault();if(!journal)document.exitPointerLock?.();setJournal(v=>!v);setDialog(null)}if(e.code==='KeyM'&&!e.repeat)setMuted(v=>{const next=!v;writeAudioPreferences({muted:next});Howler.mute(next);return next});if(e.code==='KeyE'&&dialog){e.preventDefault();setDialog(null)}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[dialog,journal])
 const gates:MovementGate[]=[{minX:-13,maxX:-1.8,z:2.2,open:false},{minX:-1.8,maxX:1.8,z:2.2,open:route.familiar},{minX:1.8,maxX:4.2,z:2.2,open:false},{minX:4.2,maxX:8.3,z:2.2,open:route.quiet},{minX:8.3,maxX:13,z:2.2,open:false},{minX:-2.5,maxX:2.5,z:-28,open:finalOpen}]
 const onTransition=useCallback(()=>{setTransitioning(false);setFinalReady(true)},[])
 return <div id="game-screen" className="station-screen garden-screen" ref={screen}>
  <Canvas shadows dpr={[1,1.4]} camera={{position:cameraStart,fov:73,near:.1,far:75}} gl={{antialias:true,powerPreference:'high-performance'}}>
   <color attach="background" args={['#a9b09c']}/><fog attach="fog" args={['#a7af9b',16,52]}/>
   <ambientLight color="#d6d4bd" intensity={.52}/><hemisphereLight args={['#d9d6c4','#424d42',.7]}/>
   <directionalLight position={[-8,16,-8]} color={progress.gardenTreeAwakened?'#ffe4ae':'#f1dfa9'} intensity={progress.gardenTreeAwakened?2.0:1.2} castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-22} shadow-camera-right={22} shadow-camera-top={22} shadow-camera-bottom={-22}/>
   <pointLight position={[-7,2,6]} color="#b9c6bb" intensity={4.5} distance={9}/><pointLight position={[routeX,2,-9]} color="#c5b6d4" intensity={treeReady?4.5:1.6} distance={9}/>
   <GardenArchitecture route={path==='fragmented'?'quiet':'familiar'} treeAwake={progress.gardenTreeAwakened} finalOpen={finalOpen}/>
   <GardenAudioMixer enabled={locked&&!journal} position={[-7.4,1.68,6.4]} onMix={mixLeaves}/>
   <InteractionRoot enabled={locked&&!journal&&!dialog&&!puzzleOpen&&!finalReady&&!transitioning} onActive={setActive} onInteract={onInteract}>
    <Interactable id="garden-pond-inscription" label="Read the stone beside the pond" position={[-9.2,1.68,5.2]} radius={2.5}><group position={[0,.8,0]} rotation={[0,.1,0]}><mesh><boxGeometry args={[1.2,.52,.12]}/><meshStandardMaterial color="#85816e"/></mesh><Text position={[0,.02,.07]} fontSize={.075} color="#e0dac1" anchorX="center">WAIT HERE</Text></group></Interactable>
    <Interactable id="garden-paper-boat" label="Examine the paper boat" position={[-6.9,1.68,6.3]} radius={2.4}/>
    {GARDEN_FRAGMENTS.map((id,index)=>{const z=[-5.8,-11.4,-17][index],x=routeX+(index===1?.25:-.18);return <Interactable key={id} id={id} label={'Touch the '+(id==='garden-drawing'?'drawing':id==='garden-boat'?'boat':'photograph')+' in glass'} position={[x,1.68,z]} radius={2.7}><MemoryShard fragment={id} position={[0,.35,0]} glow={fragments.includes(id)}/></Interactable>})}
    <Interactable id="garden-memory-knot" label="Reconstruct the three glass memories" position={[routeX,1.68,-19.2]} radius={3}><group position={[0,2.2,0]}><mesh><icosahedronGeometry args={[.72,0]}/><meshPhysicalMaterial color="#c8d3d2" transparent opacity={.45} roughness={.12} transmission={.55} emissive="#9daeb0" emissiveIntensity={.35}/></mesh></group></Interactable>
    <Interactable id="garden-memory-tree" label={treeReady?'Listen to the memory tree':'Approach the memory tree'} position={[0,1.68,-23]} radius={3.4}><GardenTreeModel awakened={progress.gardenTreeAwakened}/></Interactable>
    <Interactable id="garden-final-door" label={finalOpen?'Enter the Final Room':'Try the quiet doorway'} position={[0,1.68,-29.3]} radius={3}/>
    <StillnessTrigger position={[-7.4,1.68,6.4]} radius={1.9} enabled={locked&&!journal&&!dialog&&!progress.gardenStillnessHeard} onTrigger={onWhisper}/>
    <Movement canWalk={locked&&!journal&&!dialog&&!puzzleOpen&&!finalReady&&!transitioning} exitUnlocked={finalOpen} onFootstep={()=>audio.current?.step.play()} bounds={BOUNDS} blockers={blockers} gates={gates}/>
    <GardenPositionSaver enabled={locked}/>
   </InteractionRoot>
   <PointerLockControls selector="#game-screen" onLock={onLock} onUnlock={onUnlock}/>
  </Canvas>
  <div className="garden-title">THE GARDEN REMEMBERS<small>THE FORGOTTEN GARDEN · {path==='coherent'?'FAMILIAR PATH':'QUIET PATH'}</small></div>
  {locked&&!journal&&!dialog&&!puzzleOpen&&!finalReady&&<><div className="reticle">·</div><div className="station-bottom"><span>W A S D · WALK</span><span>{active?'E · '+active.label.toUpperCase():`${fragments.length}/3 GLASS MEMORIES`}</span><span>ESC · PAUSE · J · JOURNAL · M · MUTE</span></div></>}
  {paused&&!journal&&!dialog&&!puzzleOpen&&!finalReady&&<div className="pause-overlay"><section className="pause-card"><p className="eyebrow">CHAPTER FOUR · THE FORGOTTEN GARDEN</p><h2>{locked?'The leaves keep their own time.':'A gate opens onto a familiar quiet.'}</h2><p>{path==='coherent'?'The stone path looks as though it has been waiting for your footsteps.':'A narrow path bends around the pond, away from the old stones.'}</p><button className="primary-button" onClick={begin}>{locked?'Return to the garden':'Enter the garden'}</button><button className="secondary-button" onClick={onExit}>Return to title</button><div className="sound-controls"><button onClick={()=>{setMuted(!muted);writeAudioPreferences({muted:!muted});Howler.mute(!muted)}}>{muted?'Unmute':'Mute'}</button><label>VOLUME <input aria-label="Volume" type="range" min="0" max="1" step=".01" value={volume} onChange={e=>{const value=Number(e.target.value);setVolume(value);writeAudioPreferences({volume:value});Howler.volume(value)}}/></label></div><small>WASD walk · Mouse look · E interact · J journal · Esc pause · M mute</small></section></div>}
  {dialog&&<div className="story-dialog garden-dialog"><article className="letter-card"><p className="eyebrow">A MEMORY, FOUND</p><h2>{dialog.title}</h2><p>{dialog.text}</p><small>Press E to continue.</small></article></div>}
  {whisper&&<div className="whisper-subtitle garden-whisper"><span>“The picture is not missing. I was looking away.”</span></div>}
  {journal&&<div className="journal-overlay garden-journal"><article className="journal-card"><header><div><p className="eyebrow">LOST · FIELD NOTES</p><h2>Memory journal</h2></div><span>{fragments.length}/3 glass pieces</span></header>{readLegacy('lost-journal-v1').length>0&&<section><h3>The Station</h3><p>{readLegacy('lost-journal-v1').map(x=>x.replaceAll('-',' ')).join(' · ')}</p></section>}{progress.houseClues.length>0&&<section><h3>The Abandoned House · {path==='coherent'?'Coherent memory':'Fragmented memory'}</h3><p>{progress.houseClues.map(x=>x.replaceAll('-',' ')).join(' · ')}</p></section>}{progress.cityClues.length>0&&<section><h3>The Endless City</h3><p>{progress.cityClues.map(x=>x.replaceAll('-',' ')).join(' · ')}</p></section>}{fragments.map(id=><section key={id}><h3>{FRAGMENT_COPY[id].title}</h3><p>{path==='coherent'?FRAGMENT_COPY[id].coherent:FRAGMENT_COPY[id].fragmented}</p></section>)}{progress.gardenClues.map(id=>{const item=GARDEN_CLUES[id];return item?<section key={id}><h3>{item.title}</h3><p>{item.text}</p></section>:null})}{fragments.length===0&&<p className="journal-empty">The pages are blank. Follow the pale stones.</p>}<small>J · CLOSE JOURNAL</small></article></div>}
  {puzzleOpen&&<div className="garden-puzzle-overlay"><article className="garden-puzzle-card"><p className="eyebrow">THREE GLASS MEMORIES</p><h2>Connect what the garden kept.</h2><p>{path==='coherent'?'A place was drawn. A family gathered there. A paper boat carried the afternoon forward. Put those memories in that order.':'The boat points back to the drawing; the house in the drawing leads to the family photograph. The pond gave the missing image back.'}</p><ol>{order.map((id,index)=><li key={id}><div className="glass-thumb"/><div><b>{FRAGMENT_COPY[id].title}</b><small>{index+1} · MEMORY</small></div><div className="garden-order-buttons"><button disabled={!index} aria-label="Move memory earlier" onClick={()=>moveFragment(index,-1)}>↑</button><button disabled={index===order.length-1} aria-label="Move memory later" onClick={()=>moveFragment(index,1)}>↓</button></div></li>)}</ol>{feedback&&<p className="garden-feedback">{feedback}</p>}<footer><button className="secondary-button" onClick={()=>{setPuzzleOpen(false);setPaused(true)}}>Close</button><button className="primary-button" onClick={solvePuzzle}>Join the memories</button></footer></article></div>}
  {finalReady&&<div className="garden-next"><p className="eyebrow">CHAPTER FOUR · COMPLETE</p><h2>The branches make room for a door.</h2><p>The memories do not explain everything. They are no longer alone.</p><small>The next room is prepared for the final chapter.</small><button className="primary-button" onClick={onAdvance}>Enter the Final Room</button></div>}
  {locked&&<span className="mute-chip">{muted?'SOUND MUTED':'M · MUTE'}</span>}
  <SceneTransition active={transitioning} destination="The Final Room" onComplete={onTransition}/>
 </div>
}
function GardenAudioMixer({enabled,position,onMix}:{enabled:boolean;position:[number,number,number];onMix:(level:number)=>void}){
 const {camera}=useThree(),point=useMemo(()=>new THREE.Vector3(...position),[position[0],position[1],position[2]]),last=useRef(new THREE.Vector3()),elapsed=useRef(0),init=useRef(false)
 useFrame((_,dt)=>{if(!init.current){last.current.copy(camera.position);init.current=true}const still=last.current.distanceToSquared(camera.position)<.0007,near=point.distanceTo(camera.position)<2.3;last.current.copy(camera.position);if(enabled&&still&&near)elapsed.current=Math.min(5,elapsed.current+dt);else elapsed.current=Math.max(0,elapsed.current-dt*1.7);onMix(.22-.18*(elapsed.current/5))})
 return null
}
function GardenTreeModel({awakened}:{awakened:boolean}){return <group position={[0,1.2,0]}><mesh position={[0,1.4,0]} castShadow><cylinderGeometry args={[.25,.46,3,8]}/><meshStandardMaterial color="#635845"/></mesh><mesh position={[0,3.8,0]}><icosahedronGeometry args={[1.35,1]}/><meshStandardMaterial color={awakened?'#a4aa8e':'#74816b'} emissive={awakened?'#d4b777':'#000'} emissiveIntensity={awakened?.7:0}/></mesh>{awakened&&<mesh position={[0,3.8,.65]}><sphereGeometry args={[.18,12,10]}/><meshStandardMaterial color="#ffe2a3" emissive="#f5c970" emissiveIntensity={2.5}/></mesh>}</group>}

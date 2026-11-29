import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

/** Fires once after the camera remains still inside a quiet radius; movement resets elapsed time. */
export function StillnessTrigger({ position, radius = 2, seconds = 5, enabled, onTrigger }: {
  position: [number,number,number]; radius?: number; seconds?: number; enabled: boolean; onTrigger: () => void
}) {
  const {camera}=useThree()
  const point=useMemo(()=>new THREE.Vector3(...position),[position[0],position[1],position[2]])
  const last=useRef(new THREE.Vector3()), initialized=useRef(false), elapsed=useRef(0), fired=useRef(false)
  useFrame((_,delta)=>{
    const horizontalDistance=Math.hypot(camera.position.x-point.x,camera.position.z-point.z)
    if(!initialized.current){last.current.copy(camera.position);initialized.current=true}
    const moved=Math.hypot(camera.position.x-last.current.x,camera.position.z-last.current.z)>.025
    last.current.copy(camera.position)
    if(!enabled||fired.current||horizontalDistance>radius||moved){elapsed.current=0;return}
    elapsed.current+=Math.min(delta,.05)
    if(elapsed.current>=seconds){fired.current=true;onTrigger()}
  })
  return null
}

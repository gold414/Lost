import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export type InteractionInfo = { id: string; label: string; position: readonly [number, number, number]; radius?: number }
type Registered = InteractionInfo & { point: THREE.Vector3 }
type Registry = { register: (item: InteractionInfo) => () => void }
const InteractionContext = createContext<Registry | null>(null)

export function InteractionRoot({ children, enabled, onActive, onInteract }: {
  children: ReactNode; enabled: boolean; onActive: (item: InteractionInfo | null) => void; onInteract: (id: string) => void
}) {
  const { camera } = useThree()
  const entries = useRef(new Map<string, Registered>())
  const active = useRef<Registered | null>(null)
  const callbacks = useRef({ enabled, onActive, onInteract })
  callbacks.current = { enabled, onActive, onInteract }
  const register = useCallback((item: InteractionInfo) => {
    const registered = { ...item, point: new THREE.Vector3(...item.position) }
    entries.current.set(item.id, registered)
    return () => { entries.current.delete(item.id); if (active.current?.id === item.id) { active.current = null; callbacks.current.onActive(null) } }
  }, [])
  const registry = useMemo(() => ({ register }), [register])
  useFrame(() => {
    let closest: Registered | null = null, closestDistance = Infinity
    if (callbacks.current.enabled) for (const item of entries.current.values()) {
      const distance = camera.position.distanceTo(item.point)
      if (distance < (item.radius ?? 2.8) && distance < closestDistance) { closest = item; closestDistance = distance }
    }
    if (active.current?.id !== closest?.id) { active.current = closest; callbacks.current.onActive(closest) }
  })
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code !== 'KeyE' || event.repeat || !callbacks.current.enabled || !active.current || !document.pointerLockElement) return
      callbacks.current.onInteract(active.current.id)
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [])
  return <InteractionContext.Provider value={registry}>{children}</InteractionContext.Provider>
}

export function Interactable({ id, label, position, radius, children }: InteractionInfo & { children?: ReactNode }) {
  const registry = useContext(InteractionContext)
  useEffect(() => registry?.register({ id, label, position, radius }), [registry, id, label, position[0], position[1], position[2], radius])
  return <group position={position as [number, number, number]}>{children}</group>
}

export function InteractionPoint({ id, label, position, radius }: InteractionInfo) {
  const registry = useContext(InteractionContext)
  useEffect(() => registry?.register({ id, label, position, radius }), [registry, id, label, position[0], position[1], position[2], radius])
  return null
}

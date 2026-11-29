import { useEffect } from 'react'
export function SceneTransition({ active, destination, onComplete }: { active: boolean; destination: string; onComplete: () => void }) {
  useEffect(()=>{if(!active)return;const timer=window.setTimeout(onComplete,1100);return()=>window.clearTimeout(timer)},[active,onComplete])
  return <div className={'scene-transition'+(active?' is-active':'')} aria-hidden={!active}><span className="eyebrow">A WAY FORWARD</span><p>{destination}</p></div>
}

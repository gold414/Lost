type SoundType = 'wind' | 'rail' | 'step' | 'house' | 'whisper' | 'memory' | 'wood-step' | 'city' | 'crowd' | 'garden' | 'leaves' | 'birds' | 'water' | 'music-box'
const urls=new Map<SoundType,string>()

export const AUDIO_PREFERENCES_KEY='lost-audio-v1'
export type AudioPreferences={muted:boolean;volume:number}
export type AudioStorage=Pick<Storage,'getItem'|'setItem'>
export function readAudioPreferences(storage:AudioStorage=localStorage):AudioPreferences{
  try{const saved=JSON.parse(storage.getItem(AUDIO_PREFERENCES_KEY)||'null');return{muted:saved?.muted===true,volume:Number.isFinite(saved?.volume)?Math.max(0,Math.min(1,saved.volume)):.34}}catch{return{muted:false,volume:.34}}
}
export function writeAudioPreferences(patch:Partial<AudioPreferences>,storage:AudioStorage=localStorage){try{const next={...readAudioPreferences(storage),...patch};storage.setItem(AUDIO_PREFERENCES_KEY,JSON.stringify({muted:next.muted===true,volume:Number.isFinite(next.volume)?Math.max(0,Math.min(1,next.volume)):.34}))}catch{/* Audio preferences are optional; keep the active session responsive. */}}

/** Original synthesized ambience and footstep wavs; no third-party recordings. */
export function proceduralSound(type: SoundType) {
  const cached=urls.get(type);if(cached)return cached
  const rate=11025,seconds=type==='step'?.22:type==='wood-step'?.3:type==='memory'?1.8:type==='whisper'?2.6:type==='crowd'?3:type==='music-box'?8:4,samples=Math.floor(rate*seconds),buffer=new ArrayBuffer(44+samples*2),view=new DataView(buffer)
  const tag=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i))}
  tag(0,'RIFF');view.setUint32(4,36+samples*2,true);tag(8,'WAVE');tag(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,samples*2,true)
  let seed=type==='wind'?13579:type==='rail'?24681:4567,filtered=0
  for(let i=0;i<samples;i++){
    const t=i/rate;seed=(seed*16807)%2147483647;const noise=seed/2147483647*2-1;let value=0
    if(type==='wind'){filtered=filtered*.985+noise*.015;value=filtered*.75*Math.sin(t*Math.PI*.5+.4)+Math.sin(2*Math.PI*52*t)*.12}
    else if(type==='house'){filtered=filtered*.99+noise*.01;value=filtered*.48+Math.sin(2*Math.PI*44*t)*.12+Math.sin(2*Math.PI*62*t)*.06}
    else if(type==='rail')value=Math.sin(2*Math.PI*54*t)*.34+Math.sin(2*Math.PI*57*t)*.28+Math.sin(2*Math.PI*111*t)*.08+noise*.025
    else if(type==='memory'){const fade=Math.pow(Math.max(0,1-t/seconds),1.8);value=(Math.sin(2*Math.PI*392*t)*.42+Math.sin(2*Math.PI*523*t)*.2)*fade}
    else if(type==='whisper'){filtered=filtered*.91+noise*.09;const envelope=Math.sin(Math.PI*t/seconds);value=(filtered*.48+Math.sin(2*Math.PI*(182+18*Math.sin(t*2))*t)*.08)*Math.max(0,envelope)}
    else if(type==='city'){filtered=filtered*.97+noise*.03;value=filtered*.35+Math.sin(2*Math.PI*38*t)*.12+Math.sin(2*Math.PI*61*t)*.08+Math.sin(2*Math.PI*(130+8*Math.sin(t*.6))*t)*.025}
    else if(type==='crowd'){filtered=filtered*.82+noise*.18;value=(filtered*.2+Math.sin(2*Math.PI*(240+35*Math.sin(t*1.6))*t)*.04)*(.55+.45*Math.sin(t*2.1))}
    else if(type==='garden'){filtered=filtered*.99+noise*.01;value=filtered*.42+Math.sin(2*Math.PI*48*t)*.08+Math.sin(2*Math.PI*73*t)*.05}
    else if(type==='leaves'){filtered=filtered*.94+noise*.06;value=filtered*.42*Math.sin(t*1.3+1)+Math.sin(2*Math.PI*220*t)*.018}
    else if(type==='birds'){const pulse=Math.pow(Math.max(0,Math.sin(2*Math.PI*t*.7)),8);value=(Math.sin(2*Math.PI*(1450+110*Math.sin(t*8))*t)*.24+Math.sin(2*Math.PI*1930*t)*.08)*pulse}
    else if(type==='water'){filtered=filtered*.97+noise*.03;value=filtered*.43+Math.sin(2*Math.PI*330*t)*.013+Math.sin(2*Math.PI*458*t)*.009}
    else if(type==='music-box'){const notes=[392,523.25,587.33,523.25,440,392,329.63,392],slot=Math.floor(t)%notes.length,phase=t%1,envelope=Math.exp(-phase*3.4);value=(Math.sin(2*Math.PI*notes[slot]*t)*.22+Math.sin(2*Math.PI*notes[slot]*2.003*t)*.035)*envelope+Math.sin(2*Math.PI*notes[(slot+7)%notes.length]*(t-.08))*.022*Math.exp(-Math.max(0,phase-.08)*4)}
    else if(type==='wood-step'){const envelope=Math.pow(1-t/seconds,5);value=(Math.sin(2*Math.PI*68*t)*.45+Math.sin(2*Math.PI*240*t)*.16+noise*.25)*envelope}
    else value=(Math.sin(2*Math.PI*72*t)*.62+noise*.34)*Math.pow(1-t/seconds,5)
    if(type!=='step'&&type!=='wood-step'&&type!=='memory'&&type!=='whisper')value*=Math.max(0,Math.min(1,t*12,(seconds-t)*12))
    view.setInt16(44+i*2,Math.max(-1,Math.min(1,value))*24000,true)
  }
  const bytes=new Uint8Array(buffer);let binary=''
  for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,Math.min(i+0x8000,bytes.length)))
  const url='data:audio/wav;base64,'+btoa(binary);urls.set(type,url);return url
}

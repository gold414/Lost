import * as THREE from 'three'
export type Surface = 'concrete' | 'brick' | 'rust' | 'wood' | 'wallpaper'
const cache = new Map<Surface, THREE.CanvasTexture>()

/** Original procedural tiling surfaces used until authored PBR assets are added. */
export function surfaceTexture(surface: Surface) {
  const old = cache.get(surface)
  if (old) return old
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')!
  const base: Record<Surface,string> = { concrete:'#596168', brick:'#5f4b45', rust:'#343737', wood:'#51402f', wallpaper:'#8c816f' }
  c.fillStyle=base[surface]; c.fillRect(0,0,256,256)
  let seed=surface.length*109
  const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
  if(surface==='brick'){
    c.fillStyle='#82776c'
    for(let y=0;y<256;y+=34){c.fillRect(0,y,256,4);const offset=(Math.floor(y/34)%2)*32
      for(let x=-32+offset;x<256;x+=64){c.fillRect(x,y,4,34);const r=78+Math.floor(random()*42),g=46+Math.floor(random()*26),b=38+Math.floor(random()*22);c.fillStyle='rgb('+r+','+g+','+b+')';c.fillRect(x+5,y+5,54,25);c.fillStyle='#82776c'}
    }
  }
  if(surface==='wood'){
    for(let i=0;i<16;i++){const y=i*17+random()*6;c.strokeStyle=i%2?'#30281f':'#9a7651';c.globalAlpha=.22+random()*.2;c.lineWidth=1+random()*3;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(70,y-5,170,y+7,256,y+1);c.stroke()}
    c.globalAlpha=.3;c.strokeStyle='#231f1a';c.lineWidth=2
    for(const x of [12,244]){c.beginPath();c.arc(x,128,7,0,Math.PI*2);c.stroke()}
  }
  if(surface==='rust'){
    for(let i=0;i<70;i++){c.globalAlpha=.18+random()*.45;c.fillStyle=random()>.5?'#a0522d':'#78604b';const x=random()*256,y=random()*256;c.fillRect(x,y,2+random()*18,1+random()*4)}
    c.globalAlpha=.35;c.strokeStyle='#985333'
    for(let i=0;i<12;i++){const x=random()*256;c.beginPath();c.moveTo(x,0);c.lineTo(x+random()*10,256);c.stroke()}
  }
  if(surface==='wallpaper'){
    c.globalAlpha=.3;c.strokeStyle='#c3b18d';c.lineWidth=2
    for(let x=16;x<256;x+=32){c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x-10,55,x+10,85,x,128);c.bezierCurveTo(x-10,175,x+10,205,x,256);c.stroke()}
    c.fillStyle='#d1bd91';c.globalAlpha=.22
    for(let y=18;y<256;y+=52)for(let x=16;x<256;x+=32){c.beginPath();c.ellipse(x,y,4,9,0,0,Math.PI*2);c.fill()}
    c.globalAlpha=.14;c.fillStyle='#332d29';c.fillRect(0,0,256,6);c.fillRect(0,250,256,6)
  }
  const pixels=c.getImageData(0,0,256,256)
  for(let i=0;i<pixels.data.length;i+=4){const n=(random()-.5)*(surface==='brick'?24:34);pixels.data[i]=Math.max(0,Math.min(255,pixels.data[i]+n));pixels.data[i+1]=Math.max(0,Math.min(255,pixels.data[i+1]+n));pixels.data[i+2]=Math.max(0,Math.min(255,pixels.data[i+2]+n))}
  c.putImageData(pixels,0,0)
  if(surface==='concrete'){c.globalAlpha=.32;c.strokeStyle='#282c30';c.lineWidth=2;c.beginPath();c.moveTo(37,18);c.lineTo(43,63);c.lineTo(35,86);c.lineTo(53,119);c.stroke();c.globalAlpha=.12;c.fillStyle='#171c22';c.fillRect(0,14,256,5);c.fillRect(0,247,256,9)}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4
  const repeats:Record<Surface,[number,number]>={concrete:[8,16],brick:[8,4],rust:[4,10],wood:[6,18],wallpaper:[10,5]}
  texture.repeat.set(...repeats[surface])
  cache.set(surface,texture);return texture
}

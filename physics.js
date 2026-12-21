export const hz = 240
export const radius = .026
export const start = {x:.125,y:0,vx:0,vy:0}
const dt = 1/hz

// A preloaded spring or a motorised flipper absorbs most of the rolling
// velocity. Its normal impulse depends on compression or on tip speed.
function impulse(p,speed) {
  const gain = p.kind==='spring' ? 12*p.compression : .13*p.omega
  const power = gain + .035*speed
  return [power*Math.cos(p.angle), -power*Math.sin(p.angle)]
}

// Each one-way rail describes the path of the ball centre. y grows downward.
export function run(parts,input=start,record=true) {
  let {x,y,vx,vy} = input
  let rolling=false, index=0, time=0
  const down=!!parts.at(-1).down
  const frames=[], hits=[]
  for (;time<4*hz;time++) {
    if(record) frames.push({x,y,index,rolling})
    if(x>=1 || y>=1 || x<0 || y<0) break
    const p=parts[index]
    const slope=p ? (p.y-p.height)/(p.x-p.left) : 0
    if(rolling) {
      vx+=8*dt*slope/(1+slope*slope)*5/7
      x+=vx*dt
      y=p.height+(x-p.left)*slope
      vy=vx*slope
      if(x>=p.x) {
        x=p.x
        y=p.y
        rolling=false
        const speed=Math.hypot(vx,vy)
        if(p.stop) vx=0
        else if(p.kind) [vx,vy]=impulse(p,speed)
        hits.push({time,speed})
        index++
      }
    } else {
      const gap=p && y-p.height-(x-p.left)*slope
      x+=vx*dt
      y+=vy*dt+4*dt*dt
      vy+=8*dt
      // Interpolate the boundary crossing instead of carrying step overshoot.
      if(x>=1 || y>=1) {
        const back=Math.max(x>=1?(x-1)/vx:0,y>=1?(y-1)/(vy-4*dt):0)
        x-=vx*back
        y-=(vy-4*dt)*back
        vy-=8*back
        if(x>1-1e-9) x=1
        if(y>1-1e-9) y=1
      }
      if(p && x>=p.left && x<=p.x && gap<=0 && y>=p.height+(x-p.left)*slope) {
        y=p.height+(x-p.left)*slope
        vx=(vx+vy*slope)/(1+slope*slope)
        vy=vx*slope
        rolling=true
      }
    }
  }
  const ok=index===parts.length && (down ?
    y>=1 && Math.abs(x-.875)<.04 && vx===0 && vy>0 :
    x>=1 && Math.abs(y-.32)<=.07 &&
    vx>=.32 && vx<=.8 && vy>=.25 && vy<1.25)
  return {frames,hits,ok,down,x,y,vx,vy,time}
}

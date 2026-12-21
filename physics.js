import {effect,onDevice,flightTime,hz,SPLIT,BELT,RANDOM} from './devices.js?v=484c9767cc0d'
export {hz}
export const radius=.026
export const start={x:.125,y:0,vx:0,vy:0,mass:1}
const dt=1/hz

// Sampled gravity plus one-way contact surfaces in a right-facing cell.
export function run(parts,input=start,record=true,choice=2) {
  let {x,y,vx,vy,mass=1}=input
  let spin=input.spin??0, phase=0
  let rolling=false,index=0,time=0,split=null,miss=null,energy=0
  const loads=[0,0,0]
  const up=!!parts.at(-1).up
  const down=!!parts.at(-1).down
  const frames=[],hits=[]
  // A guided return along the edge joins vertical ports on the same
  // side of two consecutive mechanisms without teleporting the ball.
  if(parts[0].cross) {
    const n=Math.round(hz*.32)
    if(record) for(let k=0;k<n;k++) {
      const t=k/n
      frames.push({x:x+(1-2*x)*(.5+.5*Math.cos(Math.PI*t)),
        y:y+(y>.5?-1:1)*.058*Math.sin(Math.PI*t),mass,phase:6*t})
    }
    time=n
  }
  for(;time<4*hz;time++) {
    phase+=spin*dt*14
    if(record) frames.push({x,y,mass,phase})
    if(x>=1 || (y>=1 && (vy>=0)) || x<0 || y<0) break
    const p=parts[index]
    const slope=p && !p.initial ? (p.y-p.height)/(p.x-p.left) : 0
    if(rolling) {
      spin+=.045*(Math.min(vx,1)-spin)
      vx+=8*dt*slope/(1+slope*slope)*5/7
      x+=vx*dt
      y=p.height+(x-p.left)*slope
      vy=vx*slope
      if(x>=p.x) {
        x=p.x
        y=p.y
        rolling=false
        if(p.stop) vx=0
        else if(p.motor) {
          const work=.5*mass*Math.max(0,p.u**2+p.v**2-vx**2-vy**2)
          loads[index]+=work
          energy+=work
          vx=p.u
          vy=-p.v
        }
        hits.push({time})
        index++
      }
      continue
    }
    const oldY=y
    const gap=p && !p.initial && y-p.height-(x-p.left)*slope
    // Side force from rotation, integrated only during free flight. A
    // regulated outlet captures the ball and launches at the set velocity.
    if(p) vx+=.085*spin*vy*dt/mass
    x+=vx*dt
    y+=vy*dt+4*dt*dt
    vy+=8*dt
    if(up && y<0 && vy<0 && index===parts.length) {
      y=-1e-8
    }
    if(x>=1 || y>=1) {
      const back=Math.max(x>=1?(x-1)/vx:0,y>=1?(y-1)/(vy-4*dt):0)
      x-=vx*back
      y-=(vy-4*dt)*back
      vy-=8*back
      if(x>1-1e-9) x=1
      if(y>1-1e-9) y=1
    }
    if(!p) continue
    if(p.initial) {
      if(oldY>p.y || y<p.y || vy<=0) continue
      if(Math.abs(x-p.x)>.15) {miss=x-p.x;continue}
      const e=effect(p.kind,mass,choice)
      const entry=x-p.x
      loads[index]+=.5*mass*vy**2
      energy+=.5*mass*vy**2
      const incoming=mass
      spin=Math.tanh(spin*.53+entry*5+vx*.63-vy*.13)
      mass=e.mass
      const u=p.drive || .5
      if(p.kind===BELT) e.ticks=Math.round((e.dx-entry)/u*hz)
      if(p.kind===SPLIT) split={time,x,y:p.y,vx:.5,vy:.35,mass}
      if(record) for(let k=0;k<e.ticks;k++) {
        const a=onDevice(p.kind,e,entry,k/e.ticks)
        frames.push({x:p.x+a.x,y:p.y+a.y,phase:phase+8*k/e.ticks,mass:k<e.ticks/2?incoming:mass,turn:a.turn})
      }
      time+=e.ticks
      hits.push({time,held:e.ticks,choice})
      x=p.x+e.dx
      y=p.y+e.dy
      vy=e.vy
      vx=u
      if(p.kind===RANDOM && p.target) {
        const {dx,dy}=p.target
        vx=dx/flightTime(dy,vy)*p.factor
      }
      index++
    } else {
      if(oldY<=p.height && y>=p.height) miss=x-p.left
      if(x>=p.left && x<=p.x && gap<=0 && y>=p.height+(x-p.left)*slope) {
        spin=Math.tanh(.71*spin+(vx+vy*slope)*.45)
        const impact=.5*mass*(vy-vx*slope)**2/(1+slope*slope)
        loads[index]+=impact
        energy+=impact
        y=p.height+(x-p.left)*slope
        vx=(vx+vy*slope)/(1+slope*slope)
        vy=vx*slope
        rolling=true
        miss=null
      }
    }
  }
  const ok=index===parts.length && (up ?
    y<0 && Math.abs(x-.875)<.04 && vy< -2.95 && vy> -3.68 : down ?
    y>=1 && Math.abs(x-.875)<.04 && vx===0 && vy>0 :
    x>=1 && Math.abs(y-.32)<=.07 &&
    vx>=.32 && vx<=.8 && vy>=.25 && vy<1.25)
  return {frames,hits,ok,down,x,y,vx,vy,mass,spin,time,split,miss,energy,loads,up}
}

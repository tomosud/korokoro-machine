import {run,start} from './physics.js?v=6342de0037f0'

export function random(seed) {
  let s=seed>>>0
  return () => {
    s=(Math.imul(s,1664525)+1013904223)>>>0
    return s/4294967296
  }
}

function layout(rng,down) {
  const n=rng()<.5 ? 2 : 3
  return Array.from({length:n},(_,i)=>{
    const left=i===0 ? .015 : i/n-.025
    const x=i===n-1 ? .745+.1*rng() : (i+.68+.08*rng())/n
    const height=i===0 ? .475 : .34+.25*rng()
    const y=i===0 ? .52+.05*rng() : i===n-1 ? .57+.12*rng() : height+.07+.075*rng()
    if(down && i===n-1) return {left,x:.85+.05*rng(),height:Math.min(height,y-.06),y,down}
    return {left,x,height:Math.min(height,y-.06),y}
  })
}

// Use the actual incoming speed at a failed transfer to size a new actuator.
function aim(parts,i,speed,rng,precise) {
  const p=parts[i], next=parts[i+1]
  if(p.down) return {...p,stop:true}
  const x=next ? next.left+.45*(next.x-next.left) : 1
  const y=next ? next.height+.45*(next.y-next.height) : .32
  const t=next ? .335+.105*rng() : .36+.02*rng()
  const u=(x-p.x)/t, v=(p.y-y)/t+4*t
  const gain=Math.hypot(u,v)-.035*speed
  const power=gain*(precise ? 1 : .68+.62*rng())
  const kind=p.kind || (rng()<.5?'spring':'paddle')
  return {...p,kind,angle:Math.atan2(v,u),compression:power/12,omega:power/.13}
}

function score(r) {
  return r.hits.length*5 + r.x - Math.abs(r.y-.32) + (r.ok?10:0)
}

export function transfer(r) {
  if(r.down) return {x:1-r.x,y:0,vx:-r.vx,vy:r.vy}
  return {x:0,y:r.y,vx:r.vx,vy:r.vy}
}

export function search(rng,previous,down) {
  const samples=previous?.results.filter(r=>r.ok)
  const inputs=samples ? Array.from({length:20},(_,i)=>{
    const input=transfer(samples[i%samples.length])
    if(i) {
      input[previous.trial.down?'x':'y']+=(rng()-.5)*.008
      input.vx+=(rng()-.5)*.012
      input.vy+=(rng()-.5)*.012
    }
    return input
  }) : initialInputs(rng)
  return solve(rng,inputs,down)
}

function initialInputs(rng) {
  return Array.from({length:20},(_,i)=>i===0 ? start : ({
    ...start, x:start.x+(rng()-.5)*.05,vx:(rng()-.5)*.06
  }))
}

function solve(rng,inputs,down) {
  let parts=layout(rng,down), best=null
  const attempts=[]
  for(let step=0;step<12;step++) {
    // A wide pair of catchers provides a bounded recovery path.
    if(step===8) {
      parts=[
        {left:.015,x:.31,height:.475,y:.56},
        {left:.46,x:down ? .875 : .8,height:.42,y:.61,down}
      ]
    }
    const trial=run(parts,inputs[0])
    const results=inputs.map(input=>run(parts,input,false))
    const wins=results.filter(r=>r.ok).length
    const attempt={parts,trial,wins,results}
    attempts.push(attempt)
    if(wins>=18 && trial.ok) return attempts
    if(!best || score(trial)>score(best.trial)) best=attempt
    // Repair the earliest missed catch, not merely the last launch.
    const reached=Math.min(...best.results.map(r=>r.hits.length))
    const i=step>=8 ? step-8 : Math.max(0,reached-1)
    if(step>=8) best=attempt
    if(i>=best.parts.length || !best.trial.hits[i]) break
    parts=best.parts.slice()
    const retries=attempts.filter(a=>a.trial.hits.length===i+1).length
    parts[i]=aim(parts,i,best.trial.hits[i].speed,rng,retries>=2 || step>=8)
  }
  throw new Error('探索上限に到達')
}

import {devices,tune} from './devices.js?v=503ac26a71bd'
import {run,start} from './physics.js?v=50c342400f4a'

export function random(seed) {
  let s=seed>>>0
  return () => {
    s=(Math.imul(s,1664525)+1013904223)>>>0
    return s/4294967296
  }
}

const pick=rng=>Math.floor(rng()*devices.length)

function starter(rng,kind=pick(rng)) {
  const x=.35+.35*rng(), y=.21+.53*rng()
  const left=Math.max(.27,x-.12-.07*rng())
  return {x,y,left,height:y-.035-.055*rng(),kind,initial:true,
    angle:1.1,setting:tune(kind,1,.7)}
}

// Shuffle each set so even small boards show a wide range of devices.
export function initialBoard(rng,total) {
  const bag=[]
  return Array.from({length:total},()=>{
    if(!bag.length) bag.push(...devices.keys())
    return starter(rng,bag.splice(Math.floor(rng()*bag.length),1)[0])
  })
}

function layout(rng,down,initial) {
  const x=down ? .85+.05*rng() : .81+.045*rng()
  const y=.57+.12*rng()
  return [
    {left:.015,x:.235+.015*rng(),height:.475,y:.52+.05*rng()},
    initial,
    {left:Math.max(initial.x+.025,x-.21),x,y,height:y-.065-.12*rng(),down}
  ]
}

// Use the actual incoming speed at a failed transfer to size a new actuator.
function aim(parts,i,speed,rng,precise) {
  const p=parts[i], next=parts[i+1]
  if(p.down) return {...p,stop:true}
  const x=next ? next.left+.45*(next.x-next.left) : 1
  const y=next ? next.height+.45*(next.y-next.height) : .32
  const t=next ? .365+.055*rng() : .36+.02*rng()
  const u=(x-p.x)/t, v=(p.y-y)/t+4*t
  const power=Math.hypot(u,v)*(precise ? 1 : .68+.62*rng())
  const kind=p.kind ?? pick(rng)
  return {...p,kind,angle:Math.atan2(v,u),setting:tune(kind,speed,power)}
}

function score(r) {
  return r.hits.length*5 + r.x - Math.abs(r.y-.32) + (r.ok?10:0)
}

export function transfer(r) {
  if(r.down) return {x:1-r.x,y:0,vx:-r.vx,vy:r.vy}
  return {x:0,y:r.y,vx:r.vx,vy:r.vy}
}

export function search(rng,previous,down=false,initial=starter(rng)) {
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
  return solve(rng,inputs,down,initial)
}

function initialInputs(rng) {
  return Array.from({length:20},(_,i)=>i===0 ? start : ({
    ...start, x:start.x+(rng()-.5)*.05,vx:(rng()-.5)*.06
  }))
}

function solve(rng,inputs,down,initial) {
  let parts=down ? [{...initial,down}] : [initial]
  let best=null
  const attempts=[]
  for(let step=0;step<12;step++) {
    // Try the original device alone, then fit an approach and an exit to it.
    if(step===1 || step===8) parts=layout(rng,down,initial)
    const trial=run(parts,inputs[0])
    const results=inputs.map(input=>run(parts,input,false))
    const wins=results.filter(r=>r.ok).length
    const attempt={parts,trial,wins,results}
    attempts.push(attempt)
    if(step===0) continue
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

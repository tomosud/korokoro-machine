import {bag,effect,flightTime,RANDOM} from './devices.js?v=484c9767cc0d'
import {run,start} from './physics.js?v=87e3f3e57b21'

export function random(seed) {
  let s=seed>>>0
  return () => ((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
}

export function starter(rng,kind=bag[Math.floor(rng()*bag.length)]) {
  const x=.415+.12*rng()
  const y=kind===RANDOM ? .43+.095*rng() : .285+.23*rng()
  return {x,y,kind,initial:true}
}

export function transfer(r) {
  if(r.up) return {x:1-r.x,y:1,vx:-r.vx,vy:r.vy,mass:r.mass,spin:-r.spin}
  return r.down ? {x:1-r.x,y:0,vx:-r.vx,vy:r.vy,mass:r.mass,spin:r.down?-r.spin:r.spin}
    : {x:0,y:r.y,vx:r.vx,vy:r.vy,mass:r.mass,spin:r.down?-r.spin:r.spin}
}

function sample(rng,previous) {
  const samples=previous?.results.filter(r=>r.ok)
  return Array.from({length:20},(_,i)=>{
    if(!samples) return i ? {...start,x:start.x+(rng()-.5)*.05,vx:(rng()-.5)*.06} : start
    const input=transfer(samples[i%samples.length])
    if(i) {
      input[(previous.trial.down || previous.trial.up)?'x':'y']+=(rng()-.5)*.008
      input.vx+=(rng()-.5)*.012
      input.vy+=(rng()-.5)*.012
    }
    return input
  })
}

// Keep an elite for each mechanism and arc class, plus a small replay buffer
// of the actual part failures that lost balls during live operation.
export class Memory {
  elites=new Map()
  shocks=[]
  remember(shock,part=0) {
    // Survivors selected before this failure have no evidence for the new
    // impact. Retain their genes, discount their untested durability bonus.
    for(const elite of this.elites.values()) elite.reward=Math.max(100,elite.reward-12)
    this.shocks.push({shock,part})
    if(this.shocks.length>6) this.shocks.shift()
  }
  learn(kind,candidate) {
    const key=kind+':'+candidate.lane
    const old=this.elites.get(key)
    if(!old || candidate.reward>old.reward) {
      const {genes,reward}=candidate
      this.elites.set(key,{genes,reward})
    }
  }
}

export function deflect(parts,shock,part=0) {
  if(part===1) {
    const [first,p,last]=parts
    return [first,{...p,broken:true,drive:p.drive*.34,factor:p.factor*.34},last]
  }
  if(part===2) {
    const [first,p,last]=parts
    return [first,p,{...last,broken:true,stop:false,v:last.v*.16}]
  }
  const [first,...rest]=parts
  const loss=shock*(1-first.brace*.73)
  return [{...first,u:first.u*(1-loss),v:first.v*(1-loss*.61),bent:loss},...rest]
}

function assemble(p,down,mass,g) {
  const first={cross:p.cross,x:.247,y:.56,left:.015,height:.475,motor:'paddle',brace:g.brace}
  const up=p.vertical===-1
  const last={x:down || up ? .875:.832,y:.766,height:.62,left:.65,down,up,
    stop:down,motor:down?null:'spring',u:up?0:.168/.406,v:up?4.79:(.766-.32)/.406+4*.406}
  first.u=(p.x+g.aim-first.x)/g.t
  first.v=(first.y-p.y)/g.t+4*g.t
  const e=effect(p.kind,mass)
  const targetX=.765, targetY=last.height+(last.y-last.height)*(targetX-last.left)/(last.x-last.left)
  const dx=targetX-p.x-e.dx,dy=targetY-p.y-e.dy
  const drive=g.speed*dx/flightTime(dy,e.vy)
  return [first,{...p,drive,target:{dx,dy},factor:g.speed},last]
}

function evaluate(parts,inputs,choice) {
  const trial=run(parts,inputs[0],true,choice)
  const results=inputs.map((input,i)=>run(parts,i?{...input,spin:(i%5-2)/2}:input,false,(choice+i)%5))
  const wins=results.filter(r=>r.ok).length
  return {parts,trial,wins,results}
}

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
function breed(rng,lane,parent,exact) {
  const jitter=scale=>(rng()-.5)*scale
  const t=lane ? .441 : .335
  return {
    t:exact?t:clamp((parent?.t??t)+jitter(.045),t-.035,t+.035),
    aim:exact?-.077:clamp((parent?.aim??-.093)+jitter(parent ? .082:.26),-.198,.061),
    speed:exact?1:clamp((parent?.speed??1)+jitter(parent ? .3:1.36),.38,1.74),
    brace:clamp((parent?.brace??.22)+jitter(.36),0,.84)
  }
}

export function search(rng,previous,down=false,initial=starter(rng),memory=new Memory()) {
  const inputs=sample(rng,previous), kind=initial.kind
  const first=[{...initial,down,up:initial.vertical===-1}]
  const attempts=[evaluate(first,inputs,2)]
  const shocks=memory.shocks.length ? memory.shocks : [{shock:.12},{shock:.26}]
  const local=[]
  // Try inherited designs, mutate, then include a ballistic reference.
  // Display the improvements, while 20-shot batches run off-screen.
  for(let generation=0;generation<3;generation++) {
    const batch=[]
    for(let lane=0;lane<2;lane++) {
      const inherited=memory.elites.get(kind+':'+lane)
      const parent=local[lane]?.genes ?? inherited?.genes
      const genes=breed(rng,lane,parent,generation===2)
      const parts=assemble(initial,down,inputs[0].mass,genes)
      const a=evaluate(parts,inputs,Math.floor(rng()*5))
      const survived=shocks.filter((s,i)=>run(deflect(parts,s.shock,s.part),inputs[0],false,i%5).ok).length
      const progress=a.results.reduce((n,r)=>n+r.hits.length,0)/60
      // Coverage is a one-time gain. A repair only recovers the lost point.
      const covered=Number(a.wins>=18 && a.trial.ok)
      const reward=Math.round(100*covered+45*a.wins/20+30*survived/shocks.length+
        8*progress+12/(1+a.trial.energy/10)+5*(1-genes.brace))
      Object.assign(a,{genes,lane,reward,survived,stress:shocks.length,inherited:!!inherited})
      batch.push(a)
      if(!local[lane] || reward>local[lane].reward) local[lane]=a
    }
    const admissible=a=>a.wins>=18 && a.trial.ok && [0,1,2,3,4].every(k=>
      run(a.parts,{...inputs[0],spin:(k-2)/2},false,k).ok)
    batch.sort((a,b)=>Number(admissible(b))-Number(admissible(a)) || b.reward-a.reward)
    const next=batch[0]
    attempts.push(next)
    if(admissible(next)) {
      for(const a of batch.filter(admissible)) memory.learn(kind,a)
      return attempts
    }
  }
  throw new Error('探索上限に到達')
}

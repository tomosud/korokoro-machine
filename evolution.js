import {cup,railY} from './devices.js?v=6b481b8debc5'

// A design is an ordered train of working parts. Mirroring,
// recoloring or resizing a train never makes it a new design.
const patterns=[]
function enumerate(prefix) {
  if(prefix.length) patterns.push(prefix)
  if(prefix.length<3) for(let k=0;k<6;k++)
    if(!prefix.includes(k)) enumerate([...prefix,k])
}
enumerate([])

export const pairs=kinds=>kinds.slice(1).map((k,i)=>6*kinds[i]+k)
const empty=()=>({n:0,value:0})
function learn(stat,reward) {
  stat.n++
  stat.value+=(reward-stat.value)/Math.min(32,stat.n)
}

// A bandit with shared credit. A new train inherits evidence about its
// ordered pairs even if the complete train has never been tested.
export class Evolution {
  constructor() {
    this.pairs=Array.from({length:36},empty)
    this.designs=new Map()
    this.built=0
    this.trials=0
    this.changes=0
    this.next=24
    this.last=null
  }
  observe(device,success,length) {
    const stat=this.designs.get(device.code)
    const gain=success ? Math.min(6,length):0
    learn(stat,gain)
    for(const i of device.pairs) learn(this.pairs[i],gain)
    this.trials++
  }
  finish(history,length,record) {
    // Only delivered balls get delayed credit. Charge each pair once,
    // even when two neighboring trains share the same parts.
    const reward=Math.min(6,length/Math.max(1,history.length)+(record?1:0))
    for(const i of new Set(history.flatMap(h=>h.pairs))) learn(this.pairs[i],reward)
  }
  rating(kinds) {
    const bonus=Math.log(2+this.trials)
    const estimate=stat=>(stat.n?stat.value:2)+Math.sqrt(2*bonus/(1+stat.n))
    const links=pairs(kinds)
    const shared=links.reduce((sum,i)=>sum+estimate(this.pairs[i]),0)/Math.max(1,links.length)
    return shared+.48*estimate(this.designs.get(kinds.join(''))??empty())
  }
  build(board,s,time,first) {
    const previous=s.device
    const taken=new Set(board.slots.map(a=>a.device?.code))
    const open=patterns.filter(p=>!taken.has(p.join('')) && p.join('')!==s.retired)
    let candidates
    if(!previous) {
      // Start simple. A second copy must grow a different stage.
      candidates=open.filter(p=>p[0]===first)
      const size=Math.min(...candidates.map(p=>p.length))
      candidates=Number.isFinite(size)?candidates.filter(p=>p.length===size):open
    } else {
      // Mutate a subassembly, retaining at least one working part.
      candidates=open.filter(p=>p.length>=2 && p.some(k=>previous.kinds.includes(k)))
    }
    if(!candidates.length) candidates=open
    let kinds,best=-Infinity
    for(const p of candidates) {
      const score=this.rating(p)+.36*p.length+board.rng()*.04
      if(score>best) {best=score;kinds=p}
    }
    const code=kinds.join('')
    if(!this.designs.has(code)) this.designs.set(code,empty())
    const parts=layout(s,kinds,board.rng,++this.built)
    for(const p of parts) p.born=time
    if(previous) {
      this.changes++
      this.last={time,id:s.id,from:previous.kinds,to:kinds}
    }
    s.device={code,kinds,parts,pairs:pairs(kinds),kind:kinds[0],born:time,trim:0,wins:0,attempts:0}
  }
  improve(m) {
    if(m.handoffs<this.next) return
    const board=m.board
    let target,best=-Infinity
    for(const s of board.slots) {
      const d=s.device
      if(!d || s.incoming || m.time-d.born<6 || !d.attempts || m.balls.some(b=>b.ride?.s===s)) continue
      const stat=this.designs.get(d.code)
      if(!stat.n) continue
      const score=(3-d.kinds.length)*1.2-stat.value+Math.min(5,(m.time-d.born)/30)
        +(board.routes.path.includes(s.id) ? .9:0)
      if(score>best) {target=s;best=score}
    }
    if(target) {
      this.build(board,target,m.time)
      this.next=m.handoffs+Math.max(18,Math.floor(m.total*1.25))
    } else this.next=m.handoffs+4
  }
}

// Fold successive working surfaces back under the preceding outlet.
// Vertical scale h implies time scale sqrt(h), preserving gravity.
function layout(s,kinds,rng,serial) {
  let x=s.x,y=s.y
  // Spread the available height between stages. Reusing a retired
  // recipe later produces a different physical drop and rolling time.
  const ratio=(serial*.61803398875)%1
  const height=[0,1,.665,.445][kinds.length]
  const shift=(ratio-.5)*(kinds.length===3 ? .12:.26)
  return kinds.map((kind,i)=>{
    const h=height+(i===0?shift:-shift/(kinds.length-1))
    const hand=i%2 ? -s.hand:s.hand
    const room=hand===1 ? s.col+.98-x:x-s.col-.02
    const back=hand===1 ? x-s.col:s.col+1-x
    const w=i===0 ? .98:Math.min(room/.66,(back-.008)/.21,.62+.39*rng())
    const exit=x+hand*w*cup
    const bottom=y+h*railY(cup,kind)
    const through=i<kinds.length-1
    const part={x,y,w,h,hand,kind,through,exit,bottom,rate:Math.sqrt(h)}
    x=exit
    y+=h*.54
    part.dropTime=Math.sqrt((y-bottom)/4)
    return part
  })
}

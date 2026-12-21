import {Board} from './board.js?v=f64ea61a450a'
import {countActive,choose} from './coverage.js?v=d410a0f46ead'
import {random,aim} from './search.js?v=824590197cee'
import {aperture,advanceFlight} from './physics.js?v=792c0f2052b3'
import {effect,onDevice,forkDelay,SPLIT} from './devices.js?v=6b481b8debc5'

export const interval=1.6
export const blastRadius=1.32
const dt=1/120

// Choose near-square cells only when starting a board. Resizing preserves it.
export function dimensions(width,height) {
  const ratio=width/Math.max(1,height)
  const cols=Math.max(7,Math.min(19,Math.round(Math.sqrt(90*ratio))))
  const rows=Math.round(90/cols)
  return {cols,rows}
}

export class Machine {
  constructor(seed,cols,rows) {
    this.cols=cols
    this.rows=rows
    this.total=cols*rows
    this.scale=this.total>80?1.5:1
    this.interval=interval/this.scale
    this.board=new Board(cols,rows,random(seed))
    this.time=0
    this.accumulator=0
    this.serial=0
    this.onEvent=null
    this.balls=[]
    this.blasts=[]
    this.changes=0
    this.laps=0
    this.longest=0
    this.lastDistance=0
    this.recordAt=-Infinity
    this.distances=[]
    this.clears=0
    this.best=0
    this.lastGoal=-Infinity
    this.lastClear=-Infinity
    this.handoffs=0
    this.misses=0
    this.experience=new Float64Array(6)
    this.lastCatch=null
    this.lastTrial=null
  }
  get lit() {return countActive(this.board.slots,this.time)}
  spawn() {
    const s=this.board.slots[this.board.start]
    const phase=++this.serial*8.4
    this.balls.push({x:s.x,y:0,vx:0,vy:0,ax:0,spin:Math.sin(phase),phase,mass:1,
      distance:0,entryAt:0,history:[],visits:new Uint16Array(this.total),express:this.serial%4===0,hops:0,
      trail:[],flight:{dest:s,revision:s.revision,remaining:Math.sqrt(s.y/4)}})
    s.incoming++
  }
  catch(b,s,source) {
    if(source && source!==s) {
      source.last=this.time
      this.handoffs++
    }
    if(s.id===this.board.goal) {
      s.last=this.time
      this.laps++
      this.lastDistance=b.distance||0
      const record=this.lastDistance>this.longest
      if(record) {
        this.longest=this.lastDistance
        this.recordAt=this.time
      }
      this.distances.push({length:this.lastDistance,record:this.longest})
      if(this.distances.length>64) this.distances.shift()
      const history=b.history||[]
      this.board.routes.reward(history.map(h=>h.link))
      this.board.evolution.finish(history,this.lastDistance,record)
      this.onEvent?.(record?'record':'goal',this.time,b.mass,1,s.x)
      this.lastGoal=this.time
      const n=this.lit
      if(n===this.total) {
        this.clears++
        this.lastClear=this.time
      }
      b.done=true
      return
    }
    b.entryAt=b.distance
    this.board.receive(s,this.time)
    this.lastCatch=s
    b.previous=source?.id
    b.visits[s.id]++
    b.spin=Math.tanh(.57*b.spin+.26*b.vx-.13*b.vy+4*(b.x-s.x)+.7*Math.sin(b.phase))
    this.onEvent?.('catch',this.time,b.mass,Math.abs(b.vy),s.x,s.device.kind)
    this.enter(b,s,0)
    b.miss=false
  }
  enter(b,s,index) {
    const part=s.device.parts[index]
    const e=effect(part.kind,b.mass,Math.round(2+2*b.spin),(b.x-part.x)*part.hand/part.w)
    b.ride={s,e,index,part,elapsed:0}
    s.device.busyUntil=this.time+e.duration*part.rate
    b.y=part.y
  }
  release(b,s) {
    this.board.pressure=Math.max(0,this.balls.length-(this.scale===1?49:this.total*.97))
    const dest=choose(this.board,s,b,this.time)
    // A blast diverts the next three nearby dispatches. Waiting alone
    // never restores a shortcut; the sender has to try another option.
    for(const id of s.neighbors) {
      const other=this.board.slots[id]
      if(other.avoid && other!==dest) other.avoid--
    }
    const plan=aim(s,dest,b,this.experience)
    this.lastTrial=s
    s.device.adjusted=this.time
    b.ax=plan.ax
    b.vx=plan.vx
    b.vy=plan.vy
    const out=s.device.parts.at(-1)
    this.onEvent?.('launch',this.time,b.mass,Math.hypot(b.vx,b.vy),b.x,out.kind)
    out.fired=this.time
    out.drop=plan.vy===0
    out.lean=Math.sign(plan.vx)*out.hand
    b.hops++
    b.ride=null
    b.flight={s,device:s.device,sourceRevision:s.revision,dest,revision:dest.revision,remaining:plan.duration}
    dest.incoming++
  }
  ride(b) {
    const r=b.ride,{s,e,part}=r
    if(r.drop!==undefined) {
      r.drop=Math.min(part.dropTime,r.drop+dt)
      b.y=part.bottom+4*r.drop**2
      if(r.drop>=part.dropTime) this.enter(b,s,r.index+1)
      return
    }
    r.elapsed+=dt/part.rate
    const t=r.elapsed
    if(e.kind===SPLIT && !b.split && t>=e.gateAt) {
      this.onEvent?.('split',this.time,b.mass,1,b.x,e.kind)
      b.split=true
      this.balls.push({...b,child:true,express:false,spin:-b.spin,phase:b.phase+Math.PI,
        history:b.history.slice(),visits:b.visits.slice(),trail:[],ride:{...r,delayed:true}})
    }
    const impact=e.end+e.air+(r.delayed?forkDelay:0)
    if(t>=impact && !r.hitRail) {
      r.hitRail=true
      this.onEvent?.('rail',this.time,b.mass,(e.vy+8*e.air)*part.rate,b.x,e.kind)
    }
    const p=onDevice(e,t,r.delayed)
    const x=part.x+p.x*part.hand*part.w
    b.phase+=(x-b.x)/.032
    b.x=x
    b.y=part.y+p.y*part.h
    if(t>=e.gateAt) b.mass=e.mass
    if(t>=e.duration+(r.delayed?forkDelay:0)) {
      if(!part.through) this.release(b,s)
      else {
        part.fired=this.time
        r.drop=0
      }
    }
  }
  move(b,step) {
    const {x,y}=b
    advanceFlight(b,step)
    b.distance+=Math.hypot(b.x-x,b.y-y)
  }
  fly(b) {
    const f=b.flight
    const step=Math.min(dt,f.remaining)
    this.move(b,step)
    f.remaining-=step
    if(f.remaining>1e-9) return
    const {dest,s}=f
    b.flight=null
    const intact=dest.revision===f.revision
    if(intact) dest.incoming--
    const source=s && s.revision===f.sourceRevision ? s:null
    const caught=intact && Math.abs(b.x-dest.x)<=aperture
    if(source && intact) {
      const length=b.distance-b.entryAt
      this.board.evolution.observe(f.device,caught,length)
      const link=this.board.routes.record(source,dest,caught,length)
      if(caught) b.history.push({link,pairs:f.device.pairs})
    }
    if(caught) {
      this.catch(b,dest,source)
    } else {
      b.miss=true
      b.looseFrom=source
      b.skip=dest.id
      this.misses++
    }
  }
  fall(b) {
    const oldY=b.y
    this.move(b,dt)
    if(b.y>this.rows+6 || b.x< -8 || b.x>this.cols+8) b.done=true
    if(b.vy<=0 || b.x<0 || b.x>=this.cols || b.y<0 || b.y>=this.rows) return
    const s=this.board.slots[Math.floor(b.y)*this.cols+Math.floor(b.x)]
    if(!s || s.id===b.skip || oldY>s.y || b.y<s.y || Math.abs(b.x-s.x)>aperture) return
    const source=b.looseFrom
    b.looseFrom=null
    this.catch(b,s,source)
  }
  blast(x,y) {
    const radius=blastRadius
    this.onEvent?.('blast',this.time,1,1,x)
    this.blasts.push({x,y,radius,time:this.time})
    this.changes++
    const lost=new Set()
    for(const s of this.board.slots) {
      if(Math.hypot(s.col+.5-x,s.row+.5-y)>radius) continue
      for(const b of this.balls) {
        if(b.ride?.s===s) {
          b.ride=null
          b.skip=s.id
          b.miss=true
          b.vx=(b.x-x)*2
          b.vy=-1.6
          b.ax=0
        }
        if(b.looseFrom===s) b.looseFrom=null
      }
      this.board.remove(s)
      lost.add(s.id)
    }
    const center=this.board.slots[Math.floor(y)*this.cols+Math.floor(x)]
    if(center && center.id!==this.board.start && center.id!==this.board.goal) center.avoid=3
    this.board.routes.cut(lost,this.time)
  }
  advance(seconds) {
    this.accumulator+=seconds
    while(this.accumulator>=dt-1e-10) {
      this.accumulator-=dt
      if(this.time>=this.serial*this.interval-1e-9) this.spawn()
      for(let i=this.balls.length-1;i>=0;i--) {
        const b=this.balls[i]
        if(!b.trail.length || Math.hypot(b.x-b.trail[0].x,b.y-b.trail[0].y)>.038) {
          b.trail.unshift({x:b.x,y:b.y})
          if(b.trail.length>10) b.trail.pop()
        }
        if(b.ride) {
          const {x,y}=b
          this.ride(b)
          b.distance+=Math.hypot(b.x-x,b.y-y)
        }
        else if(b.flight) this.fly(b)
        else this.fall(b)
        if(b.done) this.balls.splice(i,1)
      }
      this.board.routes.extend(this)
      this.board.evolution.improve(this)
      this.best=Math.max(this.best,this.lit)
      this.time+=dt
      if(this.blasts.length) this.blasts=this.blasts.filter(e=>this.time-e.time<.78)
    }
    this.board.routes.update()
  }
}

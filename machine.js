import {Board} from './board.js?v=e4ff99fd6788'
import {countActive,choose} from './coverage.js?v=18eaf37b5b97'
import {random,aim} from './search.js?v=cafd05b72621'
import {aperture,advanceFlight} from './physics.js?v=a3088c3920e0'
import {effect,onDevice,forkDelay,SPLIT} from './devices.js?v=3b9721d599ce'

export const interval=1.6
export const blastRadius=1.32
const dt=1/120

// Choose near-square cells only when starting a board. Resizing preserves it.
export function dimensions(width,height) {
  const ratio=width/Math.max(1,height)
  const cols=Math.max(5,Math.min(12,Math.round(Math.sqrt(40*ratio))))
  const rows=Math.max(3,Math.min(9,Math.round(cols/ratio)))
  return {cols,rows}
}

export class Machine {
  constructor(seed,cols,rows) {
    this.cols=cols
    this.rows=rows
    this.total=cols*rows
    this.board=new Board(cols,rows,random(seed))
    this.time=0
    this.accumulator=0
    this.serial=0
    this.balls=[]
    this.blasts=[]
    this.changes=0
    this.laps=0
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
      history:[],visits:new Uint16Array(this.total),express:this.serial%4===0,hops:0,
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
      this.board.routes.reward(b.history)
      this.lastGoal=this.time
      const n=this.lit
      if(n===this.total) {
        this.clears++
        this.lastClear=this.time
      }
      b.done=true
      return
    }
    this.board.receive(s,this.time)
    this.lastCatch=s
    b.previous=source?.id
    b.visits[s.id]++
    b.spin=Math.tanh(.57*b.spin+.26*b.vx-.13*b.vy+4*(b.x-s.x)+.7*Math.sin(b.phase))
    const e=effect(s.device.kind,b.mass,Math.round(2+2*b.spin),(b.x-s.x)*s.hand)
    b.ride={s,e,elapsed:0}
    s.device.busyUntil=this.time+e.duration
    b.y=s.y
    b.miss=false
  }
  release(b,s) {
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
    s.device.fired=this.time
    s.device.drop=plan.vy===0
    s.device.lean=Math.sign(plan.vx)*s.hand
    b.hops++
    b.ride=null
    b.flight={s,sourceRevision:s.revision,dest,revision:dest.revision,remaining:plan.duration}
    dest.incoming++
  }
  ride(b) {
    const r=b.ride,{s,e}=r
    r.elapsed+=dt
    const t=r.elapsed
    if(e.kind===SPLIT && !b.split && t>=e.gateAt) {
      b.split=true
      this.balls.push({...b,child:true,express:false,spin:-b.spin,phase:b.phase+Math.PI,
        history:b.history.slice(),visits:b.visits.slice(),trail:[],ride:{...r,delayed:true}})
    }
    const p=onDevice(e,t,r.delayed)
    const x=s.x+p.x*s.hand
    b.phase+=(x-b.x)/.032
    b.x=x
    b.y=s.y+p.y
    if(t>=e.gateAt) b.mass=e.mass
    if(t>=e.duration+(r.delayed?forkDelay:0)) this.release(b,s)
  }
  fly(b) {
    const f=b.flight
    const step=Math.min(dt,f.remaining)
    advanceFlight(b,step)
    f.remaining-=step
    if(f.remaining>1e-9) return
    const {dest,s}=f
    b.flight=null
    const intact=dest.revision===f.revision
    if(intact) dest.incoming--
    const source=s && s.revision===f.sourceRevision ? s:null
    const caught=intact && Math.abs(b.x-dest.x)<=aperture
    if(source && intact) {
      const link=this.board.routes.record(source,dest,caught)
      if(caught) b.history.push(link)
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
    advanceFlight(b,dt)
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
      if(this.time>=this.serial*interval-1e-9) this.spawn()
      for(let i=this.balls.length-1;i>=0;i--) {
        const b=this.balls[i]
        if(!b.trail.length || Math.hypot(b.x-b.trail[0].x,b.y-b.trail[0].y)>.038) {
          b.trail.unshift({x:b.x,y:b.y})
          if(b.trail.length>10) b.trail.pop()
        }
        if(b.ride) this.ride(b)
        else if(b.flight) this.fly(b)
        else this.fall(b)
        if(b.done) this.balls.splice(i,1)
      }
      this.best=Math.max(this.best,this.lit)
      this.time+=dt
      if(this.blasts.length) this.blasts=this.blasts.filter(e=>this.time-e.time<.78)
    }
    this.board.routes.update()
  }
}

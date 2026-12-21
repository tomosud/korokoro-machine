import {Coverage} from './coverage.js?v=8064788a87ac'
import {random,search,transfer,initialBoard,Memory,deflect} from './search.js?v=7278ff7b0d32'
import {run,start,hz} from './physics.js?v=22d55b27b875'
import {RANDOM,effect,onDevice} from './devices.js?v=484c9767cc0d'
export const interval=1.6*hz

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
    this.rng=random(seed)
    this.initial=initialBoard(this.rng,this.total)
    this.cells=[]
    this.memory=new Memory()
    this.launchPhase=0
    this.playRng=random(seed^0x1524ad)
    this.serial=0
    this.time=0
    this.accumulator=0
    this.wear=new Float64Array(this.total)
    this.stats=Array.from({length:this.total},()=>[])
    this.events=[]
    this.space=new Coverage(cols,rows)
    this.impacts=[]
    this.map=true
    this.repairs=0
    this.bestCoverage=0
    this.reward=0
    this.repairing=false
    this.fault=null
    this.crossings=0
    this.laps=0
    this.balls=[]
    this.drops=[]
    this.untilLaunch=0
    this.route=[]
    this.frame=0
    this.build()
  }
  build() {
    this.index=this.cells.length
    this.attempts=search(this.rng,this.cells.at(-1),(this.index+1)%this.cols===0,this.initial[this.index],this.memory)
    this.candidate=0
    this.show(this.attempts[0])
  }
  show(attempt) {
    this.current=attempt
    this.frame=0
  }
  visit(i,point) {
    const row=Math.floor(i/this.cols),x=i%this.cols+point.x
    this.space.visit(row%2?this.cols-x:x,row+point.y)
  }
  get score() {return this.reward+this.space.reward}
  get coverage() {return this.cells.length-Number(!!this.fault)}
  get working() {return !this.playing || this.repairing}
  log(message) {
    this.events.unshift(message)
    this.events.length=Math.min(4,this.events.length)
  }
  // Outgoing impulse is regulated; different bounce angles can share the
  // same receiving assembly. Each in-flight ball keeps its own trajectory.
  install(index,cell,broken=false) {
    const input=index ? transfer(this.route[index-1]) : start
    const paths=[2,0,1,3,4].map(choice=>run(cell.parts,{...input,spin:(choice-2)/2},true,choice))
    if(!broken && !paths.every(path=>path.ok)) throw new Error('接続失敗 '+index)
    this.cells[index]=cell
    // A failed ball is not a valid input for downstream construction.
    if(!broken) this.route[index]=paths[0]
    cell.paths=paths
  }
  freeze() {
    const i=this.index
    this.install(i,this.current)
    if(this.repairing) {
      this.wear[i]=0
      this.stats[i]=[]
      this.fault=null
      this.repairing=false
      this.repairs++
      this.log('マス '+(i+1)+'　再構築成功　'+this.current.wins+'/20')
    }
    this.bestCoverage=Math.max(this.bestCoverage,this.coverage)
    this.reward=this.cells.reduce((sum,c)=>sum+c.reward,0)
    if(this.fault?.queued) this.repair()
    else if(this.cells.length<this.total) this.build()
    else this.playing=true
  }
  // Damage is deposited by impacts and positive work only. No time penalty.
  strain(i,energy,impact=false) {
    if(this.fault?.index===i) return
    const brace=this.cells[i]?.genes.brace??0
    // Abrupt impacts dissipate kinetic energy in a small contact area.
    const damage=impact ? energy*(1+Math.max(0,energy-6)/8) : energy
    this.wear[i]+=damage/(2400+7400*brace)
  }
  fracture(i) {
    const old=this.cells[i]
    const shock=.82+Math.min(.16,this.wear[i]-1)
    const parts=deflect(old.parts,shock)
    this.install(i,{...old,parts,reward:0},true)
    this.stats[i]=[]
    this.fault={index:i,shock,old}
    this.reward-=old.reward
    this.log('マス '+(i+1)+'　負荷が限界に達し、パドルが変形')
  }
  observe(i,ball) {
    const trial=ball.trial
    // A ball already past the damaged part belongs to the previous version.
    if(!this.cells[i].paths.includes(trial)) return
    this.strain(i,trial.energy)
    const recent=this.stats[i]
    recent.push(!trial.ok)
    if(recent.length>6) recent.shift()
    if(this.fault?.index!==i || this.repairing || this.fault.queued) return
    const missed=recent.filter(Boolean).length
    if(missed>=2) {
      if(this.playing) this.repair()
      else this.fault.queued=true
      this.log('マス '+(i+1)+'　'+recent.length+'球中'+missed+'球落下 → 再探索')
    } else if(recent.length>=6) {
      // The deformation did not disrupt this transfer. No rebuild needed.
      this.wear[i]=0
      this.cells[i].reward=this.fault.old.reward
      this.reward+=this.cells[i].reward
      this.fault=null
    }
  }
  repair() {
    const i=this.fault.index
    this.repairing=true
    this.index=i
    this.memory.remember(this.fault.shock)
    this.attempts=search(this.rng,this.cells[i-1],(i+1)%this.cols===0,
      this.initial[i],this.memory,this.cells[i])
    this.candidate=0
    this.show(this.attempts[0])
  }
  enter(ball,i) {
    const paths=this.cells[i].paths
    ball.index=i
    // Rolling contact, rotor phase and the preceding impact determine the
    // next spin band. There is no fresh noise on a ball.
    if(ball.trial) {
      const r=ball.trial
      ball.phase+=r.time/hz*(3+r.mass)+r.spin
      ball.spin=Math.tanh(.57*ball.spin+.85*Math.sin(ball.phase)+.25*r.spin)
      if(r.down) ball.spin*=-1
    }
    const band=Math.round(2+ball.spin*2)
    ball.trial=paths[[1,2,0,3,4][band]]
  }
  // Free balls move across the whole board. A child never replicates again.
  release(index,exit,elapsed,miss,child=false) {
    const row=Math.floor(index/this.cols), x=index%this.cols+exit.x
    const pos={x:row%2 ? this.cols-x : x,y:row+exit.y}
    const direction=child ? this.space.steer(pos.x,pos.y,exit.mass,this.playRng) : null
    this.drops.push({...pos,
      vx:row%2 ? -exit.vx : exit.vx,vy:exit.vy,mass:exit.mass??1,
      ...direction,spin:exit.spin??0,miss,child,last:index,extra:elapsed/hz,trail:[],bounces:0})
  }
  loose(d,dt) {
    this.space.visit(d.x,d.y)
    if(d.trail.length===0 || Math.hypot(d.x-d.trail[0].x,d.y-d.trail[0].y)>.042) {
      d.trail.unshift({x:d.x,y:d.y})
      if(d.trail.length>10) d.trail.pop()
    }
    if(d.ride) {
      const r=d.ride
      r.tick+=dt*hz
      const pos=onDevice(r.kind,r.e,r.entry,Math.min(1,r.tick/r.e.ticks))
      d.turn=pos.turn
      d.x=r.x+r.dir*pos.x
      d.y=r.y+pos.y
      if(r.tick>=r.e.ticks) d.ride=null
      return true
    }
    const oldY=d.y
    d.vx+=.12*d.spin*d.vy*dt/d.mass
    d.x+=d.vx*dt
    d.y+=d.vy*dt+4*dt*dt
    d.vy+=8*dt
    const row=Math.floor(d.y), col=Math.floor(d.x)
    if(d.y>this.rows+6 || d.x< -8 || d.x>this.cols+8) return false
    if(row<0 || row>=this.rows || col<0 || col>=this.cols || d.vy<=0) return true
    const dir=row%2 ? -1 : 1
    const i=row*this.cols+(dir===1 ? col : this.cols-1-col)
    if(d.bounces>=6) return true
    const p=this.initial[i], y=row+p.y, x=col+(dir===1 ? p.x : 1-p.x)
    if(i===d.last || oldY>y || d.y<y || Math.abs(x-d.x)>.16) return true
    this.crossings++
    const energy=.5*d.mass*(d.vx**2+d.vy**2)
    this.strain(i,energy,true)
    this.impacts.push({i,x:d.x,y,energy,time:this.time})
    d.bounces++
    d.spin=Math.tanh(.63*d.spin+dir*(d.x-x)*7+.38*d.vx)
    const choice=Math.round(2+2*d.spin)
    const e=effect(p.kind,d.mass,choice)
    d.ride={x,y,kind:p.kind,dir,e,tick:0,entry:(d.x-x)*dir}
    d.last=i
    d.mass=e.mass
    d.vx=dir*(p.kind===RANDOM ? (choice-2)*1.12 : .88)
    d.vy=p.kind===RANDOM ? e.vy*1.7 : e.vy
    if(p.kind===RANDOM) Object.assign(d,this.space.steer(x,y,d.mass,this.playRng))
    return true
  }
  split(index,trial,from,to) {
    const s=trial.split
    if(s && from<=s.time && to>s.time) this.release(index,s,to-s.time,false,true)
  }
  flow(ticks) {
    for(const ball of this.balls) ball.frame+=ticks
    this.untilLaunch-=ticks
    while(this.untilLaunch<=0) {
      this.launchPhase+=interval/hz*5.25
      const ball={frame:-this.untilLaunch,phase:this.launchPhase,spin:Math.sin(this.launchPhase)}
      this.enter(ball,0)
      this.balls.push(ball)
      this.serial++
      this.untilLaunch+=interval
    }
    this.balls=this.balls.filter(ball=>{
      let from=Math.max(0,ball.frame-ticks)
      for(;;) {
        const {index,trial,frame}=ball
        this.visit(index,trial.frames[Math.min(Math.floor(frame),trial.frames.length-1)])
        this.split(index,trial,from,frame)
        if(frame<trial.frames.length) return true
        this.observe(index,ball)
        ball.frame-=trial.frames.length
        if(!trial.ok || index+1===this.cells.length) {
          if(this.playing && trial.ok) this.laps++
          else this.release(index,trial,ball.frame,!trial.ok)
          return false
        }
        this.enter(ball,index+1)
        from=0
      }
    })
  }
  advance(seconds) {
    this.accumulator+=seconds*hz
    while(this.accumulator>=4-1e-8) {
      this.accumulator-=4
      this.advanceSlice(4)
    }
  }
  advanceSlice(ticks) {
    while(ticks>1e-8) {
      let dt=ticks
      const working=this.working
      const {trial,wins}=this.current
      if(working) {
        const end=trial.frames.length
        dt=Math.min(dt,end+hz*.24-this.frame)
        this.visit(this.index,trial.frames[Math.min(Math.floor(this.frame),trial.frames.length-1)])
        this.split(this.index,trial,this.frame,this.frame+dt)
        if((!trial.ok || wins<18) && this.frame<end && this.frame+dt>=end) {
          this.release(this.index,trial,this.frame+dt-end,true)
        }
        this.frame+=dt
        if(this.frame>=end+hz*.24-1e-8) {
          if(++this.candidate<this.attempts.length) this.show(this.attempts[this.candidate])
          else this.freeze()
        }
      }
      if(this.route.length) this.flow(dt)
      this.drops=this.drops.filter(d=>{
        let remaining=d.extra ?? dt/hz
        d.extra=null
        while(remaining>0) {
          const step=Math.min(remaining,1/120)
          if(!this.loose(d,step)) return false
          remaining-=step
        }
        return true
      })
      if(!this.fault) {
        // Prioritize the most overloaded joint, never a random cell.
        let i=-1
        for(let j=0;j<this.cells.length;j++) {
          if(this.wear[j]>=1 && (i<0 || this.wear[j]>this.wear[i])) i=j
        }
        if(i>=0) this.fracture(i)
      }
      this.time+=dt/hz
      if(this.impacts.length) this.impacts=this.impacts.filter(e=>this.time-e.time<.48)
      ticks-=dt
    }
  }
}

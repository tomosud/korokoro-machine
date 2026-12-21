import {Board} from './board.js?v=eca3d0a7bda5'
import {Coverage} from './coverage.js?v=52e683560c05'
import {random,search,transfer,Memory,deflect} from './search.js?v=9ef91dee227c'
import {run,start,hz} from './physics.js?v=87e3f3e57b21'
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
    this.board=new Board(cols,rows,random(seed^0x45c6ab))
    this.index=-1
    this.blasts=[]
    this.changes=0
    this.losses=0
    this.reinforce=[1,1,1]
    this.pending=false
    this.playing=false
    this.cells=[]
    this.memory=new Memory()
    this.launchPhase=0
    this.playRng=random(seed^0x1524ad)
    this.serial=0
    this.time=0
    this.accumulator=0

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
    this.lastGoal=-Infinity
    this.balls=[]
    this.drops=[]
    this.untilLaunch=0
    this.route=[]
    this.frame=0
    this.intro=.42
    this.current={trial:{hits:[],frames:[]}}
  }
  slot(i) {return this.board.slots[this.board.order[i]]}
  get length() {return this.board.order.length}
  touch(id) {this.board.touch(id,this.space)}
  build() {
    this.index=this.cells.length
    this.touch(this.board.order[this.index])
    const slot=this.slot(this.index)
    this.board.orient(slot.id)
    const prev=this.slot(this.index-1)
    slot.device.cross=!!(prev?.vertical && prev.dir===slot.dir)
    this.attempts=search(this.rng,this.cells.at(-1),slot.vertical===1,slot.device,this.memory)
    // Already placed mechanisms can be tested offscreen when reconnecting.
    if(slot.cell) {
      const last=this.attempts.at(-1)
      this.candidate=0
      this.attempts=[last]
      this.frame=last.trial.frames.length
      this.current=last
      return
    }
    this.candidate=0
    this.show(this.attempts[0])
  }
  show(attempt) {
    this.current=attempt
    this.frame=0
  }
  visit(i,point) {
    const {row,col,dir}=this.board.at(this.board.order[i])
    this.space.visit(col+(dir===1?point.x:1-point.x),row+point.y)
  }
  get score() {return this.reward+this.space.reward}
  get coverage() {return this.cells.length-Number(!!this.fault)}
  get working() {return this.index>=0 && !this.playing}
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
    if(!broken) {
      this.route[index]=paths[0]
      this.slot(index).cell=cell
    }
    cell.paths=paths
  }
  freeze() {
    const i=this.index
    this.install(i,this.current)
    this.bestCoverage=Math.max(this.bestCoverage,this.coverage)
    this.reward=this.cells.reduce((sum,c)=>sum+c.reward,0)
    if(this.cells.length<this.length) this.build()
    else {
      this.playing=true
      if(this.repairing) {
        this.repairs++
        this.repairing=false
        this.log('ゴールまで再接続　'+this.length+' マス')
      }
    }
  }
  // Damage is deposited by impacts and positive work only. No time penalty.
  strain(i,energy,impact=false,part=1,slot=this.slot(i)) {
    if(this.fault?.index===i && this.fault.part===part) return
    if(!slot) return
    const brace=this.cells[i]?.genes.brace??0
    // Abrupt impacts dissipate kinetic energy in a small contact area.
    const damage=impact ? energy*(1+Math.max(0,energy-6)/8) : energy
    const capacity=[275+170*brace,360,390][part]
    slot.wear[part]+=damage/(capacity*this.reinforce[part])
  }
  fracture(i,part) {
    const old=this.cells[i]
    const shock=.82+Math.min(.16,this.slot(i).wear[part]-1)
    const parts=deflect(old.parts,shock,part)
    this.install(i,{...old,parts,reward:0,failed:part},true)
    this.stats[i]=[]
    this.fault={index:i,shock,old,part,name:['入口パドル','中央装置','出口部品'][part]}
    this.reward-=old.reward
    this.log('マス '+(i+1)+'　'+this.fault.name+' が破損')
  }
  observe(i,ball) {
    const trial=ball.trial
    // A ball already past the damaged part belongs to the previous version.
    if(!this.cells[i].paths.includes(trial)) return
    trial.loads.forEach((load,j)=>this.strain(i,load,false,j))
    const recent=this.stats[i]
    recent.push(!trial.ok)
    if(recent.length>6) recent.shift()
    if(this.fault?.index!==i || this.pending) return
    const missed=recent.filter(Boolean).length
    if(missed>=2) {
      this.pending=true
      this.log('マス '+(i+1)+'　'+recent.length+'球中'+missed+'球落下 → 自己破壊')
    } else if(recent.length>=6) {
      // The deformation did not disrupt this transfer. No rebuild needed.
      this.slot(i).wear[this.fault.part]=0
      this.install(i,this.fault.old)
      this.reward+=this.cells[i].reward
      this.fault=null
    }
  }
  destroy() {
    const {index,shock,part}=this.fault
    this.losses++
    this.memory.remember(shock,part)
    this.reinforce[part]=Math.min(4,this.reinforce[part]+shock*.55)
    const id=this.board.order[index]
    const {col,row}=this.board.at(id)
    this.blast(col+.5,row+.5,true)
  }
  blast(x,y,auto=false) {
    const b=this.board
    const radius=auto ? .54:1.32
    const lost=new Set(b.ids.filter(id=>{
      const {col,row}=b.at(id)
      return Math.hypot(col+.5-x,row+.5-y)<=radius
    }))
    this.blasts.push({x,y,auto,radius,time:this.time})
    if(!auto) this.log('爆破　'+[...lost].filter(id=>b.slots[id]).length+' マスを撤去')
    this.reconnect(lost)
  }
  move(which,id) {
    const b=this.board
    if(!['start','goal'].includes(which) || !b.ids.includes(id) || id===b.start || id===b.goal) return
    b[which]=id
    this.log((which==='start'?'スタート':'ゴール')+'を移動')
    this.reconnect(new Set(),which)
  }
  reconnect(lost,which) {
    const b=this.board
    const old=b.order
    let keep=which==='start'?0:Math.min(this.cells.length,old.length-1)
    if(which==='goal') keep=Math.min(keep,Math.max(0,old.indexOf(b.goal)))
    for(let j=0;j<keep;j++) if(lost.has(old[j])) keep=j
    if(this.fault) keep=Math.min(keep,this.fault.index)
    // The last surviving neighbor can change its exit. Release displaced
    // marbles at their actual world position, preserving their momentum.
    // After repeated losses without delivery, shorten the exposed route.
    // A goal restores the incentive to explore the entire board.
    if(which) {
      this.losses=0
      this.lastGoal=-Infinity
    }
    const limit=this.losses<3 ? this.total : Math.ceil(this.total*.55**(this.losses-2))
    b.plan(new Set(lost),this.losses<3?keep:Math.min(keep,Math.floor(limit*.6)),this.space,limit)
    let same=0
    while(same<keep && old[same]===b.order[same] && old[same+1]===b.order[same+1]) same++
    const displaced=(i,trial,frame)=>{
      const p=trial.frames[Math.floor(frame)]
      if(!p) return
      const q=trial.frames[Math.max(0,Math.floor(frame)-1)]
      this.drop(old[i],b.at(old[i]).dir,{...p,vx:(p.x-q.x)*hz,vy:(p.y-q.y)*hz},0,true)
    }
    this.balls=this.balls.filter(ball=>{
      if(ball.index<same) return true
      displaced(ball.index,ball.trial,ball.frame)
      return false
    })
    if(this.working) displaced(this.index,this.current.trial,this.frame)
    for(const d of this.drops) if(lost.has(d.last)) d.ride=null
    for(const id of lost) b.slots[id]=null
    for(const id of b.order) if(b.slots[id]) b.orient(id)
    // Lock the new path if it connects to existing hardware.
    if(b.slots.some(Boolean)) b.options=[b.order]
    this.stats.forEach(a=>a.length=0)
    this.route.length=this.cells.length=same
    this.reward=this.cells.reduce((sum,c)=>sum+c.reward,0)
    this.pending=false
    this.fault=null
    this.playing=false
    this.repairing=true
    this.changes++
    this.frame=0
    if(!same) {
      this.index=-1
      this.untilLaunch=0
      this.intro=this.time+.42
      this.current={trial:{frames:[],hits:[]}}
    } else this.build()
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
      if(r.up || r.down) ball.spin*=-1
    }
    const band=Math.round(2+ball.spin*2)
    ball.trial=paths[[1,2,0,3,4][band]]
  }
  // Free balls move across the whole board. A child never replicates again.
  release(index,exit,elapsed,miss,child=false) {
    const id=this.board.order[index]
    this.drop(id,this.board.at(id).dir,exit,elapsed,miss,child)
  }
  drop(id,dir,exit,elapsed,miss,child=false) {
    const {row,col}=this.board.at(id)
    const pos={x:col+(dir===1?exit.x:1-exit.x),y:row+exit.y}
    const direction=child ? this.space.steer(pos.x,pos.y,exit.mass,this.playRng) : null
    this.drops.push({...pos,
      vx:dir*exit.vx,vy:exit.vy,mass:exit.mass??1,
      ...direction,spin:exit.spin??0,miss,child,last:id,extra:elapsed/hz,trail:[],bounces:0})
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
    if(row<0 || row>=this.rows || col<0 || col>=this.cols) return true
    const id=row*this.cols+col
    this.touch(id)
    const i=this.board.order.indexOf(id)
    if(d.bounces>=6 || d.vy<=0) return true
    const {dir,device:p}=this.board.slots[id], y=row+p.y, x=col+(dir===1 ? p.x : 1-p.x)
    if(id===d.last || oldY>y || d.y<y || Math.abs(x-d.x)>.16) return true
    this.crossings++
    const energy=.5*d.mass*(d.vx**2+d.vy**2)
    this.strain(i,energy,true,1,this.board.slots[id])
    this.impacts.push({i,x:d.x,y,energy,time:this.time})
    d.bounces++
    d.spin=Math.tanh(.63*d.spin+dir*(d.x-x)*7+.38*d.vx)
    const choice=Math.round(2+2*d.spin)
    const e=effect(p.kind,d.mass,choice)
    d.ride={x,y,kind:p.kind,dir,e,tick:0,entry:(d.x-x)*dir}
    d.last=id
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
          if(this.playing && trial.ok) {
            this.laps++
            this.lastGoal=this.time
            this.losses=0
          }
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
      if(this.pending) this.destroy()
      if(!this.fault) {
        // Prioritize the most overloaded joint, never a random cell.
        let i=-1,part=-1,peak=1
        for(let j=0;j<this.cells.length;j++) {
          const w=this.slot(j).wear
          for(let k=0;k<3;k++) if(w[k]>=peak) {
            i=j
            part=k
            peak=w[k]
          }
        }
        if(i>=0) this.fracture(i,part)
      }
      this.time+=dt/hz
      if(this.index<0 && this.time>=this.intro) this.build()
      if(this.blasts.length) this.blasts=this.blasts.filter(e=>this.time-e.time<.78)
      if(this.impacts.length) this.impacts=this.impacts.filter(e=>this.time-e.time<.48)
      ticks-=dt
    }
  }
}

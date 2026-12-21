import {random,search,transfer} from './search.js'
import {run,start,hz} from './physics.js'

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
    this.cells=[]
    this.laps=0
    this.balls=[]
    this.untilLaunch=0
    this.route=[]
    this.frame=0
    this.build()
  }
  build() {
    this.index=this.cells.length
    this.attempts=search(this.rng,this.cells.at(-1),(this.index+1)%this.cols===0)
    this.candidate=0
    this.show(this.attempts[0])
  }
  show(attempt) {
    this.current=attempt
    this.frame=0
  }
  // All launches have identical initial conditions. Integrate each frozen
  // section once with the real upstream exit, then share its sampled positions.
  freeze() {
    const previous=this.route.at(-1)
    const trial=run(this.current.parts,previous ? transfer(previous) : start)
    if(!trial.ok) throw new Error('通し運転で受け渡し失敗 '+this.index)
    this.route.push(trial)
    this.cells.push(this.current)
    if(this.cells.length<this.total) this.build()
    else this.playing=true
  }
  flow(ticks) {
    if(!this.route.length) return
    for(const ball of this.balls) ball.frame+=ticks
    this.untilLaunch-=ticks
    while(this.untilLaunch<=0) {
      this.balls.push({index:0,frame:-this.untilLaunch})
      this.untilLaunch+=interval
    }
    this.balls=this.balls.filter(ball=>{
      while(ball.frame>=this.route[ball.index].frames.length) {
        ball.frame-=this.route[ball.index].frames.length
        ball.index++
        if(ball.index===this.route.length) {
          if(this.playing) this.laps++
          return false
        }
      }
      return true
    })
  }
  advance(seconds) {
    let ticks=seconds*hz
    while(!this.playing) {
      const remaining=this.current.trial.frames.length+hz*.24-this.frame
      if(ticks<remaining) {
        this.flow(ticks)
        this.frame+=ticks
        return
      }
      this.flow(remaining)
      ticks-=remaining
      if(++this.candidate<this.attempts.length) this.show(this.attempts[this.candidate])
      else this.freeze()
    }
    this.flow(ticks)
  }
}

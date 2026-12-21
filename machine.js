import {random,search,transfer} from './search.js'
import {run,start,hz} from './physics.js'

export class Machine {
  constructor(seed,cols,rows) {
    this.cols=cols
    this.rows=rows
    this.total=cols*rows
    this.rng=random(seed)
    this.cells=[]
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
  play(input) {
    const {parts}=this.cells[this.index]
    const trial=run(parts,input)
    if(!trial.ok) throw new Error('通し運転で受け渡し失敗 '+this.index)
    this.show({parts,trial})
  }
  advance(seconds) {
    this.frame+=seconds*hz
    while(true) {
      const duration=this.current.trial.frames.length+(this.playing?0:hz*.24)
      if(this.frame<duration) return
      const extra=this.frame-duration
      if(this.playing) {
        this.index=(this.index+1)%this.cells.length
        this.play(this.index===0?start:transfer(this.current.trial))
      } else if(++this.candidate<this.attempts.length) {
        this.show(this.attempts[this.candidate])
      } else {
        this.cells.push(this.current)
        if(this.cells.length<this.total) this.build()
        else {
          this.playing=true
          this.index=0
          this.play(start)
        }
      }
      this.frame=extra
    }
  }
}

import {Evolution} from './evolution.js?v=67006f36277b'
import {Routes} from './routes.js?v=661edb5c7969'
import {bag} from './devices.js?v=6b481b8debc5'

// The board holds reception points, never a prescribed route.
export class Board {
  constructor(cols,rows,rng) {
    this.cols=cols
    this.rows=rows
    this.rng=rng
    this.start=0
    this.goal=cols*rows-1
    this.deck=[]
    this.evolution=new Evolution()
    this.slots=Array.from({length:cols*rows},(_,id)=>{
      const col=id%cols,row=Math.floor(id/cols)
      const neighbors=[id-cols,id+cols,col?id-1:-1,col<cols-1?id+1:-1]
        .filter(j=>j>=0 && j<cols*rows)
      const hand=rng()<.5 ? 1:-1
      return {id,col,row,seconds:cols*rows>80?7:4,neighbors,hand,device:null,revision:0,last:-Infinity,
        avoid:0,incoming:0,arrivals:0,x:col+(id===this.goal ? .5:.5-hand*(.215+.055*rng())),
        y:row+(id===this.goal ? .52:.23+.035*rng())}
    })
    this.routes=new Routes(this)
  }
  distance(id) {
    const s=this.slots[id]
    return this.cols+this.rows-2-s.col-s.row
  }
  receive(s,time) {
    if(!s.device) {
      if(!this.deck.length) this.deck.push(...bag)
      const kind=this.deck.splice(Math.floor(this.rng()*this.deck.length),1)[0]
      this.evolution.build(this,s,time,kind)
    }
    s.arrivals++
  }
  remove(s) {
    if(s.device) s.retired=s.device.code
    s.device=null
    s.last=-Infinity
    s.revision++
    s.incoming=0
    if(s.id===this.goal) return
    s.hand=this.rng()<.5 ? 1:-1
    s.x=s.col+.5-s.hand*(.215+.055*this.rng())
    s.y=s.row+.23+.035*this.rng()
  }
}

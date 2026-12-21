import {Routes} from './routes.js?v=91796816145b'
import {bag} from './devices.js?v=3b9721d599ce'

// The board holds reception points, never a prescribed route.
export class Board {
  constructor(cols,rows,rng) {
    this.cols=cols
    this.rows=rows
    this.rng=rng
    this.start=0
    this.goal=cols*rows-1
    this.deck=[]
    this.slots=Array.from({length:cols*rows},(_,id)=>{
      const col=id%cols,row=Math.floor(id/cols)
      const neighbors=[id-cols,id+cols,col?id-1:-1,col<cols-1?id+1:-1]
        .filter(j=>j>=0 && j<cols*rows)
      const hand=rng()<.5 ? 1:-1
      return {id,col,row,neighbors,hand,device:null,revision:0,last:-Infinity,
        avoid:0,incoming:0,arrivals:0,x:col+(id===this.goal ? .5:.5-hand*(.215+.055*rng())),
        y:row+(id===this.goal ? .52:.30+.07*rng())}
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
      s.device={kind,born:time,trim:0,wins:0,attempts:0}
    }
    s.arrivals++
  }
  remove(s) {
    s.device=null
    s.last=-Infinity
    s.revision++
    s.incoming=0
    if(s.id===this.goal) return
    s.hand=this.rng()<.5 ? 1:-1
    s.x=s.col+.5-s.hand*(.215+.055*this.rng())
    s.y=s.row+.30+.07*this.rng()
  }
}

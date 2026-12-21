import {bag} from './devices.js?v=484c9767cc0d'
import {starter} from './search.js?v=9ef91dee227c'

// Row-major ids survive rerouting. A plan is a list of possibilities, not
// pre-installed devices. Only first contact commits an outgoing edge.
export class Board {
  constructor(cols,rows,rng) {
    this.cols=cols
    this.rows=rows
    this.rng=rng
    const n=cols*rows
    this.slots=Array(n).fill(null)
    this.deck=[]
    this.start=0
    this.goal=n-(rows%2?1:cols)
    this.ids=Array.from({length:n},(_,i)=>i)
    this.neighbors=this.ids.map(i=>[i-1,i+1,i-cols,i+cols].filter(j=>
      j>=0 && j<n && this.distance(i,j)===1))
    this.plan()
  }
  at(id) {
    return {row:Math.floor(id/this.cols),col:id%this.cols,dir:this.slots[id]?.dir??1}
  }
  // Preview and commit the same legal cell, even beyond the canvas edge.
  dropTarget(key,x,y,last) {
    const col=Math.max(0,Math.min(this.cols-1,Math.floor(x)))
    const row=Math.max(0,Math.min(this.rows-1,Math.floor(y)))
    const id=row*this.cols+col
    return id===this[key==='start'?'goal':'start'] ? last:id
  }
  distance(a,b) {
    return Math.abs(a%this.cols-b%this.cols)+Math.abs(Math.floor(a/this.cols)-Math.floor(b/this.cols))
  }
  // Find a simple path, then replace edges with U-shaped detours into
  // empty pairs. This also works for endpoints of either checkerboard color.
  walk(prefix,blocked,avoid,limit=Infinity) {
    const head=prefix.at(-1)??this.start
    const used=new Set([...prefix,...blocked])
    const queue=[head],prev=new Map([[head,null]])
    for(const id of queue) {
      if(id===this.goal) break
      const ns=this.neighbors[id],k=Math.floor(this.rng()*ns.length)
      for(let j=0;j<ns.length;j++) {
        const n=ns[(j+k)%ns.length]
        if(used.has(n) || prev.has(n) || (avoid && id===avoid[0] && n===avoid[1])) continue
        prev.set(n,id)
        queue.push(n)
      }
    }
    if(!prev.has(this.goal)) return null
    const tail=[]
    for(let j=this.goal;j!==null;j=prev.get(j)) {
      used.add(j)
      tail.unshift(j)
    }
    while(tail.length+prefix.length<limit) {
      const pairs=[]
      for(let i=1;i<tail.length;i++) {
        const a=tail[i-1],b=tail[i]
        for(const x of this.neighbors[a]) {
          const y=x+b-a
          if(!used.has(x) && !used.has(y) && this.neighbors[b].includes(y) &&
             this.neighbors[x].includes(y) && !(avoid && a===avoid[0] && x===avoid[1]))
            pairs.push([i,x,y])
        }
      }
      if(!pairs.length) break
      const [i,x,y]=pairs[Math.floor(this.rng()*pairs.length)]
      tail.splice(i,0,x,y)
      used.add(x).add(y)
    }
    return prefix.slice(0,-1).concat(tail)
  }
  plan(blocked=new Set(),keep=0,space,limit=Infinity) {
    const old=this.order??[], paths=[]
    blocked.delete(this.start)
    blocked.delete(this.goal)
    // Work backwards from the damage until an alternate connection exists.
    for(;keep>=0 && !paths.length;keep--) {
      const prefix=old.slice(0,keep)
      if(prefix.some(id=>blocked.has(id))) continue
      const avoid=keep && old[keep]!=null?[old[keep-1],old[keep]]:
        old[0]===this.start && old.length>2?[this.start,old[1]]:null
      const first=this.walk(prefix,blocked,avoid,limit)
      if(!first) continue
      paths.push(first)
      for(let n=1;n<32;n++) paths.push(this.walk(prefix,blocked,avoid,limit))
    }
    if(!paths.length) paths.push(this.walk([],[],null,limit))
    if(!old.length) paths.push(this.ids.map(id=>Math.floor(id/this.cols)%2 ?
      id+this.cols-1-2*(id%this.cols):id))
    const score=path=>path.reduce((v,id)=>v+1+(space && !space.cells[id]?1:0),0)
    const best=Math.max(...paths.map(score))
    this.options=paths.filter(p=>score(p)===best)
    this.order=this.options[0]
  }
  orientation(id,path=this.order) {
    const i=path.indexOf(id)
    const prev=path[i-1],next=path[i+1]
    if(Math.abs(next-id)===1) return next-id
    if(Math.abs(id-prev)===1) return id-prev
    return 1
  }
  orient(id) {
    const i=this.order.indexOf(id)
    const target=i<0?this.neighbors[id][Math.floor(this.rng()*this.neighbors[id].length)]:this.order[i+1]??-1
    const dir=i<0 && target===id-1?-1:this.orientation(id)
    const vertical=target<0?1:this.at(target).row-this.at(id).row
    const direction=target<0?'◎':vertical===1?'↓':vertical===-1?'↑':dir===1?'→':'←'
    const slot=this.slots[id]
    Object.assign(slot,{target,direction,dir,vertical})
    slot.device.vertical=vertical
  }
  touch(id,space) {
    if(this.slots[id]) return false
    const targets=new Map()
    for(const order of this.options) {
      const i=order.indexOf(id)
      if(i<0) continue
      const next=order[i+1]??-1
      if(!targets.has(next)) targets.set(next,[])
      targets.get(next).push(order)
    }
    let best=-Infinity
    for(const [next,paths] of targets) {
      const score=(space.cells[next]?0:1)+.13*Math.log(paths.length)+this.rng()*.8
      if(score>best) {best=score;this.options=paths}
    }
    this.order=this.options[0]
    if(!this.deck.length) this.deck.push(...bag)
    const kind=this.deck.splice(Math.floor(this.rng()*this.deck.length),1)[0]
    this.slots[id]={id,device:starter(this.rng,kind),wear:new Float64Array(3)}
    this.orient(id)
    return true
  }
}

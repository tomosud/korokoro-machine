// Each link is based on a real catch. When its hardware disappears,
// history retained by an airborne ball cannot restore the deleted link.
export class Routes {
  constructor(board) {
    this.board=board
    this.edges=board.slots.map(()=>new Map())
    this.path=[]
    this.design=[]
    this.expansions=0
    this.nextSearch=0
    this.guide=new Int16Array(board.slots.length).fill(-1)
    this.next=new Int16Array(board.slots.length).fill(-1)
    this.dirty=false
    this.reroutes=0
    this.lastCut=-Infinity
  }
  record(from,to,success,length=1) {
    const edges=this.edges[from.id]
    let link=edges.get(to.id)
    if(!link) {
      link={length:0,wins:0,misses:0,goals:0}
      edges.set(to.id,link)
    }
    if(success) {
      link.wins++
      link.length+=(length-link.length)/Math.min(8,link.wins)
    }
    else link.misses++
    this.dirty=true
    return link
  }
  reward(history) {
    for(const link of new Set(history)) link.goals++
    this.dirty=true
  }
  cut(lost,time) {
    if(this.path.some(id=>lost.has(id))) {
      this.lastCut=time
      this.reroutes++
    }
    if(this.design.some(id=>lost.has(id))) this.design=[]
    for(const id of lost) {
      this.edges[id].clear()
      for(const edges of this.edges) edges.delete(id)
    }
    this.dirty=true
    this.update()
  }
  // Search only on handoff events, so rendering frequency cannot affect
  // evolution. Replace a stretch with a longer, tested, simple detour.
  extend(m) {
    if(m.handoffs<this.nextSearch) return
    this.nextSearch=m.handoffs+Math.min(48,Math.ceil(m.total*.75))
    this.update()
    const path=this.path
    if(!path.length) return
    const {slots}=this.board
    const weight=(a,b)=>{
      const e=this.edges[a].get(b)
      return e.length*e.wins/(e.wins+2*e.misses)
    }
    const index=new Map(path.map((id,i)=>[id,i]))
    const sum=[0]
    for(let i=1;i<path.length;i++) sum.push(sum.at(-1)+weight(path[i-1],path[i]))
    let gain=.15,route
    for(let i=0;i<path.length-1;i++) {
      const chain=[]
      function walk(id,distance) {
        for(const [next,edge] of m.board.routes.edges[id]) {
          if(!edge.wins || slots[next].avoid || chain.includes(next)) continue
          const score=distance+weight(id,next)
          const j=index.get(next)
          if(j!==undefined) {
            if(j<=i || j>i+chain.length+1) continue
            const extra=score-(sum[j]-sum[i])
            if(extra>gain) {
              gain=extra
              route=[...path.slice(0,i+1),...chain,...path.slice(j)]
            }
          } else if(chain.length<4) {
            chain.push(next)
            walk(next,score)
            chain.pop()
          }
        }
      }
      walk(path[i],0)
    }
    if(route) {
      this.expansions++
      this.design=route
      this.dirty=true
      this.update()
    }
  }
  // Work back from GOAL along tested connections. Positive costs keep
  // the preferred path loop-free. Successful deliveries reinforce it.
  update() {
    if(!this.dirty) return
    this.dirty=false
    const {slots,goal,start}=this.board
    const cost=new Float64Array(slots.length).fill(Infinity)
    const seen=new Uint8Array(slots.length)
    cost[goal]=0
    this.next.fill(-1)
    for(;;) {
      let id=-1,low=Infinity
      for(let j=0;j<cost.length;j++) if(!seen[j] && cost[j]<low) {
        id=j
        low=cost[j]
      }
      if(id<0) break
      seen[id]=1
      for(const from of slots[id].neighbors) {
        const link=this.edges[from].get(id)
        if(!link?.wins || seen[from]) continue
        const step=1+(3+5*link.misses)/(1+link.wins+2*link.goals)
        if(low+step<cost[from]) {
          cost[from]=low+step
          this.next[from]=id
        }
      }
    }
    this.path=this.design.slice()
    if(!this.path.length && this.next[start]!==-1) {
      for(let id=start;id!==-1;id=this.next[id]) this.path.push(id)
    }
    this.guide.set(this.next)
    for(let i=1;i<this.path.length;i++) this.guide[this.path[i-1]]=this.path[i]
  }
}

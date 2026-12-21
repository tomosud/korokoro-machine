// Each link is based on a real catch. When its hardware disappears,
// history retained by an airborne ball cannot restore the deleted link.
export class Routes {
  constructor(board) {
    this.board=board
    this.edges=board.slots.map(()=>new Map())
    this.path=[]
    this.next=new Int16Array(board.slots.length).fill(-1)
    this.dirty=false
    this.reroutes=0
    this.lastCut=-Infinity
  }
  record(from,to,success) {
    const edges=this.edges[from.id]
    let link=edges.get(to.id)
    if(!link) {
      link={wins:0,misses:0,goals:0}
      edges.set(to.id,link)
    }
    if(success) link.wins++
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
    for(const id of lost) {
      this.edges[id].clear()
      for(const edges of this.edges) edges.delete(id)
    }
    this.dirty=true
    this.update()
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
    this.path=[]
    if(this.next[start]!==-1) {
      for(let id=start;id!==-1;id=this.next[id]) this.path.push(id)
    }
  }
}

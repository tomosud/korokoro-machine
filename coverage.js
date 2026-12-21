// A source earns light only when another device actually catches its ball.
// The finish bin completes the last transfer to the collector.
export const activeSeconds=4

export function active(slot,time) {
  return time-slot.last<(slot.seconds??activeSeconds)
}

export function countActive(slots,time) {
  let count=0
  for(const s of slots) if(active(s,time)) count++
  return count
}

// Reservations distribute simultaneous launches. They never award activity.
export function choose(board,s,ball,time) {
  let best=-Infinity,target
  const budget=board.slots.length*.34+board.routes.design.length*.16-(board.pressure||0)*(ball.child?2.3:1.35)
  const rush=ball.hops>=budget || ball.express
  if(rush && (ball.express || !board.pressure) && ball.hops<board.slots.length*1.5) {
    board.routes.update()
    const route=ball.express ? board.routes.guide:board.routes.next
    const learned=board.slots[route[s.id]]
    if(learned && !learned.avoid) return learned
  }
  for(const id of s.neighbors) {
    const dest=board.slots[id]
    const distance=board.distance(id)
    const age=Math.min(s.seconds+6,time-dest.last)
    const missed=dest.device ? 0:3
    const novelty=ball.visits[id]===0 ? 2:0
    const progress=board.distance(s.id)-distance
    const link=board.routes.edges[s.id].get(id)
    const trust=link ? (link.wins+link.goals)/(2+link.wins+link.goals+link.misses):0
    const length=link?.length||0
    const score=age+missed+novelty*1.6+progress*(rush?(ball.express?45:9):.42)+trust*2.8+length*.75
      - (dest.avoid && ball.hops<board.slots.length*1.5 ? 130:0)
      -dest.incoming*8-(dest.device?.busyUntil>time?6:0)-(id===ball.previous?4:0)
      +.8*Math.sin(ball.phase+id*3.7)
    if(score>best) {best=score;target=dest}
  }
  return target
}

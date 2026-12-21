// A source earns light only when another device actually catches its ball.
// The finish bin completes the last transfer to the collector.
export const activeSeconds=4

export function active(slot,time) {
  return time-slot.last<activeSeconds
}

export function countActive(slots,time) {
  let count=0
  for(const s of slots) if(active(s,time)) count++
  return count
}

// Reservations distribute simultaneous launches. They never award activity.
export function choose(board,s,ball,time) {
  let best=-Infinity,target
  const rush=ball.hops>=board.slots.length*.50 || (ball.express && ball.hops>=2)
  for(const id of s.neighbors) {
    const dest=board.slots[id]
    const distance=board.distance(id)
    const age=Math.min(10,time-dest.last)
    const missed=dest.device ? 0:3
    const novelty=ball.visits[id]===0 ? 2:0
    const progress=board.distance(s.id)-distance
    const score=age+missed+novelty+progress*(rush?45:.42)
      -dest.incoming*8-(dest.device?.busyUntil>time?6:0)-(id===ball.previous?4:0)
      +.8*Math.sin(ball.phase+id*3.7)
    if(score>best) {best=score;target=dest}
  }
  return target
}

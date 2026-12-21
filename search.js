import {trajectory,aperture} from './physics.js?v=792c0f2052b3'

export function random(seed) {
  let s=seed>>>0
  return () => ((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
}

// Calibrate horizontal landing error with 20 slightly different inputs.
// The first attempt is visible. Measurements are reused on later shots.
export function aim(s,dest,b,experience) {
  const d=s.device
  const kind=d.kinds.at(-1)
  const plan=trajectory(s,dest,b)
  const bias=.19*Math.sin(11*s.x+7*s.y+kind)+.027*b.spin
  if(!d.attempts) d.trim=experience[kind]
  const spread=.065+.012*b.mass
  let error
  for(let j=0;j<4;j++) {
    error=bias+d.trim
    let wins=0
    for(let i=0;i<20;i++) {
      const offset=spread*(i-9.5)/9.5
      const x=b.x+(plan.vx+(error+offset)/plan.duration)*plan.duration+
        .5*plan.ax*plan.duration**2
      if(Math.abs(x-dest.x)<=aperture) wins++
    }
    d.attempts++
    d.wins=wins
    if(wins>=18) break
    d.trim-=error*.84
    if(d.attempts===1) break
  }
  if(d.wins>=18) experience[kind]=.85*experience[kind]+.15*d.trim
  plan.vx+=error/plan.duration
  return plan
}

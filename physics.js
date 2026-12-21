import {gravity} from './devices.js?v=3b9721d599ce'

export const radius=.027
export const aperture=.16

// The exit paddle supplies work for a lift. For a lower receiver the
// plate opens and the marble leaves horizontally without a vertical kick.
export function trajectory(s,dest,b) {
  const dy=dest.y-b.y
  const lift=(.175+.035*Math.sin(b.phase))/Math.sqrt(b.mass)
  const vy=dy>0 ? 0:-Math.sqrt(2*gravity*(lift-dy))
  const duration=(Math.sqrt(vy*vy+2*gravity*dy)-vy)/gravity
  const ax=.17*b.spin/b.mass
  return {vy,duration,ax,vx:(dest.x-b.x)/duration-.5*ax*duration}
}
export function advanceFlight(b,dt) {
  b.x+=(b.vx+.5*b.ax*dt)*dt
  b.y+=(b.vy+.5*gravity*dt)*dt
  b.vx+=b.ax*dt
  b.vy+=gravity*dt
  b.phase+=b.spin*dt*10
}

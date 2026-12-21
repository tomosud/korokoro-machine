import {BALANCE,BELT,LIGHT,HEAVY,RANDOM} from './devices.js?v=8d364fabff18'

export const radius=.027
export const gravity=8
export const aperture=.16

// Use the same ballistic model for trials and visible flights. The powered
// cradle compensates for height, while mass and spin change the arc.
export function trajectory(s,dest,b) {
  const dy=dest.y-b.y
  let lift=[.22,.145,.29,.24,.12,.34][s.device.kind]
  if(s.device.kind===RANDOM) lift+=.11*b.spin
  if(s.device.kind===BELT) lift+=.03*Math.sin(b.phase)
  if(s.device.kind===BALANCE) lift+=.035/b.mass
  if(s.device.kind!==HEAVY && s.device.kind!==LIGHT) lift/=Math.sqrt(b.mass)
  const peak=lift+Math.max(0,-dy)
  const vy=-Math.sqrt(2*gravity*peak)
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

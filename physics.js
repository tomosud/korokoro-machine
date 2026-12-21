export const hz = 240
export const radius = .05
export const start = { x:.18, y:0, vx:0, vy:0 }

// Rail parameters describe the locus of the ball centre, positive y down.
export function run(part, input = start) {
  const { left, height, x:end, y:lip } = part
  const slope = (lip-height)/(end-left)
  const surface = x => height+(x-left)*slope
  let { x,y,vx,vy } = input
  let rolling = false, released = false
  const frames = []
  const dt = 1/hz
  for (let i=0; i<3*hz; ++i) {
    frames.push({ x,y,vx,vy,rolling })
    if (x>=1 || y>=1 || x<0 || y<0) break
    if (rolling) {
      // Tangential gravity, including rotational inertia of a solid sphere.
      vx += 8*dt*slope/(1+slope*slope)*5/7
      x += vx*dt
      y = surface(x)
      vy = vx*slope
      if (x>=end) {
        x = end
        y = lip
        rolling = false
        released = true
      }
    } else {
      const gap = y-surface(x)
      x += vx*dt
      y += vy*dt+4*dt*dt
      vy += 8*dt
      if (!released && x>=left && x<=end && gap<=0 && y>=surface(x)) {
        y = surface(x)
        vx = (vx+vy*slope)/(1+slope*slope)
        vy = vx*slope
        rolling = true
      }
    }
  }
  return frames
}

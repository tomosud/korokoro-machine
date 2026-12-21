import { run,hz } from './physics.js'
import { draw,grid } from './draw.js'
const rail = {left:.04,height:.39,x:.87,y:.76}
const frames = run(rail)
function tick(t) {
  const ball = frames[Math.floor(t*hz/1000)%frames.length]
  grid(8,5)
  draw(rail,ball)
  document.querySelector('output').value = ball.rolling ? '転がり中' : '落下中'
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

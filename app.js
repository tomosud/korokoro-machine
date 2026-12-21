import {hz} from './physics.js'
import {draw,grid} from './draw.js'
import {random,search} from './search.js'
const rng=random(Number(new URLSearchParams(location.search).get('seed')||Date.now()))
const attempts=search(rng)
let i=0,frame=0,last=0
function tick(t) {
  frame+=Math.min(80,t-last)*hz/1000
  last=t
  const {parts,trial,wins}=attempts[i]
  const ended=frame>=trial.frames.length
  grid(8,5)
  draw(parts,trial.frames[Math.floor(frame)])
  document.querySelector('output').value = '試行 '+(i+1)+'　'+(ended ? wins+'/20 '+(wins>=18?'完成':'調整中'):'測定中')
  if(frame>=trial.frames.length+hz*.35) {
    if(i<attempts.length-1) i++
    frame=0
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)

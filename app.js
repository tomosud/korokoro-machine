import {hz} from './physics.js?v=6342de0037f0'
import {render} from './draw.js?v=4fb5ac6213fe'
import {Machine,dimensions} from './machine.js?v=6399b112261a'

const $=selector=>document.querySelector(selector)
const canvas=$('canvas')
let lastNote=-Infinity
let machine, last=0, speed=1, paused=false, audio, sound=false

function restart(fresh=false) {
  const url=new URL(location.href)
  const seed=url.searchParams.get('seed')
  const number=fresh || !/^\d{1,10}$/.test(seed) ? crypto.getRandomValues(new Uint32Array(1))[0] : Number(seed)>>>0
  const {cols,rows}=dimensions(canvas.clientWidth,canvas.clientHeight)
  machine=new Machine(number,cols,rows)
  url.searchParams.set('seed',number)
  history.replaceState(null,'',url)
  $('progress').max=machine.total
  setPaused(false)
}

function setPaused(value) {
  paused=value
  const play=$('#play')
  play.querySelector('path').setAttribute('d',paused?'M8 5l10 7-10 7z':'M8 6v12M16 6v12')
  const label=paused?'再開':'一時停止'
  play.title=label+'（スペース）'
  play.setAttribute('aria-label',label)
  update()
}

$('#play').onclick=()=>setPaused(!paused)
$('#reset').onclick=()=>restart(true)
window.addEventListener('keydown',e=>{
  if(e.code==='Space' && !e.repeat && !e.target.closest('button')) {
    e.preventDefault()
    setPaused(!paused)
  }
})
for(const button of document.querySelectorAll('#speed button')) {
  button.onclick=()=>{
    $('#speed [aria-pressed=true]').setAttribute('aria-pressed',false)
    button.setAttribute('aria-pressed',true)
    speed=parseInt(button.textContent,10)
  }
}
$('#full').hidden=!document.fullscreenEnabled
$('#full').onclick=()=>document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
document.addEventListener('fullscreenchange',()=>{
  const name=document.fullscreenElement?'全画面を終了':'全画面'
  $('#full').title=name
  $('#full').setAttribute('aria-label',name)
})
$('#sound').onclick=async()=>{
  audio??=new AudioContext()
  await audio.resume()
  sound=!sound
  $('#sound').setAttribute('aria-pressed',String(sound))
  $('#sound').title=sound?'音をオフ':'音をオン'
  $('#waves').setAttribute('d',sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'m16 10 5 5m0-5-5 5')
  if(sound) note(660)
}

function note(frequency) {
  const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime
  osc.frequency.value=frequency
  gain.gain.setValueAtTime(.0001,t)
  gain.gain.exponentialRampToValueAtTime(.07,t+.006)
  gain.gain.exponentialRampToValueAtTime(.0001,t+.18)
  osc.connect(gain).connect(audio.destination)
  osc.start(t)
  osc.stop(t+.2)
}

function hitNote(part,index) {
  const frequency=part.kind==='spring'?660:part.kind==='paddle'?440:330
  note(frequency*2**((index%5)/12))
}

function update() {
  const {total,cells,laps,playing,index,candidate,current,frame}=machine
  canvas.dataset.laps=laps
  canvas.dataset.balls=machine.balls.length
  $('#mode').textContent=paused?'一時停止':playing?'通し運転':'組み立て中'
  $('#count').textContent=cells.length+' / '+total
  $('progress').value=cells.length
  const {trial,wins}=current
  const end=frame>=trial.frames.length
  const status=end ? (wins>=18 && trial.ok?'完成':'再調整') : '試行 '+(candidate+1)
  $('output').value=playing ? '走行中 '+machine.balls.length+' 球　 ゴール '+laps+' 球' :
    'マス '+(index+1)+'　 '+status+'　 通過 '+trial.hits.length+'/'+current.parts.length+'　 成功 '+wins+'/20（'+wins*5+'%）'
  render(machine)
}

function tick(t) {
  if(!paused && !document.hidden) {
    const before=machine.current, frame=machine.frame
    const seconds=Math.min(80,t-last)/1000*speed
    machine.advance(seconds)
    const {current,index}=machine
    if(sound && !machine.playing) {
      const hit=current.trial.hits.findIndex(h=>h.time>(before===current?frame:-1) && h.time<=machine.frame)
      if(hit>=0) hitNote(current.parts[hit],index)
    } else if(sound && t-lastNote>90) {
      // Keep the chimes distinct even at 10× with many simultaneous hits.
      for(const ball of machine.balls) {
        const trial=machine.route[ball.index]
        const hit=trial.hits.findIndex(h=>h.time<=ball.frame && h.time>ball.frame-seconds*hz)
        if(hit<0) continue
        hitNote(machine.cells[ball.index].parts[hit],ball.index)
        lastNote=t
        break
      }
    }
    update()
  }
  last=t
  requestAnimationFrame(tick)
}

window.addEventListener('resize',()=>render(machine))
restart()
requestAnimationFrame(tick)

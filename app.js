import {devices,effect,onDevice,SPLIT,forkDelay,gravity} from './devices.js?v=3b9721d599ce'
import {paint} from './paint.js?v=46b603e78f9b'
import {render,ball,pointer} from './draw.js?v=eaca2f3e0300'
import {Machine,dimensions} from './machine.js?v=03616e1f189a'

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
  if(!learning.open && !catalog.open && e.code==='Space' && !e.repeat && !e.target.closest('button')) {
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

function update() {
  const {total,lit,laps,clears,time,lastClear,blasts,board}=machine
  $('#count').textContent=lit+' / '+total
  $('progress').value=lit
  $('#laps').textContent=laps
  $('#clears').textContent=clears
  const celebrating=time-lastClear<1.5
  $('.clears').classList.toggle('success',celebrating)
  const routes=board.routes,known=routes.path.length>0
  const cut=time-routes.lastCut<2
  $('#mode').textContent=paused?'一時停止':celebrating?'全点灯ゴール！':
    lit===total?'全マス点灯':cut?'迂回中':known?'あと '+(total-lit)+' マス':'学習中'
  $('output').value=cut?(known?'別の道を見つけました':'新しい道を探しています'):
    blasts.length?'次の球で組み直します':celebrating?'全マス点灯でゴール成功！':
    lit===total?'このままゴールへ！':known?'金の道をクリックして暗いマスへ球を回そう':
    '全マスが光っている間にゴールしよう'
  canvas.dataset.route=routes.path.join(',')
  canvas.dataset.laps=laps
  canvas.dataset.balls=machine.balls.length
  canvas.dataset.changes=machine.changes
  canvas.dataset.cols=machine.cols
  canvas.dataset.rows=machine.rows
  render(machine)
}

function tick(t) {
  if(!paused && !document.hidden) {
    const {laps,clears,lastCatch}=machine
    const seconds=Math.min(80,t-last)/1000*speed
    machine.advance(seconds)
    if(sound && t-lastNote>90) {
      const kind=machine.lastCatch?.device?.kind
      const tones=machine.clears>clears?[784,988,1175]:
        machine.laps>laps?[880]:lastCatch!==machine.lastCatch && kind!==undefined?
          [[440,523,784,660,247,880][kind]]:[]
      tones.forEach(note)
      if(tones.length) lastNote=t
    }
    update()
  }
  if(catalog.open) preview(t/1000)
  last=t
  requestAnimationFrame(tick)
}

const catalog=$('#catalog'),learning=$('#learning')
const previews=devices.map(device=>{
  const item=document.createElement('article'),icon=document.createElement('canvas')
  icon.width=400
  icon.height=210
  const title=document.createElement('strong')
  title.style.color=device.color
  title.textContent=device.name
  const desc=document.createElement('p')
  desc.textContent=device.text
  item.append(icon,title,desc)
  $('#list').append(item)
  return icon.getContext('2d')
})

function preview(t) {
  const clock=t*.68,elapsed=clock%2.25-.41
  for(const [kind,ctx] of previews.entries()) {
    const e=effect(kind,1,Math.floor(clock/2.25)%5,-.097)
    const rides=[],marbles=[]
    for(const delayed of (kind===SPLIT?[false,true]:[false])) {
      if(delayed && elapsed<e.gateAt) continue
      const flight=elapsed-e.duration-(delayed?forkDelay:0)
      const p=onDevice(e,Math.max(0,elapsed),delayed)
      if(elapsed<0) p.y=.5*gravity*(.41+elapsed)**2-.5*gravity*.41**2
      else if(flight<0) rides.push({e,elapsed,delayed})
      else {
        p.x+=flight*.92
        p.y+=flight*(-3.1+.5*gravity*flight)
      }
      marbles.push({...p,phase:p.x/.03,mass:elapsed>=e.gateAt?e.mass:1,child:delayed})
    }
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,400,210)
    ctx.setTransform(268,0,0,268,133,77)
    const fired=e.duration+(kind===SPLIT && elapsed>=e.duration+forkDelay?forkDelay:0)
    paint(ctx,{kind,fired,lean:1},rides,elapsed)
    for(const p of marbles) ball(ctx,p)
  }
}

function report() {
  const m=machine
  $('#summary').textContent='最多同時点灯 '+m.best+'/'+m.total+'　道を切った回数 '+m.board.routes.reroutes+' 回'
}
let resume=false
for(const [button,dialog] of [['#guide',catalog],['#report',learning]]) {
  $(button).onclick=()=>{
    resume=!paused
    setPaused(true)
    if(dialog===learning) report()
    dialog.showModal()
  }
  dialog.onclose=()=>{if(resume) setPaused(false)}
}
canvas.onpointermove=e=>{
  const p=pointer(machine,e)
  machine.hover=p.id>=0?p:null
  if(paused) render(machine)
}
canvas.onpointerleave=()=>{
  machine.hover=null
  if(paused) render(machine)
}
let clickOrigin
canvas.onpointerdown=e=>{
  clickOrigin=e.button===0 ? pointer(machine,e):null
}
canvas.onpointercancel=()=>{clickOrigin=null}
canvas.onclick=e=>{
  const p=pointer(machine,e)
  const origin=clickOrigin
  clickOrigin=null
  if(!origin || p.id<0 || Math.hypot(p.x-origin.x,p.y-origin.y)>.1) return
  machine.hover=null
  machine.blast(p.x,p.y)
  if(sound) note(81)
  update()
}
window.addEventListener('resize',()=>render(machine))
restart()
requestAnimationFrame(tick)

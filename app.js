import {Sound} from './audio.js?v=0ea0e45ede08'
import {shortNames as names,devices,effect,onDevice,SPLIT,forkDelay,gravity} from './devices.js?v=6b481b8debc5'
import {paint} from './paint.js?v=19de0b793229'
import {render,ball,pointer} from './draw.js?v=6f7a699c6b6c'
import {Machine,dimensions} from './machine.js?v=53a4a0eb6ec5'

const $=selector=>document.querySelector(selector)
const canvas=$('canvas')

let machine, last=0, speed=1, paused=false, audio, sound=false

function restart(fresh=false) {
  const url=new URL(location.href)
  const seed=url.searchParams.get('seed')
  const number=fresh || !/^\d{1,10}$/.test(seed) ? crypto.getRandomValues(new Uint32Array(1))[0] : Number(seed)>>>0
  const {cols,rows}=dimensions(canvas.clientWidth,canvas.clientHeight)
  machine=new Machine(number,cols,rows)
  machine.onEvent=(...event)=>{if(sound) audio.play(...event)}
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
  audio??=new Sound(new AudioContext())
  await audio.ctx.resume()
  sound=!sound
  $('#sound').setAttribute('aria-pressed',String(sound))
  $('#sound').title=sound?'音をオフ':'音をオン'
  $('#waves').setAttribute('d',sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'m16 10 5 5m0-5-5 5')
  audio.bus.gain.value=sound ? .36:0
}

let selected=-1
const cells=[]
for(let row=-1;row<6;row++) for(let col=-1;col<6;col++) {
  const el=document.createElement('span')
  if(row<0 || col<0) {
    const id=Math.max(row,col)
    el.textContent=id<0?'↘':names[id][0]
    el.style.color=devices[id]?.color||'#65747c'
    el.title=devices[id]?.name||''
  } else {
    const i=row*6+col
    cells.push(el)
    if(row!==col) {
      el.className='pair'
      el.onmouseenter=()=>{selected=i;showPair()}
      el.onmouseleave=()=>{selected=-1;showPair()}
    }
  }
  $('#matrix').append(el)
}
function showPair() {
  const stat=machine.board.evolution.pairs[selected]
  $('#pair').textContent=stat?
    names[Math.floor(selected/6)]+' → '+names[selected%6]+'　'+stat.n+' 回':
    '縦が前の部品、横が次の部品'
}
let displayed,steps,goals,changes
function dashboard(m) {
  const e=m.board.evolution
  const reset=displayed!==e
  if(reset || goals!==m.laps) {
    $('#longest').textContent=m.longest?m.longest.toFixed(1):'—'
    $('#recent').textContent=m.laps?m.lastDistance.toFixed(1):'—'
    const y=n=>(66-62*n/m.longest).toFixed(1)
    $('#bars').setAttribute('d',m.distances.map((d,i)=>'M'+(2+3.1*i)+' 66V'+y(d.length)).join(''))
    $('#peak').setAttribute('d',m.distances.map((d,i)=>(i?'L':'M')+(2+3.1*i)+' '+y(d.record)).join(''))
  }
  if(reset || steps!==e.trials || goals!==m.laps) {
    e.pairs.forEach(({value,n},i)=>{
      if(i%7===0) return
      const l=18+Math.min(59,Math.max(0,(value-2.2)*36))
      cells[i].style.backgroundColor=n?'hsl(167 75% '+l+'%)':'#192327'
    })
    steps=e.trials
    goals=m.laps
    showPair()
  }
  $('#routeSize').textContent='金の道　'+m.board.routes.path.length+' マス'
  if(reset || changes!==e.changes) {
    $('#generation').textContent=e.changes
    changes=e.changes
  }
  displayed=e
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
  dashboard(machine)
  const record=time-machine.recordAt<2
  $('#mode').textContent=paused?'一時停止':record?'最長記録を更新！':cut?'迂回中':
    celebrating?'全点灯ゴール！':lit===total?'全マス点灯':known?'経路を改良中':'探索中'
  $('output').value=cut?(known?'別の道を見つけました':'新しい道を探しています'):
    blasts.length?'次の球で組み直します':record?'新記録　'+machine.longest.toFixed(1)+' マス':
    known?'金の道を壊して、もっと遠回りさせよう':'できるだけ長い距離を進んでゴールしよう'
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
    if(sound) audio.frame(machine.time,speed,machine.cols)
    const seconds=Math.min(80,t-last)/1000*speed
    machine.advance(seconds)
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
  if(sound) audio.frame(machine.time,speed,machine.cols)
  machine.blast(p.x,p.y)
  update()
}
window.addEventListener('resize',()=>render(machine))
restart()
requestAnimationFrame(tick)

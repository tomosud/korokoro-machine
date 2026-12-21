import {devices,effect,onDevice,SPLIT} from './devices.js?v=484c9767cc0d'
import {paint} from './paint.js?v=ca4df24433a1'
import {hz} from './physics.js?v=87e3f3e57b21'
import {render,ball,pointer} from './draw.js?v=6976e3cdf712'
import {Machine,dimensions} from './machine.js?v=0add0722a7fa'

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
  machine.map=$('#heat').getAttribute('aria-pressed')==='true'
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

function hitNote(part,index) {
  const frequency=[440,523,784,660,247,880][part.kind] ?? 330
  note(frequency*2**((index%5)/12))
}

function update() {
  const {total,length,laps,index,candidate,current,frame,space,fault,stats,working,repairing}=machine
  const playing=!working
  $('#area').textContent=(100*space.filled/space.tiles.length).toFixed(1)+'%'
  $('#seen').textContent=space.count+'/'+total
  $('#repairs').textContent=machine.repairs
  $('#score').textContent=machine.score.toLocaleString('ja')
  $('#event').textContent=fault ?
    'マス '+(fault.index+1)+'　'+fault.name+'破損　落下 '+stats[fault.index].filter(Boolean).length+'/'+stats[fault.index].length :
    playing ? '越境した球の衝突 '+machine.crossings+' 回' :
    current.genes ? (current.inherited?'学習した設計':'新しい設計')+'　耐衝撃 '+current.survived+'/'+current.stress :
    '到着した球で試験中'
  canvas.dataset.laps=laps
  canvas.dataset.balls=machine.balls.length
  $('#device').textContent=index<0?'':devices[machine.slot(index).device.kind].name+' '+machine.slot(index).direction
  $('#device').hidden=!!playing
  $('#mode').textContent=paused?'一時停止':repairing?'再構築中':playing?'通し運転':'組み立て中'
  $('#count').textContent=machine.coverage+' / '+length
  $('progress').max=length
  canvas.dataset.start=machine.board.start
  canvas.dataset.goal=machine.board.goal
  canvas.dataset.changes=machine.changes
  canvas.dataset.cols=machine.cols
  canvas.dataset.rows=machine.rows
  if(machine.blasts.length) $('#event').textContent=machine.blasts.at(-1).auto?'通過不能 → 自己破壊':'爆破 → 経路を再探索'
  $('progress').value=machine.coverage
  if(index<0) {
    if(!machine.blasts.length) $('#event').textContent='スタートから球を投入'
    $('#mode').textContent=paused?'一時停止':repairing?'再構築中':'準備中'
    $('output').value=''
    render(machine)
    return
  }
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
    if(sound && machine.working) {
      const hit=current.trial.hits.findIndex(h=>h.time>(before===current?frame:-1) && h.time<=machine.frame)
      if(hit>=0) hitNote(current.parts[hit],index)
    } else if(sound && t-lastNote>90) {
      // Keep the chimes distinct even at 10× with many simultaneous hits.
      for(const ball of machine.balls) {
        const trial=ball.trial
        const hit=trial.hits.findIndex(h=>h.time<=ball.frame && h.time>ball.frame-seconds*hz)
        if(hit<0) continue
        hitNote(machine.cells[ball.index].parts[hit],ball.index)
        lastNote=t
        break
      }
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
  for(const [kind,ctx] of previews.entries()) {
    const e=effect(kind,1,Math.floor(t/2.6)%5)
    const u=(t%2.6-.58)/.94
    const pos=onDevice(kind,e,-.105,Math.min(1,Math.max(0,u)))
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,400,210)
    ctx.setTransform(585,0,0,585,200,106)
    paint(ctx,kind,t,u,u>1?Math.max(0,1-(u-1)*4):pos.turn)
    const f=(u-1)*.46
    if(u<0) pos.y=-.56*u*u
    if(u>1) {
      pos.x+=f*.62
      pos.y+=e.vy*f+4*f*f
    }
    ball(ctx,{...pos,phase:t*6,mass:u>.5?e.mass:1})
    if(kind===SPLIT && u>0) ball(ctx,{x:-.105+.20*u,y:.102*u+.07*u*u})
  }
}

function report() {
  const m=machine
  $('#summary').textContent='装置 '+m.reward+' 点　通過域 '+m.space.reward+' 点　合計 '+m.score+' 点'
  $('#history').textContent=m.events.join('\n')||'まだ故障はありません'
  const table=$('#elites')
  table.replaceChildren()
  for(const title of ['装置','低い弾道','高い弾道',...devices.flatMap((d,i)=>
    [d.name,...[0,1].map(lane=>m.memory.elites.get(i+':'+lane)?.reward??'—')])]) {
    const span=document.createElement('span')
    span.textContent=title
    table.append(span)
  }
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
$('#heat').onclick=()=>{
  machine.map=!machine.map
  $('#heat').setAttribute('aria-pressed',String(machine.map))
  render(machine)
}
let press=null
canvas.onpointerdown=e=>{
  if(e.button!==0 || press) return
  const p=pointer(machine,e)
  if(p.id<0) return
  e.preventDefault()
  press={...p,pointerId:e.pointerId,machine,moved:false}
  if(p.handle) {
    machine.drag={key:p.handle,id:p.id}
    canvas.style.cursor='grabbing'
  }
  // Window listeners also cover browsers without reliable pointer capture.
  if(canvas.setPointerCapture) {
    try {canvas.setPointerCapture(e.pointerId)} catch { /* already released */ }
  }
}

function previewDrag(p) {
  const drag=machine.drag
  if(Math.hypot(p.x-press.x,p.y-press.y)>=.08) press.moved=true
  if(drag) {
    drag.id=machine.board.dropTarget(drag.key,p.x,p.y,drag.id)
    render(machine)
  }
}

window.addEventListener('pointermove',e=>{
  if(!press) {
    if(e.target===canvas) {
      const p=pointer(machine,e)
      canvas.style.cursor=p.handle?'grab':p.id<0?'default':'crosshair'
    }
    return
  }
  if(press.pointerId!==e.pointerId) return
  if(!e.buttons || press.machine!==machine) return finishPress()
  previewDrag(pointer(machine,e))
},true)

// Some webviews lose capture before dispatching pointerup. Commit the
// visible preview once. An interrupted click must never cause a blast.
function finishPress(e) {
  if(!press || (e && e.pointerId!==press.pointerId)) return
  const origin=press
  press=null
  canvas.style.cursor='default'
  if(origin.machine!==machine) return
  const drag=machine.drag
  machine.drag=null
  const p=e?.type==='pointerup'?pointer(machine,e):null
  if(drag) {
    // A release event can report the original coordinates after a drag.
    const target=p && p.id!==origin.id ?
      machine.board.dropTarget(drag.key,p.x,p.y,drag.id):drag.id
    if(target!==origin.id) machine.move(drag.key,target)
  } else if(p && p.id>=0 && !origin.moved && Math.hypot(p.x-origin.x,p.y-origin.y)<.08) {
    machine.blast(p.x,p.y)
    if(sound) note(81)
  }
  update()
}
window.addEventListener('pointerup',finishPress,true)
window.addEventListener('pointercancel',finishPress,true)
canvas.onlostpointercapture=finishPress
window.addEventListener('blur',()=>finishPress())
window.addEventListener('resize',()=>render(machine))
restart()
requestAnimationFrame(tick)

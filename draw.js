import {paint} from './paint.js?v=4547dd92e4f4'
import {radius} from './physics.js?v=db5638a0798b'
import {hz,onDevice} from './devices.js?v=8d364fabff18'
import {active,activeSeconds} from './coverage.js?v=cb9a08e181b4'
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
const lime='#c2fa72', cyan='#58e7d1'
const tau=Math.PI*2
let size,dpr

function line(x,y,a,b,color,width=.014) {
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.lineCap='round'
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.lineTo(a,b)
  ctx.stroke()
}

function dot(x,y,r,color) {
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.arc(x,y,r,0,tau)
  ctx.fill()
}

function grid(cols,rows) {
  dpr=devicePixelRatio
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)) {
    canvas.width=Math.round(w*dpr)
    canvas.height=Math.round(h*dpr)
  }
  ctx.setTransform(dpr,0,0,dpr,0,0)
  ctx.clearRect(0,0,w,h)
  size=Math.min((w-4)/cols,(h-4)/rows)
  ctx.translate((w-cols*size)/2,(h-rows*size)/2)
  ctx.scale(size,size)
  for(let x=0;x<=cols;x++) line(x,0,x,rows,'#202528',1/size)
  for(let y=0;y<=rows;y++) line(0,y,cols,y,'#202528',1/size)
  for(let x=0;x<=cols;x++) for(let y=0;y<=rows;y++) {
    dot(x,y,1.4/size,'#42494e')
  }
}

export function ball(ctx,b,r=radius) {
  const heavy=b.mass===2,light=b.mass===.5
  const color=b.miss?'#ff785e':heavy?'#ff8b59':light?'#7ee9ff':b.child?'#ff86c1':lime
  const scale=heavy?1.65:light?1.2:1.1
  ctx.save()
  ctx.translate(b.x,b.y)
  ctx.rotate(b.phase||0)
  ctx.shadowColor=color
  ctx.shadowBlur=8*(dpr||1)
  ctx.strokeStyle=color
  ctx.fillStyle=light?'#08141a':color
  ctx.beginPath()
  ctx.arc(0,0,r*scale,0,tau)
  ctx.fill()
  ctx.lineWidth=r*.33
  ctx.stroke()
  ctx.shadowBlur=0
  ctx.beginPath()
  ctx.arc(0,0,r*scale*.7,-1.9,-.3)
  ctx.strokeStyle=heavy?'#793114':'white'
  ctx.stroke()
  ctx.restore()
}

// Keep escaped balls visible beyond the board, down to the viewport edge.
const layer=document.createElement('div')
layer.setAttribute('aria-hidden','true')
layer.style.cssText='position:fixed;inset:0;pointer-events:none;overflow:hidden'
document.body.append(layer)

function marbles(m) {
  const bounds=canvas.getBoundingClientRect()
  const left=bounds.left+(bounds.width-size*m.cols)/2
  const top=bounds.top+(bounds.height-size*m.rows)/2
  let used=0
  for(const d of m.balls) {
    const color=d.miss?'#ff7665':d.child?'#ff86c1':lime
    d.trail.forEach((p,j)=>dot(p.x,p.y,.019*(1-j/10),color+'78'))
    if(d.x>=0 && d.x<=m.cols && d.y>=0 && d.y<=m.rows) {
      ball(ctx,d)
      continue
    }
    const x=left+size*d.x,y=top+size*d.y
    const r=radius*size*(d.mass===2?1.6:1.1)
    if(x < -r || x>innerWidth+r || y>innerHeight+r || y < -r) continue
    const el=layer.children[used++] ?? layer.appendChild(document.createElement('i'))
    el.style.cssText=`position:absolute;left:0;top:0;border-radius:50%;width:${r*2}px;height:${r*2}px;
      background:${color};box-shadow:0 0 10px ${color};transform:translate(${x-r}px,${y-r}px)`
  }
  while(layer.childElementCount>used) layer.lastChild.remove()
}

function tile(s,m) {
  const lit=active(s,m.time)
  const life=lit?1-(m.time-s.last)/activeSeconds:0
  const flash=Math.max(0,1-(m.time-s.last)/.32)
  const goal=s.id===m.board.goal
  const color=goal?'#ff90c7':cyan
  ctx.save()
  ctx.translate(s.col,s.row)
  if(lit) {
    ctx.globalAlpha=.09+life*.085+flash*.19
    ctx.fillStyle=color
    ctx.fillRect(.012,.012,.976,.976)
    ctx.globalAlpha=.27+flash*.6
    ctx.strokeStyle=color
    ctx.lineWidth=1.2/size
    ctx.strokeRect(.014,.014,.972,.972)
    ctx.globalAlpha=1
    line(.21,.89,.79,.89,'#163637',.021)
    line(.21,.89,.21+life*.58,.89,color,.021)
  }
  ctx.translate(s.x-s.col,s.y-s.row)
  const device=s.device
  if(goal) {
    ctx.globalAlpha=lit?1:.55
    line(-.18,-.02,-.105,.12,color,.02)
    line(-.105,.12,.105,.12,color,.02)
    line(.105,.12,.18,-.02,color,.02)
    dot(0,.04,.046,color)
  } else if(device) {
    const ride=m.balls.find(b=>b.ride?.s===s)?.ride
    const phase=ride?ride.elapsed*hz/ride.e.ticks:-1
    const turn=ride?onDevice(device.kind,ride.e,ride.entry,phase).turn:0
    const building=device.wins<18 && (ride || m.time-device.adjusted<.8)
    if(building) {
      ctx.save()
      ctx.rotate(m.time*3)
      ctx.beginPath()
      ctx.arc(0,0,.292,0,Math.PI*1.4)
      ctx.strokeStyle='#ffd168'
      ctx.lineWidth=.012
      ctx.stroke()
      ctx.restore()
    }
    ctx.globalAlpha=lit?1:building ? .78:.36
    ctx.scale(1.32,1.32)
    paint(ctx,device.kind,lit||ride?m.time:0,phase,turn)
  } else if(s.incoming) {
    ctx.strokeStyle='#88a0aa'
    ctx.lineWidth=.01
    ctx.setLineDash([.025,.045])
    ctx.beginPath()
    ctx.arc(0,0,.15,0,tau)
    ctx.stroke()
  }
  ctx.restore()
}

export function render(m) {
  if(canvas.clientHeight<10 || canvas.clientWidth<10) return
  grid(m.cols,m.rows)
  for(const s of m.board.slots) tile(s,m)
  markers(m)
  const elapsed=m.time-m.lastClear
  if(elapsed<1.2) {
    ctx.save()
    ctx.globalAlpha=.85*(1-elapsed/1.2)
    ctx.strokeStyle='#c2fa72'
    ctx.lineWidth=3/size
    ctx.strokeRect(.015,.015,m.cols-.03,m.rows-.03)
    ctx.restore()
  }
  marbles(m)
  explosions(m)
}
export function pointer(m,event) {
  const rect=canvas.getBoundingClientRect()
  const x=(event.clientX-rect.left-rect.width/2)/size+m.cols/2
  const y=(event.clientY-rect.top-rect.height/2)/size+m.rows/2
  const id=x>=0 && x<m.cols && y>=0 && y<m.rows?Math.floor(y)*m.cols+Math.floor(x):-1
  return {x,y,id}
}

function markers(m) {
  const b=m.board
  for(const key of ['start','goal']) {
    const start=key==='start',color=start?lime:'#ff90c7'
    const {col,row}=b.slots[b[key]]
    ctx.save()
    ctx.translate(col,row)
    const pulse=!start ? Math.max(0,1-(m.time-m.lastGoal)/.65):0
    ctx.fillStyle=color+(pulse>.25?'33':'0d')
    ctx.fillRect(0,0,1,1)
    ctx.lineWidth=(2+4*pulse)/size
    ctx.strokeStyle=color
    ctx.strokeRect(.012,.012,.976,.976)
    const f=Math.min(.137,16/size)
    ctx.translate(.5,.135)
    ctx.scale(f,f)
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.roundRect(-2.88,-.77,5.76,1.54,.36)
    ctx.fill()
    ctx.fillStyle='#071008'
    ctx.font='bold .91px system-ui,sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(start?'START':'GOAL',.5,0)
    if(start) {
      ctx.beginPath()
      ctx.moveTo(-2.16,-.4)
      ctx.lineTo(-1.48,0)
      ctx.lineTo(-2.16,.4)
      ctx.fill()
    } else {
      for(let j=0;j<3;j++) for(let i=0;i<4;i++)
        if((i+j)%2===0) ctx.fillRect(-2.2+i*.235,-.355+j*.235,.235,.235)
    }
    ctx.restore()
    if(pulse>0) {
      ctx.save()
      ctx.translate(col+.5,row+.85)
      ctx.globalAlpha=pulse
      ctx.fillStyle=color
      ctx.font='bold .18px system-ui,sans-serif'
      ctx.textAlign='center'
      ctx.fillText('+1',0,-.13-.18*(1-pulse))
      ctx.restore()
    }
  }
}

function explosions(m) {
  for(const e of m.blasts) {
    const t=Math.min(1,(m.time-e.time)/.78)
    const r=e.radius*(1-(1-t)**3)
    ctx.save()
    ctx.translate(e.x,e.y)
    const color='#ffad54'
    ctx.globalAlpha=(1-t)**2
    ctx.beginPath()
    ctx.arc(0,0,Math.max(.12,r),0,tau)
    ctx.strokeStyle=color
    ctx.lineWidth=.035
    ctx.stroke()
    ctx.fillStyle=color+'37'
    ctx.fill()
    ctx.globalAlpha=1-t
    for(let i=0;i<40;i++) {
      const a=i*2.4,dist=r*(.3+.85*(i%9)/8)
      const x=Math.cos(a)*dist,y=Math.sin(a)*dist+t*t*.52
      line(x*.87,y*.87,x,y,i%3?color:'#ffe7aa',.012+i%4*.006)
    }
    ctx.restore()
  }
}

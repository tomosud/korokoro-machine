import {paint} from './paint.js?v=ca4df24433a1'
import {radius,hz} from './physics.js?v=87e3f3e57b21'
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
const lime='#c2fa72', cyan='#59daf9'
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

function cellState(active,stopped,time) {
  ctx.save()
  if(active) {
    const glow=.5+.5*Math.cos(time*4)
    ctx.fillStyle='rgba(183,255,92,'+(.055+.045*glow)+')'
    ctx.fillRect(0,0,1,1)
    ctx.lineWidth=1.6/size
    ctx.strokeStyle='rgba(194,250,114,'+(.42+.45*glow)+')'
    ctx.strokeRect(.014,.014,.972,.972)
    for(const x of [.014,.986]) for(const y of [.014,.986]) {
      line(x,y,x+(x>.5?-.14:.14),y,lime,3/size)
      line(x,y,x,y+(y>.5?-.14:.14),lime,3/size)
    }
  } else if(stopped) {
    ctx.beginPath()
    ctx.rect(0,0,1,1)
    ctx.clip()
    for(let i=1;i<16;i++) line(i/8,0,i/8-1,1,'#99a5b713',1/size)
  }
  ctx.restore()

  // Keep the label upright, clear of the outlet on either side.
  ctx.save()
  ctx.translate(.5,.9)
  const f=Math.min(active ? .135:.112,(active?14:12)/size)
  ctx.scale(f,f)
  const w=active?4.55:3.65
  const color=active?lime:stopped?'#a4adba':'#88b3c9'
  ctx.beginPath()
  ctx.roundRect(-w/2,-.66,w,1.32,.3)
  ctx.fillStyle=active?color:stopped?'#23272c':'#10212c'
  ctx.fill()
  ctx.fillStyle=active?'#122103':color
  ctx.font='bold .88px system-ui,sans-serif'
  ctx.textBaseline='middle'
  ctx.textAlign='center'
  ctx.fillText(active?'構築中':stopped?'停止':'待機',.43,.03)
  ctx.translate(-w/2+.65,0)
  if(stopped) {
    for(const x of [-.16,.16]) line(x,-.22,x,.22,color,.15)
  } else {
    ctx.rotate(active?time*4:0)
    ctx.beginPath()
    ctx.arc(0,0,.282,0,active?tau*.72:tau)
    ctx.strokeStyle=ctx.fillStyle
    ctx.lineWidth=.122
    ctx.stroke()
    if(!active) {
      line(0,0,0,-.15,color,.07)
      line(0,0,.116,.07,color,.07)
    }
  }
  ctx.restore()
}


// Dirt, chips and fractures are attached to the individual part, not the cell.
function patina(wear) {
  if(wear>=1) return '#ff604a'
  if(wear>=.78) return '#e37a45'
  if(wear>=.53) return '#bc9266'
  if(wear>=.3) return '#a0a6a1'
  return null
}
function damage(x,y,wear,broken) {
  if(wear<.25 && !broken) return
  ctx.save()
  ctx.translate(x,y)
  for(let i=0;i<Math.min(8,Math.floor(wear*9));i++) {
    const dx=.065*Math.sin(i*17),dy=.038*Math.cos(i*23)
    dot(dx,dy,.008,i%2?'#e1b489':'#38291e')
  }
  if(wear>.52) {
    for(const [color,width] of [['#1b0f09',.027],['#ffc792',.009]]) {
      line(-.015,-.045,.012,-.005,color,width)
      line(.012,-.005,-.016,.008,color,width)
      line(-.016,.008,.011,.055,color,width)
    }
  }
  if(broken) {
    dot(.04,-.088,.051,'#ff533c')
    line(.017,-.11,.063,-.065,'#240800',.014)
    line(.063,-.11,.017,-.065,'#240800',.014)
  }
  ctx.restore()
}

function arrow(slot,active,goal) {
  const v=slot.vertical
  const color=active?lime:'#b9cec2'
  ctx.save()
  if(!goal && slot.target>=0) {
    // The cell is already mirrored for leftward travel.
    ctx.save()
    ctx.translate(.5,.5)
    ctx.rotate(v*Math.PI/2)
    ctx.strokeStyle=active?'#c2fa7238':'#c0e1ec2c'
    ctx.lineWidth=.105
    ctx.lineJoin='round'
    ctx.lineCap='round'
    ctx.beginPath()
    ctx.moveTo(-.19,-.32)
    ctx.lineTo(.19,0)
    ctx.lineTo(-.19,.32)
    ctx.stroke()
    ctx.restore()
  }
  ctx.translate(v ? .874:.923,v===1 ? .918:v===-1 ? .082:.32)
  ctx.rotate(v*Math.PI/2)
  if(slot.target<0) {
    dot(0,0,.041,color)
    dot(0,0,.024,'black')
  } else {
    line(-.045,0,.04,0,color,.013)
    line(.004,-.035,.04,0,color,.013)
    line(.004,.035,.04,0,color,.013)
  }
  ctx.restore()
}

function support(p,age,wear,broken) {
  const color=patina(wear)||cyan
  const y=p.y+radius
  const kick=age>=0 && age<.24 ? Math.exp(-age*16) : 0
  line(p.left,p.height+radius,p.x,y,patina(wear)||'#668793',.013)
  if(p.stop) line(p.x+radius,p.y-.09,p.x+radius,p.y+.12,color,.018)
  if(p.motor==='paddle') {
    line(p.x-.1,y+.03,p.x+.02,y+(p.bent ? .09:-kick*.06),p.bent?'#ff5747':color,.021)
    dot(p.x-.1,y+.03,.023,'#628a99')
    dot(p.x-.1,y+.03,.01,'black')
  }
  if(p.motor==='spring') {
    const yy=y-.03*kick
    line(p.x-.045,yy,p.x+.045,yy,color,.018)
    for(let j=0;j<4;j++) {
      const dx=j%2===0 ? .025:-.025
      line(p.x+dx,yy+j*.02,p.x-dx,yy+(j+1)*.02,patina(wear)||'#618f9e',.011)
    }
  }
  damage(p.x-.03,y+.01,wear,broken)
}

export function ball(ctx,b,r=radius) {
  const heavy=b.mass===2,light=b.mass===.5
  const color=heavy?'#ff8b59':light?'#7ee9ff':lime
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

function marble(frames,end) {
  const b=frames[end]
  for(let j=20;j>0;j-=3) {
    const past=frames[end-j]
    if(past) dot(past.x,past.y,radius*(1-j/24),'#dcffac33')
  }
  ball(ctx,b)
}

// Keep escaped balls visible beyond the board, down to the viewport edge.
const layer=document.createElement('div')
layer.setAttribute('aria-hidden','true')
layer.style.cssText='position:fixed;inset:0;pointer-events:none;overflow:hidden'
document.body.append(layer)

function departures(m) {
  const bounds=canvas.getBoundingClientRect()
  const left=bounds.left+(bounds.width-size*m.cols)/2
  const top=bounds.top+(bounds.height-size*m.rows)/2
  let used=0
  for(const d of m.drops) {
    const x=left+size*d.x,y=top+size*d.y
    const r=radius*size*(d.mass===2?1.6:1.1)
    if(x < -r || x>innerWidth+r || y>innerHeight+r || y < -r) continue
    const el=layer.children[used++] ?? layer.appendChild(document.createElement('i'))
    const color=d.miss?'#ff7665':d.child?'#ff86c1':'#c2fa72'
    d.trail.forEach((p,j)=>dot(p.x,p.y,.018*(1-j/10),color+'68'))
    el.style.cssText=`position:absolute;left:0;top:0;border-radius:50%;width:${r*2}px;height:${r*2}px;
      background:${d.mass===.5?'#08141a':color};border:1.5px solid ${color};box-shadow:0 0 10px ${color};transform:translate(${x-r}px,${y-r}px)`
  }
  while(layer.childElementCount>used) layer.lastChild.remove()
  for(const impact of m.impacts) {
    const t=(m.time-impact.time)/.48
    ctx.globalAlpha=1-t
    const n=impact.energy>9?10:5
    for(let j=0;j<n;j++) {
      const a=j*tau/n
      const length=(n===10 ? .23:.12)*(t+.3)
      const dx=Math.cos(a)*length,dy=Math.sin(a)*length
      line(impact.x+.6*dx,impact.y+.6*dy,impact.x+dx,impact.y+dy,n===10?'#ff7953':'#fdedac',.013)
    }
    ctx.globalAlpha=1
  }
}

function trail(frames,end,active) {
  ctx.beginPath()
  for(let j=0;j<=end;j+=3) ctx.lineTo(frames[j].x,frames[j].y)
  ctx.strokeStyle=active?'#c2fa7290':'#8ca6bb54'
  ctx.lineWidth=1.2/size
  ctx.setLineDash([1/size,4/size])
  ctx.stroke()
  ctx.setLineDash([])
}

export function render(m) {
  const {cols,rows,index,cells,current,frame}=m
  if(canvas.clientHeight<10 || canvas.clientWidth<10) return
  grid(cols,rows)
  const b=m.board
  if(index<0) {
    const {row,col,dir}=b.at(b.start)
    ball(ctx,{x:col+(dir===1 ? .125:.875),y:row-.12*(1-((m.time-m.intro+.42)/.42)**2),mass:1})
  }
  const streams=Array.from({length:m.total},()=>[])
  for(const b of m.balls) streams[b.index].push(b)
  for(const slot of b.slots) {
    if(!slot) continue
    const {row,col,dir}=m.board.at(slot.id),back=dir<0
    const i=b.order.indexOf(slot.id)
    const active=m.working && i===index, cell=active?current:cells[i]??slot.cell
    ctx.save()
    ctx.translate(col,row)
    if(m.map) for(let j=0;j<25;j++) {
      if(m.space.tiles[slot.id*25+j]) {
        ctx.fillStyle='#52ddca10'
        ctx.fillRect(j%5*.2,Math.floor(j/5)*.2,.197,.197)
      }
    }
    if(active || !cells[i]) cellState(active,i<0,m.time)
    const failed=m.fault?.index===i?m.fault.part:-1
    if(cells[i] || (active && size>=94)) {
      ctx.fillStyle=active?lime:'#70818c'
      ctx.font='500 '+Math.max(.069,10/size)+'px ui-monospace,monospace'
      ctx.fillText(String(i+1).padStart(2,'0'),.055,.935)
    }
    if(back) {
      ctx.translate(1,0)
      ctx.scale(-1,1)
    }
    const list=streams[i]??[]
    if(!active && !cells[i]) ctx.globalAlpha=i<0 ? .42:.72
    arrow(slot,active,slot.id===b.goal)
    if(active) list.push({trial:current.trial,frame})
    const p=slot.device
    if(cell) {
      const {frames,down,up}=active ? current.trial : cell.paths[0]
      const end=active ? Math.min(Math.floor(frame),frames.length-1) : frames.length-1
      if(active || cells[i]) trail(frames,end,active)
      cell.parts.forEach((part,j)=>{
        if(part.initial) return
        let age=Infinity
        for(const b of list) {
          const t=(b.frame-b.trial.hits[j]?.time)/hz
          if(t>=0 && t<age) age=t
        }
        support(part,age,slot.wear[j],failed===j)
      })
      if(active) {
        if(down || up) line(.805,up?0:1,.945,up?0:1,lime,.016)
        else line(1,.25,1,.39,lime,.016)
      }
    }
    let phase=-1, turn=0
    for(const b of list) {
      const h=b.trial.hits[b.trial.hits[0]?.held ? 0:1]
      if(!h?.held) continue
      const t=1+(b.frame-h.time)/h.held
      if(t>=0 && t<1.35) {
        phase=t
        turn=t>=1?1-(t-1)/.35:b.trial.frames[Math.floor(b.frame)]?.turn??0
      }
    }
    for(const d of m.drops) if(d.ride && d.last===slot.id) {
      phase=d.ride.tick/d.ride.e.ticks
      turn=d.turn||0
    }
    ctx.save()
    ctx.translate(p.x,p.y)
    if(!cell && phase<0) ctx.globalAlpha=.85
    if(failed===1) ctx.rotate(.23)
    paint(ctx,p.kind,i<0 && phase<0?0:m.time,phase,turn,back?-1:1,patina(slot.wear[1]))
    ctx.restore()
    damage(p.x,p.y+.03,slot.wear[1],failed===1)
    for(const b of list) {
      const frames=b.trial.frames
      if(b.frame<frames.length) marble(frames,Math.floor(b.frame))
    }
    ctx.restore()
  }
  ctx.save()
  markers(m)
  explosions(m)
  departures(m)
  ctx.restore()
}

export function pointer(m,event) {
  const rect=canvas.getBoundingClientRect()
  const x=(event.clientX-rect.left-rect.width/2)/size+m.cols/2
  const y=(event.clientY-rect.top-rect.height/2)/size+m.rows/2
  const id=x>=0 && x<m.cols && y>=0 && y<m.rows?Math.floor(y)*m.cols+Math.floor(x):-1
  const handle=id===m.board.start?'start':id===m.board.goal?'goal':null
  return {x,y,id,handle}
}

function markers(m) {
  const b=m.board
  for(const key of ['start','goal']) {
    const start=key==='start',color=start?lime:'#ff90c7'
    const id=m.drag?.key===key && m.drag.id>=0 ? m.drag.id:b[key]
    const {col,row}=b.at(id)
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
      ctx.fillText('+1',0,-.22*(1-pulse))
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
    const color=e.auto?'#ff5440':'#ffb24c'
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

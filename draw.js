import {paint} from './paint.js?v=123a13f44f9c'
import {radius,hz} from './physics.js?v=22d55b27b875'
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

function brackets() {
  ctx.fillStyle='#c2fa7209'
  ctx.fillRect(0,0,1,1)
  for(const x of [0,1]) for(const y of [0,1]) {
    line(x,y,x+(x?-.105:.105),y,lime,1.8/size)
    line(x,y,x,y+(y?-.105:.105),lime,1.8/size)
  }
}


function support(p,age) {
  const y=p.y+radius
  const kick=age>=0 && age<.24 ? Math.exp(-age*16) : 0
  line(p.left,p.height+radius,p.x,y,'#668793',.013)
  if(p.stop) line(p.x+radius,p.y-.09,p.x+radius,p.y+.12,cyan,.018)
  if(p.motor==='paddle') {
    line(p.x-.1,y+.03,p.x+.02,y+(p.bent ? .09:-kick*.06),p.bent?'#ff5747':cyan,.021)
    dot(p.x-.1,y+.03,.023,'#628a99')
    dot(p.x-.1,y+.03,.01,'black')
  }
  if(p.motor==='spring') {
    const yy=y-.03*kick
    line(p.x-.045,yy,p.x+.045,yy,cyan,.018)
    for(let j=0;j<4;j++) {
      const dx=j%2===0 ? .025:-.025
      line(p.x+dx,yy+j*.02,p.x-dx,yy+(j+1)*.02,'#618f9e',.011)
    }
  }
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
  const streams=Array.from({length:m.total},()=>[])
  for(const b of m.balls) streams[b.index].push(b)
  for(let i=0;i<m.total;i++) {
    const row=Math.floor(i/cols), back=row%2
    const col=back ? cols-1-i%cols : i%cols
    const active=m.working && i===index, cell=active?current:cells[i]
    ctx.save()
    ctx.translate(col,row)
    if(m.map) for(let j=0;j<25;j++) {
      if(m.space.tiles[i*25+j]) {
        ctx.fillStyle='#52ddca10'
        ctx.fillRect(j%5*.2,Math.floor(j/5)*.2,.197,.197)
      }
    }
    if(active) brackets()
    if(m.fault?.index===i) {
      ctx.fillStyle='#ff563927'
      ctx.fillRect(0,0,1,1)
      ctx.strokeStyle='#ff6747'
      ctx.lineWidth=.019
      ctx.strokeRect(.01,.01,.98,.98)
    }
    ctx.fillStyle=active?lime:cell?'#70818c':'#444f57'
    ctx.font='500 '+Math.max(.069,10/size)+'px ui-monospace,monospace'
    ctx.fillText(String(i+1).padStart(2,'0'),.055,.935)
    const wear=Math.min(1,m.wear[i])
    if(wear>.02) {
      line(.34,.92,.72,.92,'#30373c',.02)
      line(.34,.92,.34+.38*wear,.92,wear>.8?'#ff7055':wear>.5?'#ffbe61':'#647d89',.02)
    }
    if(back) {
      ctx.translate(1,0)
      ctx.scale(-1,1)
    }
    const list=streams[i]
    if(active) list.push({trial:current.trial,frame})
    const p=m.initial[i]
    if(cell) {
      const {frames,down}=active ? current.trial : m.route[i]
      const end=active ? Math.min(Math.floor(frame),frames.length-1) : frames.length-1
      trail(frames,end,active)
      cell.parts.forEach((part,j)=>{
        if(part.initial) return
        let age=Infinity
        for(const b of list) {
          const t=(b.frame-b.trial.hits[j]?.time)/hz
          if(t>=0 && t<age) age=t
        }
        support(part,age)
      })
      if(active) {
        if(down) line(.805,1,.945,1,lime,.016)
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
    for(const d of m.drops) if(d.ride && d.last===i) {
      phase=d.ride.tick/d.ride.e.ticks
      turn=d.turn||0
    }
    ctx.save()
    ctx.translate(p.x,p.y)
    if(!cell && phase<0) ctx.globalAlpha=.85
    paint(ctx,p.kind,m.time,phase,turn,back?-1:1)
    ctx.restore()
    for(const b of list) {
      const frames=b.trial.frames
      if(b.frame<frames.length) marble(frames,Math.floor(b.frame))
    }
    ctx.restore()
  }
  ctx.save()
  departures(m)
  ctx.restore()
}

import {radius,hz} from './physics.js?v=6342de0037f0'
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
const lime='#c2fa72', cyan='#59daf9', pink='#ff86bd', amber='#ffb458'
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

function mechanism(p,age) {
  const y=p.y+radius
  const kick=age<0 || age>.5 ? 0 : Math.exp(-age*14)*Math.cos(age*26)
  const load=age<0 && age>-.09 ? 1+age/.09 : 0
  const tilt=p.angle ? Math.PI/2-p.angle : 0
  line(p.left,p.height+radius,p.x,y,cyan,.015)
  dot(p.left,p.height+radius,.012,cyan)
  if(p.stop) {
    line(p.x+radius,p.y-.095,p.x+radius,p.y+.18,cyan,.023)
    dot(p.x+radius,p.y-.095,.008,'white')
  } else if(p.kind==='spring') {
    ctx.save()
    ctx.translate(p.x,y)
    ctx.rotate(tilt*.55)
    const depth=.125+p.compression*.23
    const top=load*.035-kick*.035
    ctx.lineJoin='round'
    ctx.beginPath()
    ctx.moveTo(0,top)
    for(let i=1;i<=6;i++) ctx.lineTo(i%2?.042:-.042,top+(depth-top)*i/7)
    ctx.lineTo(0,depth)
    ctx.strokeStyle=amber
    ctx.lineWidth=.012
    ctx.stroke()
    line(-.046,depth,.046,depth,amber,.015)
    line(-.064,top,.064,top,amber,.023)
    ctx.restore()
  } else if(p.kind==='paddle') {
    const angle=.33-tilt*.24+kick*p.omega*.027-load*.35
    const x=p.x-.115, pivot=y+.034
    line(x,pivot,x+.166*Math.cos(angle),pivot-.166*Math.sin(angle),pink,.03)
    dot(x,pivot,.033,pink)
    dot(x,pivot,.016,'#271324')
    dot(x,pivot,.007,'#fff')
  }
}

function path(frames,end,active) {
  ctx.beginPath()
  for(let j=0;j<=end;j+=3) ctx.lineTo(frames[j].x,frames[j].y)
  ctx.strokeStyle=active?'#c2fa7288':'#8ca6bb5a'
  ctx.lineWidth=1.2/size
  ctx.setLineDash([1/size,4/size])
  ctx.stroke()
  ctx.setLineDash([])
}

function marble(frames,end) {
  const b=frames[end]
  for(let j=24;j>0;j-=2) {
    const past=frames[end-j]
    if(past) dot(past.x,past.y,radius*(1-j/26),'#dcffac36')
  }
  ctx.shadowColor='#d7ff89'
  ctx.shadowBlur=13*dpr
  dot(b.x,b.y,radius*1.13,lime)
  dot(b.x,b.y,radius*.85,'white')
  ctx.shadowBlur=0
}

// The board canvas stops above the footer. Draw departures in viewport
// coordinates so even a last-row miss continues to the edge of the window.
const layer=document.createElement('div')
layer.setAttribute('aria-hidden','true')
layer.style.cssText='position:fixed;inset:0;pointer-events:none;overflow:hidden'
document.body.append(layer)

function departures(m) {
  const bounds=canvas.getBoundingClientRect()
  const left=bounds.left+(bounds.width-size*m.cols)/2
  const top=bounds.top+(bounds.height-size*m.rows)/2
  const r=radius*size
  let used=0
  for(const d of m.drops) {
    const t=d.age
    const x=left+size*(d.x+d.vx*t)
    const y=top+size*(d.y+d.vy*t+4*t*t)
    if(x < -r || x>innerWidth+r || y>innerHeight+r || y < -r) continue
    const el=layer.children[used++] ?? layer.appendChild(document.createElement('i'))
    const color=d.miss?'#ff7665':'#c2fa72'
    el.style.cssText=`position:absolute;left:0;top:0;border-radius:50%;width:${r*2}px;height:${r*2}px;
      background:${color};box-shadow:0 0 11px ${color};transform:translate(${x-r}px,${y-r}px)`
  }
  while(layer.childElementCount>used) layer.lastChild.remove()
}

export function render(m) {
  const {cols,rows,index,cells,playing,current,frame}=m
  if(canvas.clientHeight<10 || canvas.clientWidth<10) return
  grid(cols,rows)
  departures(m)
  const streams=Array.from({length:cells.length},()=>[])
  for(const ball of m.balls) streams[ball.index].push(ball.frame)
  for(let i=0;i<m.total;i++) {
    const row=Math.floor(i/cols), back=row%2
    const col=back ? cols-1-i%cols : i%cols
    const active=!playing && i===index, cell=active?current:cells[i]
    ctx.save()
    ctx.translate(col,row)
    if(active) brackets()
    ctx.fillStyle=active?lime:cell?'#626e79':'#3b444d'
    ctx.font='500 '+Math.max(.066,10/size)+'px ui-monospace,monospace'
    const number=String(i+1).padStart(2,'0')
    ctx.fillText(number,back ? .94-ctx.measureText(number).width : .06,.91)
    if(back) {
      ctx.translate(1,0)
      ctx.scale(-1,1)
    }
    if(cell) {
      const {frames,hits,down}=active ? cell.trial : m.route[i]
      const end=active ? Math.min(Math.floor(frame),frames.length-1) : frames.length-1
      path(frames,end,active)
      cell.parts.forEach((p,j)=>{
        let age=Infinity
        if(hits[j]) for(const f of active ? [frame] : streams[i]) {
          const elapsed=(f-hits[j].time)/hz
          if(elapsed>=-.09 && elapsed<age) age=elapsed
        }
        mechanism(p,age)
      })
      if(!active) {
        for(const f of streams[i]) marble(frames,Math.floor(f))
      } else {
        if(down) line(.805,1,.945,1,lime,.016)
        else line(1,.25,1,.39,lime,.016)
        if(frame<frames.length) marble(frames,end)
        else if(cell.wins>=18 && cell.trial.ok) {
          const {x,y}=frames[end]
          dot(x,y,radius,lime)
        }
      }
    }
    ctx.restore()
  }
}

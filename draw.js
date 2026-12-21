import { radius } from './physics.js'
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')

export function grid(cols,rows) {
  const d = devicePixelRatio
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (canvas.width!==Math.round(w*d) || canvas.height!==Math.round(h*d)) {
    canvas.width = Math.round(w*d)
    canvas.height = Math.round(h*d)
  }
  ctx.setTransform(d,0,0,d,0,0)
  ctx.clearRect(0,0,w,h)
  const size = Math.min(w/cols,h/rows)
  ctx.translate((w-cols*size)/2,(h-rows*size)/2)
  ctx.scale(size,size)
  ctx.strokeStyle = '#a4c3da26'
  ctx.lineWidth = 1/size
  ctx.beginPath()
  for(let x=0;x<=cols;x++){ctx.moveTo(x,0);ctx.lineTo(x,rows)}
  for(let y=0;y<=rows;y++){ctx.moveTo(0,y);ctx.lineTo(cols,y)}
  ctx.stroke()
}

function line(x,y,a,b,color,width=.014) {
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.lineCap='round'
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.lineTo(a,b)
  ctx.stroke()
}

export function draw(parts,ball,i,cols) {
  ctx.save()
  const row=Math.floor(i/cols)
  ctx.translate(row%2 ? cols-i%cols : i%cols,row)
  if(row%2) ctx.scale(-1,1)
  for(const [i,p] of parts.entries()) {
    line(p.left,p.height+radius,p.x,p.y+radius,'#5ae6fc')
    const active=ball?.index===i && ball.rolling
    if(p.stop) line(p.x+radius,p.y-.1,p.x+radius,p.y+.16,'#5ae6fc',.023)
    if(p.kind==='spring') {
      const dy=active?.04:0
      for(let j=0;j<6;j++) {
        const a=p.y+.04+dy+j*.018
        const dx=j%2?.035:-.035
        line(p.x+dx,a,p.x-dx,a+.018,'#ffa853',.011)
      }
      line(p.x-.065,p.y+radius+dy,p.x+.065,p.y+radius+dy,'#ffa853',.02)
    } else if(p.kind==='paddle') {
      line(p.x-.11,p.y+.068,p.x+.045,p.y+(active?.055:-.015),'#ef84cd',.026)
    }
  }
  if(ball) {
    ctx.beginPath()
    ctx.arc(ball.x,ball.y,radius,0,2*Math.PI)
    ctx.shadowColor='#fdfaca'
    ctx.shadowBlur=10
    ctx.fillStyle='#fff'
    ctx.fill()
  }
  ctx.restore()
}

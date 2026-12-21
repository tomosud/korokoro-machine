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
  ctx.strokeStyle = '#2030401c'
  ctx.lineWidth = 1/size
  ctx.beginPath()
  for(let x=0;x<=cols;x++){ctx.moveTo(x,0);ctx.lineTo(x,rows)}
  for(let y=0;y<=rows;y++){ctx.moveTo(0,y);ctx.lineTo(cols,y)}
  ctx.stroke()
}

export function draw(part,ball,col=0,row=0) {
  ctx.save()
  ctx.translate(col,row)
  ctx.strokeStyle='#26465d'
  ctx.lineWidth=.04
  ctx.lineCap='round'
  ctx.beginPath()
  ctx.moveTo(part.left,part.height+radius+.02)
  ctx.lineTo(part.x,part.y+radius+.02)
  ctx.stroke()
  if(ball) {
    ctx.beginPath()
    ctx.arc(ball.x,ball.y,radius,0,2*Math.PI)
    ctx.fillStyle='#e94424'
    ctx.fill()
  }
  ctx.restore()
}

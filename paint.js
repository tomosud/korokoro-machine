import {devices,BALANCE,BELT,SPLIT,RANDOM,HEAVY} from './devices.js?v=8d364fabff18'

// Origin at the landing point. Each drawing spans roughly 1/3 of a cell.
export function paint(ctx,kind,time,progress=-1,turn=0,dir=1,tint=null) {
  const color=tint||devices[kind].color
  const active=progress>=0 && progress<=1
  const press=active ? Math.sin(progress*Math.PI) : 0
  ctx.save()
  ctx.scale(.01,.01)
  ctx.lineCap='round'
  ctx.lineJoin='round'
  ctx.strokeStyle=color
  ctx.fillStyle=color
  const line=(w,...coords)=>{
    ctx.beginPath()
    for(let i=0;i<coords.length;i+=2) ctx.lineTo(coords[i],coords[i+1])
    ctx.lineWidth=w
    ctx.stroke()
  }
  const circle=(x,y,r,fill=false)=>{
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    if(fill) ctx.fill()
    else {ctx.lineWidth=1.6;ctx.stroke()}
  }
  const arrow=(x,y,dx,dy)=>{
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(Math.atan2(dy,dx))
    const a=Math.hypot(dx,dy)
    line(1.6,0,0,a,0)
    line(1.6,a-3,-2.8,a,0,a-3,2.8)
    ctx.restore()
  }
  const label=(text,x,y)=>{
    ctx.save()
    ctx.scale(dir,1)
    ctx.font='bold 11px system-ui'
    ctx.textAlign='center'
    ctx.fillText(text,dir*x,y)
    ctx.restore()
  }
  if(kind===BALANCE) {
    line(1.4,-5,16,0,3,5,16,-5,16)
    ctx.translate(0,3)
    ctx.rotate(Math.atan(turn*.38))
    line(2.3,-17,0,17,0)
    line(1.4,-16,-4,-16,0)
    ctx.fillRect(10,1,6,5)
    circle(0,0,2.6,true)
  } else if(kind===BELT) {
    ctx.beginPath()
    ctx.roundRect(-17,3,34,9,4.5)
    ctx.lineWidth=1.5
    ctx.stroke()
    for(const x of [-12,12]) {
      const a=time*6
      circle(x,7.5,2.7)
      line(1.2,x,7.5,x+2*Math.cos(a),7.5+2*Math.sin(a))
    }
    for(let i=0;i<3;i++) {
      const x=-9+(i*6+time*17)%18
      line(1.3,x-1,5.7,x+1,7.5,x-1,9.3)
    }
    line(1.5,-11,13,-11,16,11,16,11,13)
  } else if(kind===SPLIT) {
    line(2,-16,0,-4,0,9,-8)
    line(2,-4,0,9,10)
    circle(13,-9,3+press,true)
    circle(13,11,3+press,true)
    circle(-4,0,3+press)
    label('×2',-9,14)
  } else if(kind===RANDOM) {
    ctx.save()
    ctx.rotate(.15*Math.sin(time*3)+.5*press)
    line(2,-12,4,-6,-1,6,-1,12,4,7,10,-7,10,-12,4)
    ctx.restore()
    circle(0,5,2.8,true)
    arrow(-7,-4,-7,-8)
    arrow(0,-6,0,-10)
    arrow(7,-4,7,-8)
  } else if(kind===HEAVY) {
    const offset=press*5
    line(2,-15,5,15,5)
    line(1.5,-10,-8+offset,-6,-16+offset,6,-16+offset,10,-8+offset,-10,-8+offset)
    arrow(-13,-12,0,10)
    arrow(13,-12,0,10)
    label('×2',0,16)
  } else {
    circle(0,0,11+press*2)
    arrow(-15,5,0,-12)
    arrow(15,5,0,-12)
    label('½',0,4)
  }
  ctx.restore()
}

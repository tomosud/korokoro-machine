import {devices,BALANCE,BELT,SPLIT,RANDOM,HEAVY,lip,cup,gate,beltSpeed,railY,onDevice} from './devices.js?v=6b481b8debc5'

// All dimensions are in the same frame as the contact solver. The origin
// is the incoming marble's center. Positive local x follows the mechanism.
export function paint(ctx,device,rides,time,running=true) {
  const {kind}=device
  const color=devices[kind].color
  const steel='#86a9bd',dark='#3d6476',ink='#071117'
  const bed=.034
  ctx.save()
  ctx.lineJoin='round'
  ctx.lineCap='round'
  function path(c,w,...xy) {
    ctx.beginPath()
    ctx.moveTo(xy[0],xy[1])
    for(let i=2;i<xy.length;i+=2) ctx.lineTo(xy[i],xy[i+1])
    ctx.strokeStyle=c
    ctx.lineWidth=w
    ctx.stroke()
  }
  function disc(x,y,r,c,fill=ink,w=.011) {
    ctx.beginPath()
    ctx.arc(x,y,r,0,2*Math.PI)
    ctx.fillStyle=fill
    ctx.fill()
    ctx.lineWidth=w
    ctx.strokeStyle=c
    ctx.stroke()
  }
  function coil(x,lo,hi,c) {
    const a=[x,lo]
    for(let i=1;i<=6;i++) a.push(x+(i%2?-.025:.025),lo+(hi-lo)*i/7)
    path(c,.01,...a,x,hi)
  }
  let tilt=0,push=0,compression=0
  for(const r of rides) {
    const {e,elapsed:t}=r
    const p=onDevice(e,t,r.delayed)
    compression=Math.max(compression,p.compression||0)
    const hit=kind===RANDOM?e.end:e.gateAt
    push=Math.max(push,Math.max(0,1-Math.abs(t-hit)/.145))
    if(kind===BALANCE) tilt=p.turn??.33*Math.max(0,1-(t-e.end)/.26)
  }

  const surface=x=>railY(x,kind)+bed
  const y=surface(cup)
  const since=time-(device.fired??-Infinity)
  const kick=since<0?0:Math.max(0,1-since/.18)**2
  const clock=Math.max(0,running?time:device.born)
  const dy=.049*compression+(device.drop ? .063:-.047)*kick
  const top=y+dy
  // Fit the receiving rail first, then the pivot and its drive.
  ctx.save()
  const age=device.born===undefined?1:time-device.born
  ctx.globalAlpha*=Math.min(1,Math.max(0,age*10))
  path(steel,.017,.294,surface(.294),.51,surface(.51))
  path(dark,.012,.31,surface(.31),.31,y+.081,.42,surface(.42))
  ctx.globalAlpha*=Math.min(1,Math.max(0,(age-.08)*9))
  if(device.through) {
    // Leave an open chute under the hinge.
    path(dark,.013,cup-.055,y+.035,cup-.055,.50)
    path(steel,.013,cup+.055,y+.035,cup+.055,.50)
  } else if(kind===BALANCE || kind===BELT || kind===RANDOM) {
    // Counterweighted crank: the link and pin turn as the plate is loaded.
    const angle=-.55+dy*13
    const x=.447+.058*Math.cos(angle),cy=y+.094+.058*Math.sin(angle)
    disc(.447,y+.094,.064,dark)
    path(steel,.013,.447,y+.094,x,cy,cup,top)
    disc(x,cy,.012,color)
    disc(.447,y+.094,.013,steel)
  } else {
    path(dark,.018,cup-.06,y+.125,cup+.065,y+.125)
    coil(cup,y+.125,top+.016,compression>.2?'#ffce81':steel)
  }
  if(device.through) path(color,.022,.51,surface(.51),cup+.05-.12*kick,top+.12*kick)
  else path(color,.022,.51,surface(.51),cup,top,cup+.063,top+.026*kick*(device.lean||0))
  disc(.51,surface(.51),.018,steel)
  if(!device.through && (!device.drop || !kick)) path(steel,.013,cup+.063,top,cup+.063,top-.048)
  ctx.restore()
  if(kick) {
    ctx.save()
    ctx.globalAlpha=kick
    disc(cup,top-.032,.046+.09*(1-kick),'#fff6b9','transparent')
    ctx.restore()
  }

  if(kind===BELT) {
    const r=.052,cy=bed+r,left=-.155
    ctx.beginPath()
    ctx.roundRect(left-r,bed,lip-left+2*r,2*r,r)
    ctx.strokeStyle=color
    ctx.lineWidth=.015
    ctx.stroke()
    for(const x of [left,.05,lip]) {
      disc(x,cy,.037,color)
      const angle=clock*beltSpeed/.052
      const a=.029*Math.cos(angle),b=.029*Math.sin(angle)
      path(color,.011,x-a,cy-b,x+a,cy+b)
      path(color,.009,x-b,cy+a,x+b,cy-a)
    }
    for(let i=0;i<7;i++) {
      const travel=(clock*beltSpeed+i*(lip-left)/7)%(lip-left)
      path(color,.012,left+travel,bed-.009,left+travel,bed+.009)
      path(color,.011,lip-travel,cy+r-.008,lip-travel,cy+r+.008)
    }
    path(dark,.014,left,cy+r,left,.206,.05,.206,.05,cy+r)
  } else if(kind===BALANCE) {
    const fulcrum=.045
    path(color,.013,fulcrum-.085,.211,fulcrum,bed,fulcrum+.085,.211,fulcrum-.085,.211)
    ctx.save()
    ctx.translate(fulcrum,bed)
    ctx.rotate(Math.atan(tilt))
    path(color,.023,-.23,0,.23,0)
    disc(0,0,.025,color)
    path(color,.013,-.2,0,-.2,.067)
    ctx.fillStyle=color
    ctx.fillRect(-.24,.063,.08,.047)
    ctx.restore()
  } else {
    // Intake rollers feed the gate. They do not provide vertical lift.
    path(color,.017,-.186,bed,lip,bed)
    for(let i=0;i<4;i++) {
      const x=-.14+i*.081
      disc(x,bed+.036,.03,color)
      const a=clock*.76/.03
      path(color,.009,x,bed+.036,x+.02*Math.cos(a),bed+.036+.02*Math.sin(a))
    }
    if(kind===SPLIT) {
      path(color,.015,gate-.115,-.165,gate-.044,-.088,gate-.044,0)
      path(color,.015,gate-.045,-.19,gate+.036,-.11,gate+.036,-.04)
      disc(gate-.005,-.086+.08*push,.028,color,'#852656')
      path(color,.016,gate-.044,-.045,gate+.02,-.045+push*.055)
      disc(gate-.044,-.045,.012,color)
    } else if(kind===RANDOM) {
      const plate=bed-.037*push
      coil(lip-.015,bed+.143,plate,color)
      path(steel,.015,lip-.081,bed+.143,lip+.04,bed+.143)
      path(color,.022,lip-.086,bed,lip+.032,plate)
      disc(lip-.086,bed,.016,color)
    } else if(kind===HEAVY) {
      const head=-.105+push*.07
      path(color,.018,gate-.099,bed,gate-.099,-.205,gate+.074,-.205)
      path(color,.033,gate,-.205,gate,head)
      path(color,.04,gate-.062,head,gate+.063,head)
      path(color,.017,gate-.07,bed+.025,gate+.072,bed+.025)
    } else {
      for(const x of [gate-.04,gate+.04]) {
        ctx.beginPath()
        ctx.ellipse(x,0,.038,.107+push*.021,0,0,Math.PI*2)
        ctx.lineWidth=.015
        ctx.strokeStyle=push>.5?'white':color
        ctx.stroke()
        path(color,.014,x,.121,x,.155)
      }
      path(color,.014,gate-.075,.155,gate+.075,.155)
    }
  }
  ctx.restore()
}

import {devices} from './devices.js?v=503ac26a71bd'

// Draw around the point of contact. Positive y is below the ball.
export function paint(ctx,kind,age,tilt=0) {
  const {color,family,variant:v,dwell}=devices[kind]
  const kick=age<0 || age>.5 ? 0 : Math.exp(-age*12)*Math.cos(age*21)
  const load=age<0 && age>-dwell/240 ? 1+age*240/dwell : 0
  const lift=2.6*(load-kick)
  const spin=age>=0 && age<.45 ? Math.PI*(1-age/.45)**3 : 0
  const tau=2*Math.PI
  ctx.save()
  ctx.rotate(tilt*.3)
  ctx.lineCap='round'
  ctx.lineJoin='round'
  ctx.strokeStyle=color
  ctx.fillStyle='#070b10'
  function stroke(width=1.35) {
    ctx.lineWidth=width
    ctx.stroke()
  }
  function line(...points) {
    ctx.beginPath()
    for(let i=0;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1])
    stroke()
  }
  function bar(x,y,a,b) {
    line(x,y,a,b)
    stroke(2.6)
  }
  function ring(x,y,r,width=1.45) {
    ctx.beginPath()
    ctx.arc(x,y,r,0,tau)
    ctx.fill()
    stroke(width)
  }
  function wheel(x,y,r,n,blade=false) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(spin)
    for(let i=0;i<n;i++) {
      if(blade) line(0,0,1,-r,3,-r+2,0,0)
      else line(0,0,0,-r)
      ctx.rotate(tau/n)
    }
    ring(0,0,1.6)
    ctx.restore()
  }
  function coil(x,w) {
    const h=(14-lift)/6
    line(x,lift,x-w,lift+h,x+w,lift+2*h,x-w,lift+3*h,x+w,lift+4*h,x-w,lift+5*h,x,14)
  }
  function plate() {bar(-7,lift,7,lift)}
  function base() {line(-6,15,6,15)}
  function box(x,y,w,h) {line(x,y,x+w,y,x+w,y+h,x,y+h,x,y)}
  function arc(x,y,r,a,b,w=1.35) {
    ctx.beginPath()
    ctx.arc(x,y,r,a,b)
    stroke(w)
  }
  switch(family) {
    case 0: // springs
      if(v===0) {coil(0,4); plate(); base()}
      if(v===1) {coil(-4,2.4); coil(4,2.4); plate(); base()}
      if(v===2) {
        for(let i=0;i<3;i++) line(-9,8+i*3,0,lift+i*4,9,8+i*3)
        ring(-8,10,1.6); ring(8,10,1.6)
      }
      if(v===3) {
        line(-9,1,0,lift,9,1)
        for(const s of [-1,1]) line(9*s,1,5*s,12,8*s,12)
        line(-5,7,5,7)
      }
      break
    case 1: { // lever, seesaw, striker, cup
      const pivot=v===1?0:-8
      if(v===1) line(-5,14,0,5,5,14,-5,14)
      if(v===2) line(-8,5,-8,14,-3,14)
      if(v===3) line(-8,5,-3,13,6,13)
      ctx.translate(pivot,5)
      ctx.rotate(-.32+.21*load-.54*kick)
      bar(v===1?-9:0,0,v===1?9:13,0)
      if(v===2) {box(9,-3,6,7); line(12,-3,12,4)}
      if(v===3) arc(13,-3,4,0,Math.PI,2)
      ring(0,0,2.5,1.8)
      break
    }
    case 2: // rotary drives
      if(v===0) wheel(0,8,8,4,true)
      if(v===1) {
        ring(0,8,5.7,2)
        ctx.translate(0,8)
        ctx.rotate(spin)
        for(let i=0;i<8;i++){bar(0,-6,0,-7.5);ctx.rotate(tau/8)}
        ring(0,0,1.8)
      }
      if(v===2) {ring(0,8,7.5,2);wheel(0,8,7,3)}
      if(v===3) {
        ctx.translate(0,8)
        ctx.rotate(spin)
        for(let i=0;i<6;i++){line(-2,3.5,0,8,2,3.5);ctx.rotate(tau/6)}
        ring(0,0,2)
      }
      break
    case 3: // pneumatic
      if(v===0) {
        line(-7,3,-3,10,-3,15,3,15,3,10,7,3)
        line(-4,1,0,-2+lift,4,1);line(-4,6,4,6)
      }
      if(v===1) {
        plate();base()
        for(const s of [-1,1]) line(5*s,lift,8*s,5,4*s,8,8*s,11,5*s,15)
        line(-4,8,4,8)
      }
      if(v===2) {ring(0,8,8);wheel(0,8,6,3,true)}
      if(v===3) {
        for(const s of [-1,1]) line(8*s,2,4*s,15,-4*s,15,-8*s,2)
        for(let i=0;i<3;i++) line(-4+i,5+4*i,0,2+4*i+lift,4-i,5+4*i)
      }
      break
    case 4: // electromagnetic
      if(v===0) {
        arc(0,8,6,0,Math.PI,3)
        for(const x of [-6,6]) {bar(x,0,x,8);line(x-2,3,x+2,3)}
      }
      if(v===1) {
        bar(0,lift,0,15)
        for(let i=0;i<4;i++) line(-6,3+i*3,6,1+i*3)
        base()
      }
      if(v===2) {
        box(-7,lift,14,3);box(-7,12,14,3)
        line(-3,9,0,6,3,9)
      }
      if(v===3) {
        for(const x of [-6,6]) {bar(x,1,x,14);ring(x,2,2)}
        line(1,lift,-2,8,2,7,-1,14)
      }
      break
    case 5: // linear actuators
      plate()
      if(v===0) {bar(0,lift,0,8);box(-5,7,10,8);line(-5,10,5,10)}
      if(v===1) {
        for(const s of [-1,1]) line(6*s,lift,-6*s,8,6*s,15)
        base()
      }
      if(v===2) {box(-3,lift,6,6);box(-5,6,10,5);box(-7,11,14,4)}
      if(v===3) {box(-6,6,8,9);bar(-2,lift,-2,6);line(2,12,6,12,9,5+lift);base()}
      break
    case 6: // traction
      if(v===0) {
        for(const x of [-5,5]) {ring(x,5,4.3);wheel(x,5,3.5,3)}
        line(-8,11,8,11)
      }
      if(v===1) {
        line(-6,1,6,1);line(-6,10,6,10)
        for(const x of [-6,6]) ring(x,5.5,4)
        for(const x of [-2,2]) line(x,2,x,9)
      }
      if(v===2) {ring(-5,5,4);ring(4,10,5);wheel(4,10,4,3);line(-5,0,5,4)}
      if(v===3) {ring(0,8,7);ring(0,8,4);wheel(0,8,3,2)}
      break
    case 7: // tension
      if(v===0) {arc(0,2,9,0,Math.PI,2);line(-9,2,0,lift,9,2);line(0,11,0,15)}
      if(v===1) {line(-8,0,0,10,8,0);bar(0,10,0,15);line(-8,0,0,lift,8,0)}
      if(v===2) {line(-9,1,0,lift,9,1,5,12,-5,12,-9,1);line(-6,7,0,5+lift,6,7)}
      if(v===3) {
        for(const s of [-1,1]) {bar(8*s,1,8*s,14);line(8*s,1,-8*s,14)}
        line(-8,1,0,lift,8,1)
      }
  }
  ctx.restore()
}

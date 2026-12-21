import {versions} from './version.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {effect,onDevice,railY,lip,cup,gravity,beltSpeed,BELT,BALANCE,HEAVY,LIGHT,SPLIT,RANDOM} from './devices.js'
import {active,activeSeconds,choose} from './coverage.js'
import {Machine,dimensions,interval} from './machine.js'
import {aim} from './search.js'
import {advanceFlight,aperture} from './physics.js'

test('the first arrival installs hardware but does not award a transfer',()=>{
  const m=new Machine(42,8,5)
  assert.ok(m.board.slots.every(s=>!s.device))
  m.advance(.44)
  assert.ok(m.board.slots[0].device)
  assert.equal(m.lit,0)
  assert.equal(m.handoffs,0)
  m.advance(8)
  assert.ok(m.lit>0 && m.handoffs>=m.lit)
  assert.equal(m.serial,Math.ceil(m.time/interval))
  assert.ok(m.balls.length>1)
})

test('only a confirmed catch lights the sender, then the light expires',()=>{
  const m=new Machine(42,8,5)
  m.advance(.44)
  const a=m.board.slots[0],b=m.board.slots[1]
  assert.equal(active(a,m.time),false)
  m.catch(m.balls[0],b,a)
  assert.equal(active(b,m.time),false)
  assert.ok(active(a,m.time))
  assert.ok(!active(a,m.time+activeSeconds+.01))
  assert.equal(m.lit,1)
})

test('the collector distinguishes goals with and without all lights',()=>{
  const m=new Machine(44,6,4),b=m.board
  const goal=b.slots[b.goal]
  m.catch({},goal,null)
  assert.equal(m.laps,1)
  assert.equal(m.clears,0)
  for(const s of b.slots) s.last=m.time
  goal.last=-Infinity
  b.slots[22].last=-Infinity
  m.catch({},goal,b.slots[22])
  assert.equal(m.laps,2)
  assert.equal(m.clears,1)
  assert.equal(m.lit,m.total)
})

test('the same sender can serve different neighbors as demand changes',()=>{
  const m=new Machine(22,8,5)
  m.spawn()
  const b=m.board,s=b.slots[9],ball=m.balls[0]
  const a=choose(b,s,ball,0)
  a.incoming++
  const other=choose(b,s,ball,0)
  assert.notEqual(other.id,a.id)
  assert.ok(s.neighbors.includes(other.id))
  assert.equal(m.lit,0)
})

test('all six mechanisms retain their distinct effects',()=>{
  assert.equal(effect(HEAVY).mass,2)
  assert.equal(effect(LIGHT).mass,.5)
  assert.equal(effect(BELT).vy,0)
  assert.notEqual(effect(BALANCE,2).duration,effect(BALANCE,.5).duration)
  assert.notEqual(effect(RANDOM,1,0).vy,effect(RANDOM,1,4).vy)
  const m=new Machine(42,8,5)
  m.advance(65)
  assert.equal(new Set(m.board.slots.filter(s=>s.device).map(s=>s.device.kind)).size,6)
  assert.ok(m.board.slots.some(s=>s.device?.kind===SPLIT))
  assert.ok(m.balls.some(b=>b.child))
  assert.ok(m.balls.filter(b=>b.child).every(b=>b.split))
})

test('calibration reaches 18/20 and the visible trajectory reaches its target',()=>{
  for(const seed of [2640,3480,4670,5194,5301,5753,...Array(120).keys()]) {
    const m=new Machine(seed,8,5)
    const s=m.board.slots[10]
    m.board.receive(s,0)
    for(const id of s.neighbors) {
      const dest=m.board.slots[id]
      const b={x:s.x+.1,y:s.y,spin:Math.sin(seed),mass:[.5,1,2][seed%3],phase:seed}
      aim(s,dest,b,m.experience)
      const plan=aim(s,dest,b,m.experience)
      assert.ok(s.device.wins>=18)
      Object.assign(b,plan)
      advanceFlight(b,plan.duration)
      assert.ok(Math.abs(b.x-dest.x)<=aperture && Math.abs(b.y-dest.y)<1e-8)
    }
  }
})

test('a missed shot keeps falling and a lower device can catch it',()=>{
  const m=new Machine(3,8,5)
  m.spawn()
  const b=m.balls[0],s=m.board.slots[16]
  b.flight=null
  Object.assign(b,{x:s.x,y:s.y-.01,vy:4,miss:true})
  m.fall(b)
  assert.equal(b.ride.s,s)
  assert.equal(m.lit,0)
})

test('manual blast removes the center and its four neighbors then rebuilds',()=>{
  const m=new Machine(87,8,5)
  m.advance(90)
  const remote=m.board.slots[0].device
  const before=m.clears
  m.blast(3.5,2.5)
  for(const id of [11,18,19,20,27]) {
    const s=m.board.slots[id]
    assert.ok(!s.device && !active(s,m.time))
  }
  m.advance(110)
  assert.equal(remote,m.board.slots[0].device)
  assert.ok(m.clears>before)
  assert.equal(m.changes,1)
})

test('a flight cannot relight a destroyed sender or hit a deleted target',()=>{
  for(const destroySender of [true,false]) {
    const m=new Machine(9,8,5)
    m.advance(.44)
    const ball=m.balls[0],s=m.board.slots[0]
    m.release(ball,s)
    const {dest}=ball.flight
    m.board.remove(destroySender?s:dest)
    while(ball.flight) m.fly(ball)
    assert.equal(m.lit,0)
    if(!destroySender) assert.ok(ball.miss)
  }
})

test('frame rate independence',()=>{
  const a=new Machine(41,8,5),b=new Machine(41,8,5)
  a.advance(45)
  for(let i=0;i<2700;i++) b.advance(1/60)
  assert.deepEqual(a.board.slots,b.board.slots)
  assert.equal(a.clears,b.clears)
})

test('all lights and delivery remain reachable across desktop shapes',()=>{
  for(let seed=0;seed<20;seed++) {
    const {cols,rows}=dimensions(820+seed*48,500+seed%7*100)
    const m=new Machine(seed,cols,rows)
    m.advance(180)
    assert.ok(m.clears>0,String(seed))
    assert.equal(m.best,m.total)
    assert.equal(m.changes,0)
    assert.ok(m.balls.length<m.total*1.65)
    assert.ok(m.board.slots.every(s=>s.incoming>=0))
  }
})

test('rapid destruction preserves fixed endpoints and does not strand the game',()=>{
  const m=new Machine(1234,7,6)
  for(let i=0;i<60;i++) {
    m.advance(1.3)
    m.blast(i%7+.5,i%6+.5)
  }
  const prior=m.clears
  m.advance(180)
  assert.ok(m.clears>prior)
  assert.deepEqual([m.board.start,m.board.goal],[0,41])
  for(const s of m.board.slots) {
    const live=m.balls.filter(b=>b.flight?.dest===s && b.flight.revision===s.revision)
    assert.equal(s.incoming,live.length)
  }
})

test('asset URLs match the release contents',()=>{
  assert.deepEqual(versions(),[],'node version.mjs で更新してください')
})

test('the belt hands the marble to gravity with no kick, then the ramp catches it',()=>{
  for(const x of [-.16,0,.16]) {
    const e=effect(BELT,1,2,x)
    const a=onDevice(e,e.end-.01)
    assert.equal(a.y,0)
    assert.ok(Math.abs((lip-a.x)/.01-beltSpeed)<1e-8)
    for(const t of [0,.01,e.air*.5,e.air]) {
      const p=onDevice(e,e.end+t)
      assert.ok(Math.abs(p.x-lip-beltSpeed*t)<1e-8)
      assert.ok(Math.abs(p.y-.5*gravity*t*t)<1e-8)
    }
  }
})

test('all six mechanisms make continuous contact with the ramp and compress the paddle',()=>{
  for(let kind=0;kind<6;kind++) for(const m of [.5,1,2])
    for(let choice=0;choice<5;choice++) for(const x of [-.16,0,.16]) {
      const e=effect(kind,m,choice,x)
      assert.ok(e.land>.294 && e.land<cup)
      for(const t of [e.end,e.end+e.air,e.seat,e.duration]) {
        const a=onDevice(e,t-1e-7),b=onDevice(e,t)
        assert.ok(Math.hypot(b.x-a.x,b.y-a.y)<1e-5)
      }
      const p=onDevice(e,e.seat-.01)
      assert.ok(Math.abs(p.y-railY(p.x,kind))<1e-8)
      assert.ok(onDevice(e,e.seat+.075).compression>.99)
      assert.equal(onDevice(e,e.duration).x,cup)
    }
})

test('only a raised target calls for an upward impulse at the exit',()=>{
  const m=new Machine(3,8,5)
  const s=m.board.slots[10]
  m.board.receive(s,0)
  const b={x:s.x+cup*s.hand,y:s.y+railY(cup,s.device.kind),spin:0,mass:1,phase:0}
  assert.equal(aim(s,m.board.slots[18],b,m.experience).vy,0)
  assert.ok(aim(s,m.board.slots[2],b,m.experience).vy<0)
})

test('successful deliveries steer the route, failure weakens it, and a blast erases it',()=>{
  const m=new Machine(1,2,2)
  const b=m.board,r=b.routes
  const link=(a,z,hit=true)=>r.record(b.slots[a],b.slots[z],hit)
  const top=[link(0,1),link(1,3)],bottom=[link(0,2),link(2,3)]
  r.reward(bottom)
  r.update()
  assert.deepEqual(r.path,[0,2,3])
  // One miss need not invalidate both previously rewarded links.
  link(0,2,false)
  r.update()
  assert.deepEqual(r.path,[0,2,3])
  link(0,2,false)
  r.update()
  assert.deepEqual(r.path,[0,1,3])
  const express={hops:0,express:true,visits:[0,0,0,0],phase:0}
  assert.equal(choose(b,b.slots[0],express,0).id,1)
  r.cut(new Set([1]),0)
  r.reward(top)
  r.update()
  assert.deepEqual(r.path,[0,2,3])
  assert.equal(choose(b,b.slots[0],express,0).id,2)
  assert.ok(!r.edges[0].has(1))
})

test('a player can cut the learned route and divert the next launches',()=>{
  for(let seed=0;seed<5;seed++) {
    const m=new Machine(seed,8,5)
    const {routes,slots}=m.board
    m.advance(60)
    const old=routes.path
    assert.equal(old[0],0)
    assert.equal(old.at(-1),39)
    assert.equal(new Set(old).size,old.length)
    const s=slots[old[Math.floor(old.length/2)]]
    m.blast(s.col+.5,s.row+.5)
    assert.equal(s.avoid,3)
    assert.equal(routes.reroutes,1)
    assert.ok(!routes.path.includes(s.id))
    assert.equal(routes.path.at(-1),39)
    assert.ok(routes.path.every(id=>slots[id].revision===0))
    m.advance(6)
    assert.ok(!routes.path.includes(s.id))
    m.advance(100)
    assert.equal(s.avoid,0)
    assert.ok(m.clears>0)
  }
})

test('a delivery sets a distance record even without all lights',()=>{
  const m=new Machine(9,12,8),goal=m.board.slots.at(-1)
  m.catch({distance:27.2},goal,null)
  assert.equal(m.longest,27.2)
  assert.equal(m.clears,0)
  m.catch({distance:14},goal,null)
  assert.equal(m.longest,27.2)
  assert.equal(m.lastDistance,14)
})

test('learned pair values distinguish successes from drops and reward records',()=>{
  const m=new Machine(0,8,5),e=m.board.evolution
  for(const [kinds,won] of [[[1,3],true],[[3,1],false]]) {
    const code=kinds.join(''),pairs=[6*kinds[0]+kinds[1]]
    e.designs.set(code,{n:0,value:0})
    e.observe({code,pairs},won,3)
  }
  assert.ok(e.rating([1,3])>e.rating([3,1]))
  e.finish([{pairs:[9]}],3,true)
  assert.ok(e.pairs[9].value>3)
})

test('an actual ball visits every stage, with real rail contacts and a single launch',()=>{
  const m=new Machine(83,12,8)
  const events=[]
  m.onEvent=(type,time)=>events.push({type,time})
  m.spawn()
  const b=m.balls[0]
  const s=m.board.slots[0]
  m.board.receive(s,0)
  m.board.evolution.build(m.board,s,0)
  const visited=new Set()
  let length=0
  while(!b.hops && m.time<9) {
    const {x,y}=b
    if(b.ride) visited.add(b.ride.part)
    m.advance(1/120)
    length+=Math.hypot(x-b.x,y-b.y)
  }
  assert.ok(s.device.parts.length>1)
  assert.deepEqual([...visited],s.device.parts)
  assert.ok(Math.abs(length-b.distance)<1e-7)
  assert.equal(b.hops,1)
  assert.equal(events.filter(e=>e.type==='launch').length,1)
  assert.ok(events.filter(e=>e.type==='rail').length>=visited.size)
  assert.ok(events.every((e,i)=>!i || events[i-1].time<=e.time))
  m.blast(.5,.5)
  assert.equal(events.at(-1).type,'blast')
})

test('automatic remodeling keeps unique trains and grows a simple route after deliveries',()=>{
  const {cols,rows}=dimensions(900,600)
  const m=new Machine(395,cols,rows)
  assert.ok(m.total>=84 && m.total<=99)
  const {slots,routes,evolution}=m.board
  let oldLength,oldChanges
  for(let i=1;i<=200;i++) {
    m.advance(1)
    const trains=slots.filter(s=>s.device).map(s=>s.device.kinds.join(''))
    assert.equal(new Set(trains).size,trains.length)
    assert.equal(new Set(routes.path).size,routes.path.length)
    for(let j=1;j<routes.path.length;j++)
      assert.ok(routes.edges[routes.path[j-1]].get(routes.path[j]).wins)
    if(i===80) {
      oldLength=m.longest
      oldChanges=evolution.changes
      m.blast(4.5,3.5)
    }
  }
  assert.ok(evolution.pairs.filter(p=>p.n).length>=24)
  assert.ok(evolution.changes>oldChanges && oldChanges>0)
  assert.ok(routes.expansions>0 && routes.path.length>cols+rows)
  assert.ok(m.longest>oldLength && oldLength>0)
  assert.equal(m.distances.length,64)
})

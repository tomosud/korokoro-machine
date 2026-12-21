import {versions} from './version.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {effect,BELT,BALANCE,HEAVY,LIGHT,SPLIT,RANDOM} from './devices.js'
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
  assert.notEqual(effect(BALANCE,2).ticks,effect(BALANCE,.5).ticks)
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
    assert.ok(m.balls.length<60)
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

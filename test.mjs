// Run with node --test test.mjs (Node 22.7+).
import {versions} from './version.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {effect,BELT,BALANCE,HEAVY,LIGHT,SPLIT,RANDOM} from './devices.js'
import {Coverage} from './coverage.js'
import {Machine,dimensions,interval} from './machine.js'
import {random,search} from './search.js'

test('first cell converges including the six original regressions',()=>{
  for(const seed of [2640,3480,4670,5194,5301,5753,...Array(1000).keys()]) {
    const a=search(random(seed))
    assert.ok(a.length<=12 && a.at(-1).wins>=18 && a.at(-1).trial.ok, String(seed))
  }
})

test('finish multiple balls with real transfers, in both directions',()=>{
  for(let seed=1;seed<=15;seed++) {
    const {cols,rows}=dimensions(860+seed*11,500+(seed%7)*90)
    const m=new Machine(seed,cols,rows)
    m.advance(700)
    assert.ok(m.laps>=2, String(seed))
    assert.ok(m.length<=cols*rows)
    assert.equal(m.board.order.at(-1),m.board.goal)
    assert.ok(m.crossings>0 && m.repairs>0)
    for(const [i,cell] of m.cells.entries()) {
      assert.equal(cell.trial.down,m.slot(i).vertical===1)
      assert.equal(cell.trial.up,m.slot(i).vertical===-1)
      assert.equal(cell.results.length,20)
      assert.ok(cell.wins>=18)
      assert.ok(cell.parts.length>=2)
      assert.equal(cell.trial.hits.length,cell.parts.length)
      if(cell.failed===undefined) assert.ok(cell.trial.down ? cell.parts.at(-1).stop : cell.parts.at(-1).motor==='spring')
    }
  }
})

test('frame rate does not alter selected apparatus',()=>{
  const a=new Machine(41,8,5), b=new Machine(41,8,5)
  a.advance(400)
  for(let i=0;i<24000;i++) b.advance(1/60)
  assert.deepEqual(a.cells.map(c=>c.parts),b.cells.map(c=>c.parts))
})


test('launch interval, split, free fall and contact damage',()=>{
  const m=new Machine(42,8,5)
  m.advance(65)
  assert.ok(m.serial>10 && m.balls.length>1)
  assert.ok(m.untilLaunch>=0 && m.untilLaunch<=interval)
  assert.ok(m.drops.some(d=>d.child) || m.cells.some(c=>c.trial.split))
  m.touch(32)
  const {device:target,wear,dir}=m.board.slots[32]
  const hit=vy=>{
    const before=wear[1]
    const d={x:dir===1?target.x:1-target.x,y:4+target.y-.001,vx:0,vy,mass:1,spin:0,last:0,trail:[],bounces:0}
    m.loose(d,1/120)
    assert.equal(d.last,32)
    assert.ok(d.ride)
    return wear[1]-before
  }
  assert.ok(hit(7)>hit(2)*10)
})

test('failure continues, and a mirrored drop leaves from the correct position',()=>{
  const m=new Machine(42,8,5)
  m.advance(.45)
  const first=m.current
  m.advance(first.trial.frames.length/240+.28)
  assert.notEqual(m.current,first)
  assert.ok(m.drops.some(d=>d.miss && d.y>first.trial.y))
  m.touch(15)
  m.board.slots[15].dir=-1
  m.release(m.board.order.indexOf(15),{x:.2,y:.3,vx:1,vy:-1},0,true)
  const d=m.drops.at(-1)
  assert.deepEqual([d.x,d.y,d.vx,d.vy],[7.8,1.3,-1,-1])
})

test('empty until a first arrival, then select one of six mechanisms',()=>{
  const m=new Machine(1234,8,5)
  assert.ok(m.board.slots.every(p=>p===null))
  m.advance(.5)
  assert.equal(m.board.slots.filter(Boolean).length,1)
  const slot=m.slot(0)
  const twin=new Machine(1234,8,5)
  twin.advance(.5)
  assert.deepEqual(slot,twin.slot(0))
  assert.equal(m.current.parts[0].kind,slot.device.kind)
  m.advance(30)
  assert.equal(m.slot(0),slot)
  assert.equal(new Set(m.board.slots.filter(Boolean).map(s=>s.device.kind)).size,6)
  assert.equal(effect(HEAVY).mass,2)
  assert.equal(effect(LIGHT).mass,.5)
  assert.equal(effect(BELT).vy,0)
  assert.notEqual(effect(BALANCE,2).ticks,effect(BALANCE,.5).ticks)
  assert.notEqual(effect(RANDOM,1,0).vy,effect(RANDOM,1,4).vy)
  m.advance(500)
  for(const [i,c] of m.cells.entries()) {
    const p=c.parts.find(p=>p.initial)
    for(const key of ['kind','x','y']) assert.equal(p[key],m.slot(i).device[key])
    if(p.kind===SPLIT) assert.ok(c.trial.split)
  }
})

test('only new coverage is rewarded',()=>{
  const c=new Coverage(8,5)
  c.visit(.1,.1)
  c.visit(.1,.1)
  assert.equal(c.reward,42)
  c.visit(.6,.1)
  assert.equal(c.reward,44)
  c.visit(.5,1.1)
  assert.equal(c.reward,86)
  assert.equal(c.cells[8],1)
})

test('each component can break independently, then two actual losses destroy the cell',()=>{
  for(const part of [0,1,2]) {
    const m=new Machine(87,6,4)
    m.advance(16)
    const slot=m.slot(0), parts=m.cells[0].parts
    m.strain(0,370,true,part)
    m.advance(.05)
    assert.equal(m.fault.part,part)
    m.cells[0].parts.forEach((p,j)=>assert.equal(p===parts[j],j!==part))
    assert.equal(m.changes,0)
    for(let i=0;i<150 && !m.changes;i++) m.advance(.1)
    assert.equal(m.changes,1)
    assert.notEqual(m.board.slots[0],slot)
    assert.equal(m.memory.shocks[0].part,part)
    assert.ok(m.reinforce[part]>1)
    assert.ok(m.blasts.at(-1).auto)
  }
})

function checkPath(m) {
  const b=m.board
  assert.equal(b.order[0],b.start)
  assert.equal(b.order.at(-1),b.goal)
  assert.equal(new Set(b.order).size,b.order.length)
  for(let i=1;i<b.order.length;i++) {
    assert.equal(b.distance(b.order[i-1],b.order[i]),1)
    if(m.slot(i-1)) assert.equal(m.slot(i-1).target,b.order[i])
  }
}
test('drag previews stay on the board and never overlap the other endpoint',()=>{
  const m=new Machine(8,8,5),b=m.board
  const top=b.dropTarget('goal',5.2,-.04,b.goal)
  assert.equal(top,5)
  assert.equal(b.dropTarget('goal',.3,.5,top),top)
  m.move('goal',top)
  const bottom=b.dropTarget('start',8.1,5.2,b.start)
  assert.equal(bottom,39)
  assert.equal(b.dropTarget('start',5.9,.1,bottom),bottom)
  m.move('start',bottom)
  m.advance(360)
  assert.deepEqual([b.start,b.goal],[bottom,top])
  checkPath(m)
})

test('blast removes the surrounding five devices, drag preserves coverage and delivery',()=>{
  const m=new Machine(12,8,5)
  m.advance(25)
  for(const id of m.board.ids) m.touch(id)
  const old=m.board.order
  const far=m.board.slots[39]
  m.blast(3.5,2.5)
  for(const id of [11,18,19,20,27]) assert.equal(m.board.slots[id],null)
  assert.equal(far,m.board.slots[39])
  assert.notDeepEqual(old,m.board.order)
  checkPath(m)
  const seen=m.space.count
  m.move('start',13)
  m.move('goal',9)
  m.move('goal',13)
  assert.equal(m.board.start,13)
  assert.equal(m.board.goal,9)
  assert.equal(m.space.count,seen)
  checkPath(m)
  m.advance(550)
  checkPath(m)
  assert.ok(m.laps>0)
})
test('repeated clicks and moves during construction and running stay connected',()=>{
  const moves=random(993)
  const m=new Machine(357,7,5)
  for(let i=0;i<100;i++) {
    m.advance(moves()*12)
    if(i%3===0) m.move(i%2?'start':'goal',Math.floor(moves()*35))
    else m.blast(moves()*7,moves()*5)
    checkPath(m)
  }
  m.advance(500)
  assert.ok(m.laps>0)
})
test('asset URLs match the release contents',()=>{
  assert.deepEqual(versions(),[],'node version.mjs で更新してください')
})
test('an upstream fracture does not replace the last successful input',()=>{
  const m=new Machine(1,8,5)
  while(m.cells.length<2) m.advance(.1)
  const old=m.route[1]
  m.strain(1,380,true,0)
  m.advance(.05)
  assert.equal(m.fault.index,1)
  assert.equal(m.route[1],old)
  assert.ok(m.cells[1].paths.some(path=>!path.ok))
  m.advance(490)
  assert.ok(m.repairs>0 && m.laps>0)
})

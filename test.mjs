// Run with node --test test.mjs (Node 22.7+).
import {versions} from './version.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {hz} from './physics.js'
import {Machine,dimensions,interval} from './machine.js'
import {random,search} from './search.js'

test('first cell converges including the six original regressions',()=>{
  for(const seed of [2640,3480,4670,5194,5301,5753,...Array(1000).keys()]) {
    const a=search(random(seed))
    assert.ok(a.length<=12 && a.at(-1).wins>=18 && a.at(-1).trial.ok, String(seed))
  }
})

test('finish multiple balls with real transfers, in both directions',()=>{
  for(let seed=1;seed<=100;seed++) {
    const {cols,rows}=dimensions(860+seed*11,500+(seed%7)*90)
    const m=new Machine(seed,cols,rows)
    m.advance(700)
    assert.ok(m.laps>=2, String(seed))
    assert.equal(m.cells.length,cols*rows)
    for(const [i,cell] of m.cells.entries()) {
      assert.equal(cell.trial.down,(i+1)%cols===0)
      assert.equal(cell.results.length,20)
      assert.ok(cell.wins>=18)
      assert.ok(cell.parts.length>=2)
      assert.equal(cell.trial.hits.length,cell.parts.length)
      assert.ok(cell.trial.down ? cell.parts.at(-1).stop : cell.parts.at(-1).kind!=null)
    }
  }
})

test('frame rate does not alter selected apparatus',()=>{
  const a=new Machine(41,8,5), b=new Machine(41,8,5)
  a.advance(400)
  for(let i=0;i<24000;i++) b.advance(1/60)
  assert.deepEqual(a.cells.map(c=>c.parts),b.cells.map(c=>c.parts))
})

test('launch continuously while building and retire only at the current end',()=>{
  const m=new Machine(42,8,5)
  while(m.cells.length<5) m.advance(.1)
  assert.ok(!m.playing && m.balls.length>1)
  assert.equal(m.laps,0)
  assert.ok(m.balls.every(b=>b.index<m.cells.length))
  m.advance(400)
  assert.ok(m.playing && m.laps>0)
  const offsets=[0]
  for(const section of m.route) offsets.push(offsets.at(-1)+section.frames.length)
  const distances=m.balls.map(b=>offsets[b.index]+b.frame)
  for(let i=1;i<distances.length;i++) {
    assert.ok(Math.abs(distances[i-1]-distances[i]-interval)<1e-6)
  }
  assert.ok(Math.abs(m.balls.length-offsets.at(-1)/interval)<1)
  const finished=m.laps
  m.advance(10*interval/hz)
  assert.equal(m.laps,finished+10)
})

test('a missed ball keeps its velocity after the next attempt starts',()=>{
  const m=new Machine(42,8,5)
  const first=m.current
  assert.equal(first.trial.ok,false)
  m.advance(first.trial.frames.length/hz+.3)
  assert.notEqual(m.current,first)
  assert.equal(m.drops.length,1)
  const drop=m.drops[0]
  assert.ok(drop.miss && Math.abs(drop.age-.3)<1e-6)
  for(const prop of ['x','y','vx','vy']) assert.equal(drop[prop],first.trial[prop])
  m.advance(3)
  assert.ok(!m.drops.includes(drop))
  m.release(8,{x:.2,y:.3,vx:1,vy:-1},0,true)
  assert.deepEqual(m.drops.at(-1),{x:7.8,y:1.3,vx:-1,vy:-1,age:0,miss:true})
})

test('asset URLs match the release contents',()=>{
  assert.deepEqual(versions(),[],'node version.mjs で更新してください')
})

test('one random starter per cell, all 32 types kept and traversed',()=>{
  const m=new Machine(1234,8,5)
  assert.equal(m.initial.length,40)
  assert.equal(new Set(m.initial.map(p=>p.kind)).size,32)
  assert.equal(new Set(m.initial.map(p=>p.x)).size,40)
  assert.equal(new Set(m.initial.map(p=>p.y)).size,40)
  assert.deepEqual(m.initial,new Machine(1234,8,5).initial)
  assert.notDeepEqual(m.initial,new Machine(1235,8,5).initial)
  assert.deepEqual(m.current.parts,[m.initial[0]])
  m.advance(600)
  assert.ok(m.laps>0)
  for(const [i,cell] of m.cells.entries()) {
    const [starter]=cell.parts.filter(p=>p.initial)
    for(const key of ['kind','x','y']) assert.equal(starter[key],m.initial[i][key])
    assert.equal(cell.trial.hits.length,cell.parts.length)
  }
})

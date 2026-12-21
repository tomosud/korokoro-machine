// Run with node --test test.mjs (Node 22.7+).
import test from 'node:test'
import assert from 'node:assert/strict'
import {Machine,dimensions} from './machine.js'
import {random,search} from './search.js'

test('first cell converges including the six original regressions',()=>{
  for(const seed of [2640,3480,4670,5194,5301,5753,...Array(1000).keys()]) {
    const a=search(random(seed))
    assert.ok(a.length<=12 && a.at(-1).wins>=18 && a.at(-1).trial.ok, String(seed))
  }
})

test('complete two laps with real transfers, in both directions',()=>{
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
      assert.ok(cell.trial.down ? cell.parts.at(-1).stop : cell.parts.at(-1).kind)
    }
  }
})

test('frame rate does not alter selected apparatus',()=>{
  const a=new Machine(41,8,5), b=new Machine(41,8,5)
  a.advance(400)
  for(let i=0;i<24000;i++) b.advance(1/60)
  assert.deepEqual(a.cells.map(c=>c.parts),b.cells.map(c=>c.parts))
})

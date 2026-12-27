import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {csv,parse,validate,header,audit} from './format.mjs'
import {solve} from './core.mjs'
import {plan} from './plan.mjs'
import {samples} from './samples.mjs'
const read=f=>readFileSync(f,'utf8')
const start=parse(samples.citrus),fixed=start.slice(0,2)
const bench=JSON.parse(read('evidence/benchmark.json'))
const fixture=i=>bench.examples.find(x=>x.i===i).rows
test('standalone examples and web presets agree',()=>{
  for(const [k,s] of Object.entries(samples)){
    assert.equal(s,read('examples/'+k+'.csv'))
    const rows=parse(s)
    assert.deepEqual(plan(rows),JSON.parse(read('evidence/'+k+'.json')))
    assert.equal(csv(rows),s)
  }
})
test('known optimum with 2 served trays and tight position bound',()=>{
  const z=solve(start)
  assert.deepEqual(z.before.cost,[48,15])
  assert.deepEqual(z.after.cost,[15,3])
  assert.deepEqual(z.lower,[15,1])
  assert.equal(z.reason,'exhausted')
  assert.deepEqual(z.trays.slice(0,2),fixed)
  assert(z.after.positions.flat().every(n=>n===2))
})
test('adjacency is directional, no wraparound',()=>{
  const z=audit(fixed)
  assert.deepEqual(z.cost,[2,1])
  assert.deepEqual(z.follows[0],[0,2,0,0])
  assert.equal(z.follows[2][0],0)
})
test('separate cycle bound detects repeats missed by pooling',()=>{
  const z=solve(parse(samples.seven))
  assert.deepEqual(z.after.cost,[63,7])
  assert.deepEqual(z.lower,z.after.cost)
  assert.equal(z.reason,'bound')
})
test('zero position collisions cannot bridge disconnected blocks',()=>{
  const z=solve(parse(samples.split))
  assert.deepEqual(z.after.cost,[0,6])
  assert.equal(z.designAfter.unresolved.length,9)
  assert.equal(z.designAfter.contrasts,15)
})
test('protected optimum and unconstrained optimum can disagree',()=>{
  const z=plan(parse(samples.trade))
  assert(z.protectedProven)
  assert.deepEqual(z.balance.after.cost,[2,0])
  assert.deepEqual(z.alternative.after.cost,[3,0])
  assert.deepEqual(z.balance.newlyUnresolved,[['100','101']])
})
test('preserve a positive error df even when original order is required',()=>{
  const z=plan(fixture(109))
  assert(z.balance.designBefore.residualDF>0)
  assert.equal(z.balance.designAfter.residualDF,0)
  assert(z.protectedProven)
  assert.deepEqual(z.alternative.trays,fixture(109))
})
test('bounded repair cannot claim protected optimality',()=>{
  assert(!plan(fixture(114)).protectedProven)
})
test('no proof on budget cutoff',()=>{
  const z=solve(start,{budget:0,nodes:0})
  assert(!z.proven)
  assert.equal(z.reason,'budget')
  assert.deepEqual(z.trays,start)
})
test('all fixed and single tray',()=>{
  assert.deepEqual(solve(fixed).trays,fixed)
  const z=solve(fixed.slice(0,1))
  assert(z.proven)
  assert.equal(z.designAfter.residualDF,0)
  assert.equal(z.designAfter.unresolved.length,3)
})
test('pure function, independent copies and reproducible ordering',()=>{
  const rows=parse(samples.seven),z=solve(rows)
  assert.deepEqual(solve(rows),z)
  z.trays[0].codes.reverse()
  z.input[1].codes.reverse()
  assert.equal(csv(rows),samples.seven)
})
test('strict CSV subset, control characters, duplicate IDs and upload caps',()=>{
  assert.deepEqual(parse('\uFEFF'+samples.citrus.replaceAll('\n','\r\n')),start)
  for(const s of ['T,314,314,526,0','T,099,314,526,1','T,101,314,526,true','=SUM,101,314,526,1','A,101,314,526,1,x','T,101,314,526,0\nT,101,314,526,0','<img>,101,314,526,0'])
    assert.throws(()=>parse(header+'\n'+s))
  assert.throws(()=>parse(header))
  assert.throws(()=>parse(' '.repeat(16001)))
  assert.throws(()=>parse('wrong\nT,101,314,526,0'))
  assert.throws(()=>validate(Array.from({length:121},(_,i)=>({...fixed[0],id:'T'+i}))))
  assert.throws(()=>validate(Array.from({length:15},(_,i)=>({id:'T'+i,codes:['100','101',String(i+102)],locked:false}))))
})
test('invalid budgets and unrecognised keys rejected',()=>{
  for(const opts of [{ties:0},{nodes:-1},{budget:.1},{seed:NaN},{method:'other'}])
    assert.throws(()=>solve(start,opts))
  assert.throws(()=>validate([{...start[0],name:'extra'}]))
})
test('CLI rejects a corrupted fixed row',()=>{
  const p=spawnSync('node',['cli.mjs','verify','examples/citrus.csv','evidence/rejected.json'])
  assert.equal(p.status,1)
  assert.match(p.stderr.toString(),/mismatch/)
})
test('feasible schedule and full proof with local optimisation disabled',()=>{
  const z=solve(start,{budget:0})
  assert(z.proven)
  assert.deepEqual(z.after.cost,[15,3])
  assert(z.trays.every((r,i)=>r.codes.slice().sort().join()===start[i].codes.join()))
})
test('comparison sheet exports the protected choice',()=>{
  const p=spawnSync('node',['cli.mjs','csv','examples/trade.csv'])
  assert.equal(p.stdout.toString(),csv(plan(parse(samples.trade)).alternative.trays))
})

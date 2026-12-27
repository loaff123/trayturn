import {plan} from './plan.mjs'
import {solve} from './core.mjs'
import {parse} from './format.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const seed=17431
let state=seed
function draw(n){
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return Math.floor(state*n/4294967296)
}
function sample(m,n){
  const codes=Array.from({length:n},(_,i)=>String(100+i))
  return Array.from({length:m},(_,i)=>{
    const a=codes.slice()
    const codes3=Array.from({length:3},()=>a.splice(draw(a.length),1)[0])
    return {id:'R'+i,codes:codes3,locked:draw(5)===0}
  })
}
const cmp=([a,b],[c,d])=>a-c||b-d
const methods=['random','single','paired','hybrid','first']
function run(rows,method,budget,limit){
  const params=method==='hybrid'||method==='first'?{budget:budget/2,nodes:budget/2,ties:method==='first'?1:32}:{budget,nodes:0,method}
  const t=performance.now(),z=solve(rows,params),ms=performance.now()-t
  assert(ms<limit&&cmp(z.after.cost,z.before.cost)<=0&&z.steps+z.visited<=budget)
  assert.deepEqual(z.trays.map(key),rows.map(key))
  return {lost:z.newlyUnresolved.length,cost:z.after.cost,unresolved:z.designAfter.unresolved.length,ms,steps:z.steps,visited:z.visited,proven:z.proven}
}
function key(r){return [r.id,r.locked,r.locked?r.codes:r.codes.slice().sort()]}
const logs=[],examples=[]
const budget=36000
for(let i=0;i<123;i++){
  const key=['citrus','seven','split'][i]
  const rows=key?parse(readFileSync('examples/'+key+'.csv','utf8')):sample(6+draw(20),4+draw(6))
  const result={id:key||i,m:rows.length}
  for(let k=0;k<5;k++){
    const method=methods[(k+i)%5]
    result[method]=run(rows,method,budget,2000)
  }
  const t=performance.now()
  const {balance:full,alternative,attempts,protectedProven}=plan(rows)
  const recommended=alternative??full
  const ms=performance.now()-t
  assert(ms<2000)
  const retained=new Set(full.designBefore.unresolved.map(p=>p.join()))
  assert(recommended.designAfter.unresolved.every(pair=>retained.has(pair.join())))
  assert.deepEqual(recommended.trays.map(r=>[r.id,r.locked,r.locked?r.codes:r.codes.slice().sort()]),rows.map(r=>[r.id,r.locked,r.locked?r.codes:r.codes.slice().sort()]))
  assert(cmp(recommended.after.cost,full.before.cost)<=0)
  assert(!full.designBefore.residualDF||recommended.designAfter.residualDF>0)
  result.recommended={protectedProven,df:[full.designBefore.residualDF,full.designAfter.residualDF,recommended.designAfter.residualDF],cost:recommended.after.cost,attempts,ms,unresolved:recommended.designAfter.unresolved.length}
  result.balance={cost:full.after.cost,proven:full.proven}
  result.defaultLost=full.newlyUnresolved.length
  result.input=full.before.cost
  result.beforeUnresolved=full.designBefore.unresolved.length
  if(alternative||result.defaultLost||result.hybrid.lost||i<6||cmp(result.paired.cost,result.single.cost)>0||result.paired.unresolved>result.beforeUnresolved)examples.push({i,rows})
  logs.push(result)
}
const group=logs.slice(3)
const vs=(a,b)=>[-1,0,1].map(s=>group.filter(r=>Math.sign(cmp(r[a].cost,r[b].cost))===s).length)
const stats={}
for(const m of methods){
  const t=group.map(r=>r[m].ms).sort((a,b)=>a-b)
  stats[m]={lost:group.filter(r=>r[m].lost).length,vsRandom:vs(m,'random'),vsSingle:vs(m,'single'),vsPaired:vs(m,'paired'),
    proven:group.filter(r=>r[m].proven).length,moreUnresolved:group.filter(r=>r[m].unresolved>r.beforeUnresolved).length,
    medianMs:(t[59]+t[60])/2,maxMs:t.at(-1)}
}
const stress=[]
for(const n of [3,7,16]){
  const rows=sample(120,n)
  const t=performance.now(),{balance:z}=plan(rows),ms=performance.now()-t
  assert(ms<10000&&cmp(z.after.cost,z.before.cost)<=0)
  assert.deepEqual(z.trays.map(key),rows.map(key))
  stress.push({n,before:z.before.cost,after:z.after.cost,ms,lower:z.lower,reason:z.reason})
}
console.log(JSON.stringify({seed,budget,stats,stress,peakKiB:process.resourceUsage().maxRSS,logs,examples}))

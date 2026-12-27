import {design} from "./design.mjs"
import {audit,validate} from './format.mjs'
export const perms=[[0,1,2],[1,2,0],[2,0,1],[2,1,0],[1,0,2],[0,2,1]]
const choose=x=>x*(x-1)/2
// Each new token collides with every token already in its bin.
function extra(a,b,c,t,cap=t){
  let x=a,y=b,z=c,total=0
  while(t--){
    if(x<a+cap&&(y>=b+cap||x<=y)&&(z>=c+cap||x<=z))total+=x++
    else if(y<b+cap&&(z>=c+cap||y<=z))total+=y++
    else total+=z++
  }
  return total
}
function bounds(locked,groups,n){
  const fixed=new Int32Array(n*n),caps=new Int32Array(n*n)
  for(const [a,b,c] of locked){fixed[a*n+b]++;fixed[b*n+c]++}
  let separate=0,hits=0
  for(const {ix:[a,b,c],size:r} of groups){
    const f=[a*n+b,b*n+c,c*n+a],g=[b*n+a,c*n+b,a*n+c]
    for(const i of [...f,...g])caps[i]+=r
    let best=Infinity
    const forward=f.map(i=>fixed[i]),reverse=g.map(i=>fixed[i])
    for(let k=0;k<=r;k++)best=Math.min(best,extra(...forward,2*k,k)+extra(...reverse,2*(r-k),r-k))
    separate+=best
    hits+=2*r
  }
  const marginal=[]
  caps.forEach((r,i)=>{for(let k=0;k<r;k++)marginal.push(fixed[i]+k)})
  const pooled=marginal.sort((a,b)=>a-b).slice(0,hits).reduce((a,b)=>a+b,0)
  return fixed.reduce((s,x)=>s+choose(x),0)+Math.max(separate,pooled)
}
export function solve(rows,{seed=73,budget=120000,nodes=240000,method='paired',ties=32}={}){
  const labels=validate(rows),n=labels.length,m=rows.length
  if(!Number.isInteger(ties)||ties<1||ties>64||![seed,budget,nodes].every(x=>Number.isInteger(x)&&x>=0&&x<=2000000)||
     !['paired','single','random'].includes(method))throw Error('budget')
  const base=choose(2*m)+1,offset=3*n
  const cells=new Int32Array(offset+n*n),left=new Int32Array(n)
  const indexes=rows.map(row=>row.codes.map(x=>labels.indexOf(x)))
  const features=([a,b,c])=>[3*a,3*b+1,3*c+2,offset+a*n+b,offset+b*n+c]
  let score=0
  function add(v){
    score+=base*(cells[v[0]]++ + cells[v[1]]++ + cells[v[2]]++) + cells[v[3]]++ + cells[v[4]]++
  }
  function remove(v){
    score-=base*(--cells[v[0]] + --cells[v[1]] + --cells[v[2]]) + --cells[v[3]] + --cells[v[4]]
  }
  const fixed=[],map=new Map(),free=[]
  rows.forEach((row,i)=>{
    const x=indexes[i]
    if(row.locked){fixed.push(x);add(features(x));return}
    const ix=x.slice().sort((a,b)=>a-b),key=ix.join()
    if(!map.has(key))map.set(key,{ix,size:0})
    const group=map.get(key)
    group.size++
    ix.forEach(a=>left[a]++)
    const options=perms.map(p=>p.map(j=>ix[j]))
    free.push({i,group,options,v:options.map(features),start:options.findIndex(o=>o.join()===x.join())})
  })
  const positionFloor=i=>{
    const a=cells[3*i],b=cells[3*i+1],c=cells[3*i+2]
    return choose(a)+choose(b)+choose(c)+extra(a,b,c,left[i])
  }
  const lower=[left.reduce((s,_,i)=>s+positionFloor(i),0),bounds(fixed,map.values(),n)]
  const target=lower[0]*base+lower[1]
  free.sort((a,b)=>b.group.size-a.group.size||a.group.ix.reduce((s,i)=>s-left[i],0)-b.group.ix.reduce((s,i)=>s-left[i],0)||a.i-b.i)
  const count=free.length,sel=free.map(f=>f.start)
  const put=i=>add(free[i].v[sel[i]]),take=i=>remove(free[i].v[sel[i]])
  function setAll(on){for(let i=0;i<count;i++)on?put(i):take(i)}
  setAll(true)
  let best=score,steps=0,state=seed
  const pool=new Map([[sel.join(''),sel.slice()]])
  function update(){
    if(score<best){best=score;pool.clear()}
    if(score===best&&pool.size<ties)pool.set(sel.join(''),sel.slice())
  }
  function random(){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return Math.floor(state*6/4294967296)
  }
  function improve(pair){
    let value=score,move
    for(let i=0;i<count&&steps<budget;i++){
      const old=sel[i]
      take(i)
      for(let j=pair?i+1:i;j<(pair?count:i+1)&&steps<budget;j++){
        const other=sel[j]
        if(pair)take(j)
        for(let a=0;a<6&&steps<budget;a++)if(old!==a){
          sel[i]=a;put(i)
          for(let b=0;b<(pair?6:1)&&steps<budget;b++)if(!pair||other!==b){
            if(pair){sel[j]=b;put(j)}
            steps++
            if(score<value){value=score;move=[i,a,j,b]}
            if(score<=best)update()
            if(pair)take(j)
          }
          take(i)
        }
        if(pair){sel[j]=other;put(j)}
      }
      sel[i]=old;put(i)
    }
    if(!move)return false
    const [i,a,j,b]=move
    take(i);sel[i]=a;put(i)
    if(pair){take(j);sel[j]=b;put(j)}
    return true
  }
  while(count&&steps<budget&&best>target){
    if(steps||method==='random'){
      setAll(false)
      for(let i=0;i<count;i++)sel[i]=random()
      setAll(true);steps++;update()
    }
    if(method!=='random')while(steps<budget&&best>target&&
      (improve(false)||(method==='paired'&&improve(true)))){}
  }
  setAll(false)
  let visited=0,cut=false
  // Identical free triples are exchangeable, even if interleaved.
  const previous=new Map(),prior=free.map((f,i)=>{
    const j=previous.get(f.group)??-1
    previous.set(f.group,i)
    return j
  })
  function search(i,floor){
    if(best===target)return
    if(i===count){update();return}
    const f=free[i],ids=f.group.ix
    const begin=prior[i]<0?0:sel[prior[i]]
    let rest=floor
    for(const id of ids){rest-=positionFloor(id);left[id]--}
    for(let k=begin;k<6&&best>target;k++){
      if(visited>=nodes){cut=true;break}
      visited++
      sel[i]=k;put(i)
      let bound=rest
      for(const id of ids)bound+=positionFloor(id)
      if(bound*base+Math.max(lower[1],score%base)<best)search(i+1,bound)
      take(i)
      if(cut)break
    }
    for(const id of ids)left[id]++
  }
  search(0,lower[0])
  // Sample ties encountered in local search. There is no tertiary optimality claim.
  const designBefore=design(rows,labels)
  const old=new Set(designBefore.unresolved.map(pair=>pair.join()))
  let trays,designAfter,newlyUnresolved,checked=0,merit=Infinity
  for(const win of pool.values()){
    const candidate=rows.map(r=>({...r,codes:r.codes.slice()}))
    free.forEach((f,i)=>{candidate[f.i].codes=f.options[win[i]].map(x=>labels[x])})
    const info=design(candidate,labels)
    const lost=info.unresolved.filter(pair=>!old.has(pair.join()))
    const penalty=lost.length*(info.contrasts+1)+info.unresolved.length
    checked++
    if(penalty<merit){
      merit=penalty
      trays=candidate
      designAfter=info
      newlyUnresolved=lost
    }
    if(!merit)break
  }
  const after=audit(trays)
  if(after.cost[0]*base+after.cost[1]!==best||after.cost.some((v,i)=>v<lower[i]))throw Error('internal')
  return {input:rows.map(r=>({...r,codes:r.codes.slice()})),trays,designBefore,designAfter,newlyUnresolved,checked,ties,before:audit(rows),after,lower,proven:best===target||!cut,
    reason:best===target?'bound':cut?'budget':'exhausted',steps,visited,seed,budget,nodes,method}
}

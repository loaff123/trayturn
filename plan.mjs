import {audit} from './format.mjs'
import {solve,perms} from './core.mjs'
import {design} from './design.mjs'
const compare=(a,b)=>a[0]-b[0]||a[1]-b[1]

// Preserve every estimable input contrast and a positive residual df if present.
// Always fall back to the original trays when the search is inconclusive.
export function plan(rows){
  const z=solve(rows)
  const positive=z.designBefore.residualDF>0
  if(!z.newlyUnresolved.length&&(!positive||z.designAfter.residualDF>0))
    return {balance:z,alternative:null,attempts:0,protectedProven:z.proven}
  const {labels,cost}=z.before
  const known=new Set(z.designBefore.unresolved.map(p=>p.join()))
  const candidates=new Map()
  let movesTried=0
  function rearrange(source,moves){
    const trays=source.slice()
    for(const [i,a] of moves){
      const row=source[i]
      trays[i]={...row,codes:perms[a].map(j=>row.codes[j])}
    }
    return trays
  }
  function offer(source,moves){
    movesTried++
    const trays=rearrange(source,moves)
    const value=audit(trays).cost
    if(compare(value,cost)>=0)return
    const key=trays.map(r=>r.codes.join('')).join('')
    candidates.set(key,{value,moves,source})
  }
  const free=rows.map((_,i)=>i).filter(i=>!rows[i].locked)
  const small=free.length<=5&&rows.length<=12
  if(small){
    for(let k=1;k<6**free.length;k++){
      let x=k
      const moves=[]
      for(const i of free){
        if(x%6)moves.push([i,x%6])
        x=Math.floor(x/6)
      }
      offer(rows,moves)
    }
  }else{
    for(const source of [z.trays,rows])for(const i of free)
      for(let a=1;a<6;a++)offer(source,[[i,a]])
    outer:for(const i of free)for(const j of free)if(j>i)
      for(let a=1;a<6;a++)for(let b=1;b<6;b++)for(const source of [z.trays,rows]){
        offer(source,[[i,a],[j,b]])
        if(movesTried>=5000)break outer
      }
  }
  const ordered=[...candidates.values()].sort((a,b)=>compare(a.value,b.value))
  let attempts=0
  for(const {moves,source,value} of ordered.slice(0,small?ordered.length:512)){
    const trays=rearrange(source,moves).map(r=>({...r,codes:r.codes.slice()}))
    const info=design(trays,labels)
    attempts++
    if((!positive||info.residualDF>0)&&info.unresolved.every(x=>known.has(x.join())))
      return {balance:z,alternative:{trays,after:audit(trays),designAfter:info},attempts,
        protectedProven:small||(z.proven&&compare(value,z.after.cost)===0)}
  }
  return {balance:z,alternative:{trays:z.input,after:z.before,designAfter:z.designBefore},attempts,
    protectedProven:(small&&attempts===ordered.length)||(z.proven&&compare(cost,z.after.cost)===0)}
}

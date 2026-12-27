// Subtract each tray's first observation to eliminate every tray intercept.
// Fraction-free elimination. Switch to arbitrary precision before any unsafe
// product, including subtraction of two products with opposite signs.
function primitive(v,zero,one){
  let g=zero
  for(let x of v){
    if(x<zero)x=-x
    while(x)[g,x]=[x,g%x]
    if(g===one)return v
  }
  if(g>one)for(let i=0;i<v.length;i++)v[i]/=g
  return v
}
export function design(rows,labels){
  return eliminate(rows,labels,0,1)??eliminate(rows,labels,0n,1n)
}
function eliminate(rows,labels,zero,one){
  const n=labels.length,width=2*n+2
  const blank=()=>Array(width).fill(zero)
  const basis=new Map()
  let overflow=false
  function reduce(v,insert){
    for(let j=0;j<width;j++){
      if(!v[j])continue
      const b=basis.get(j)
      if(!b){
        if(insert)basis.set(j,v)
        return false
      }
      const c=v[j]
      for(let k=j;k<width;k++)v[k]=v[k]*b[j]-b[k]*c
      primitive(v,zero,one)
      if(one===1&&v.some(x=>Math.abs(x)>33554432)){overflow=true;return false}
    }
    return true
  }
  for(const row of rows){
    const ix=row.codes.map(x=>labels.indexOf(x))
    for(let k=1;k<=2;k++){
      const v=blank()
      v[ix[k]]=one
      v[ix[0]]=-one
      v[n+ix[k-1]]=one
      v[2*n+k-1]=one
      reduce(v,true)
      if(overflow)return null
    }
  }
  const unresolved=[]
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){
    const v=blank()
    v[j]=one
    v[i]=-one
    if(!reduce(v,false))unresolved.push([labels[j],labels[i]])
    if(overflow)return null
  }
  return {rankAfterTrayRemoval:basis.size,residualDF:2*rows.length-basis.size,
    contrasts:n*(n-1)/2,unresolved}
}

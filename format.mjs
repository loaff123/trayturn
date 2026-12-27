export const header='tray,first,second,third,locked'
export function validate(rows){
  if(!Array.isArray(rows)||!rows.length||rows.length>120)throw Error('size')
  const names=new Set(),products=new Set()
  for(const r of rows){
    if(!r||Object.keys(r).sort().join()!=='codes,id,locked'||typeof r.locked!=='boolean')throw Error('schema')
    if(typeof r.id!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,15}$/.test(r.id)||names.has(r.id))throw Error('tray')
    names.add(r.id)
    if(!Array.isArray(r.codes)||r.codes.length!==3||new Set(r.codes).size!==3)throw Error('distinct')
    for(const code of r.codes){
      if(typeof code!=='string'||!/^[1-9][0-9]{2}$/.test(code))throw Error('code')
      products.add(code)
    }
  }
  if(products.size>16)throw Error('products')
  return [...products].sort()
}
export function parse(s){
  if(typeof s!=='string'||s.length>16000)throw Error('size')
  const lines=s.trim().split(/\r?\n/)
  if(lines.shift()!==header)throw Error('header')
  const rows=lines.map(line=>{
    const a=line.split(',').map(x=>x.trim())
    if(a.length!==5||!['0','1'].includes(a[4]))throw Error('columns')
    return {id:a[0],codes:a.slice(1,4),locked:a[4]==='1'}
  })
  validate(rows)
  return rows
}
export function csv(rows){
  validate(rows)
  return [header,...rows.map(r=>[r.id,...r.codes,+r.locked].join(','))].join('\n')+'\n'
}
export function audit(rows){
  const labels=validate(rows),n=labels.length
  const positions=labels.map(()=>[0,0,0]),follows=labels.map(()=>Array(n).fill(0))
  let p=0,q=0
  for(const row of rows){
    const ix=row.codes.map(x=>labels.indexOf(x))
    ix.forEach((x,j)=>{
      p+=positions[x][j]++
      if(j)q+=follows[ix[j-1]][x]++
    })
  }
  return {labels,positions,follows,cost:[p,q]}
}

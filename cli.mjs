import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {plan} from './plan.mjs'
import {parse,csv,audit} from './format.mjs'
import {design} from './design.mjs'

try{
  const [cmd,path,file]=process.argv.slice(2)
  if(!['demo','audit','solve','csv','verify'].includes(cmd))throw Error('command')
  const rows=parse(readFileSync(cmd==='demo'?'examples/citrus.csv':path,'utf8'))
  const show=x=>console.log(JSON.stringify(x,null,2))
  if(cmd==='audit'){
    const z=audit(rows)
    show({...z,design:design(rows,z.labels)})
  }else{
    const report=plan(rows)
    if(cmd==='verify'){
      if(!isDeepStrictEqual(report,JSON.parse(readFileSync(file,'utf8'))))throw Error('report mismatch')
      console.log('Verified by replay')
    }else if(cmd==='csv')process.stdout.write(csv((report.alternative??report.balance).trays))
    else show(report)
  }
}catch(e){
  console.error(e.message)
  console.error('node cli.mjs demo | audit input.csv | solve input.csv | csv input.csv | verify input.csv report.json')
  process.exitCode=1
}

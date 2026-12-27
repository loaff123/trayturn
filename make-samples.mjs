import {readFileSync} from 'node:fs'
const sources=['citrus','trade','seven','split'].map(k=>[k,readFileSync('examples/'+k+'.csv','utf8')])
console.log('export const samples='+JSON.stringify(Object.fromEntries(sources),null,2))

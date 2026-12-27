import {plan} from "./plan.mjs"
import {readFileSync} from 'node:fs'
import {solve} from './core.mjs'
console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(rows=>process.argv[2]==='safe'?plan(rows):solve(rows))))

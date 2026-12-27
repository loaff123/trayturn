import {plan} from './plan.mjs'
self.onmessage=e=>{
  try{self.postMessage({report:plan(e.data)})}
  catch{self.postMessage({error:true})}
}

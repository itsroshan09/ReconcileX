import {demo,fields} from '../frontend/data.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
mkdirSync('demo-data',{recursive:true})
for(let i=0;i<3;i++)for(let k of ['E','T']){
 const rows=demo(i)[k].map(x=>fields.map(f=>f==='amount'?BigInt(x.amount)/100n:x[f]))
 writeFileSync('demo-data/'+i+k+'.csv',[fields,...rows].map(r=>r.join(',')).join('\n')+'\n')
}
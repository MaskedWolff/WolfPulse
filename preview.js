import {page,report} from './worker.js'
import {writeFileSync} from 'node:fs'
const list=['Storefront','Orders API','Media'].map((name,i)=>({name,url:String(i)}))
const data=list.map((_,i)=>Array.from({length:288},(_,j)=>{
  const ok=!(i===1 && j>=251 && j<254)
  return {ok,code:ok?200:503,ms:89+i*47,time:Date.now()-(287-j)*300000}
}))
writeFileSync('demo.html',page(report(data,list),true))

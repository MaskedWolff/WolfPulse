import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{services,collect,probe,report,page} from './worker.js'
const url=services[0].url
for(const code of [200,204,301,503,0]) test('probe '+code,async()=>{
  const sample=await probe(url,async()=>{if(!code)throw Error();return new Response(null,{status:code})})
  assert.equal(sample.ok,[200,204].includes(code))
  assert.equal(sample.code,code)
})
test('retention and recovery',async()=>{
  let data={[url]:Array(288).fill({time:Date.now(),ok:false})}
  const kv={get:async()=>data,put:async(_,s)=>{data=JSON.parse(s)}}
  await collect(kv,services,async()=>new Response())
  assert.equal(data[url].length,288)
  assert.equal(report(data)[0].state,'Up')
  assert.equal(report(data)[0].uptime,'0.35%')
})
test('stale and expired',()=>{
  const data={[url]:[{time:0,ok:true}]}
  assert.equal(report(data,services,910000)[0].state,'Stale')
  assert.equal(report(data,services,86400000)[0].state,'Pending')
})
test('public routes omit target',async()=>{
  for(const path of ['/','/api/status','/missing']){
    const res=await worker.fetch(new Request('https://test.invalid'+path),{HISTORY:{get:async()=>null}})
    assert.equal(res.status,path==='/missing'?404:200)
    assert.ok(!(await res.text()).includes(url))
  }
})
test('escape labels',()=>assert.ok(!page(report(null,[{name:'<script>',url}])).includes('<script>')))

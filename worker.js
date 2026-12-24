// Use only public health endpoints you operate or have permission to monitor.
export const services = [
  {name:'Website', url:'https://example.com/'}
]

export async function probe(url, send = fetch) {
  const start = Date.now()
  let code = 0
  try {
    const response = await send(url, {redirect:'manual', signal:AbortSignal.timeout(8000)})
    code = response.status
    await response.body?.cancel()
  } catch { code = 0 }
  return {time:start, ms:Date.now()-start, code, ok:code>=200 && code<300}
}

export async function collect(kv, list = services, send = fetch) {
  const data = await kv.get('samples','json') || {}
  const entries = await Promise.all(list.map(async ({url}) => {
    const point = await probe(url,send)
    return [url, [...(data[url] || []),point].slice(-288)]
  }))
  await kv.put('samples',JSON.stringify(Object.fromEntries(entries)))
}

export function report(data, list = services, now = Date.now()) {
  return list.map(({name,url}) => {
    const history = (data?.[url] || []).filter(p=>now-p.time<86400000)
    const last = history.at(-1)
    const state = !last ? 'Pending' : now-last.time>900000 ? 'Stale' : last.ok ? 'Up' : 'Down'
    const uptime = last ? (100*history.filter(p=>p.ok).length/history.length).toFixed(2)+'%' : '—'
    return {name,state,uptime,history}
  })
}

const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const stamp = p => new Date(p.time).toISOString().slice(11,16)+' UTC'
export function page(rows, demo=false) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="refresh" content="60"><title>WolfPulse | Status</title>
  <style>
  *{box-sizing:border-box}body{background:#0a1019;color:#eff6ff;font:16px system-ui;margin:0}
  main{max-width:850px;margin:auto;padding:7vh 5%}header,section,footer{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
  strong{letter-spacing:2px;color:#61e7bd}h1{font-size:clamp(29px,5vw,46px);letter-spacing:-1px;margin:48px 0 22px}
  article{background:#121e2e;border:1px solid #283950;padding:22px;border-radius:18px;margin:15px 0}
  h2{font-size:20px;margin:0;overflow-wrap:anywhere}small,footer{color:#acbed5;font-size:13px}
  b{color:#ffd280}.Up{color:#61e7bd}.Down{color:#ff8999}
  div{display:flex;gap:2px;margin:22px 0 12px}i{height:32px;flex:1;border-radius:3px;background:#304157}
  i.Up,i.Down{background:currentColor}a{color:#90caff}p{line-height:1.7}
  </style><main><header><strong>〽 WOLFPULSE</strong><small>${demo?'DEMO · Sample data':'Checks every 5 min'}</small></header>
  <h1>${rows.every(r=>r.state==='Up')?'All systems operational':rows.some(r=>r.state==='Down')?'Service disruption':'Awaiting fresh checks'}</h1>
  ${rows.map(({name,state,uptime,history})=>{
    const p=history.at(-1)
    return `<article><section><h2>${escape(name)}</h2><b class="${state}">${state}</b></section>
    <p>${uptime} uptime · ${history.length} checks in 24h<br><small>${p?stamp(p)+' · '+(p.code?'HTTP '+p.code+' · '+p.ms+' ms':'Network error or timeout'):'Waiting for first check'}</small></p>
    <div aria-label="Last 60 checks">${'<i></i>'.repeat(Math.max(0,60-history.length))}${history.slice(-60).map(x=>`<i class="${x.ok?'Up':'Down'}" title="${stamp(x)} · ${x.code||'Failed'}"></i>`).join('')}</div>
    <footer><span>Last 60 checks</span><span>Latest →</span></footer></article>`
  }).join('')}
  <footer>Refreshes every minute ${demo?'':'<a href="/api/status">JSON status ↗</a>'}</footer></main></html>`
}

export default {
  async scheduled(event, env) { await collect(env.HISTORY) },
  async fetch(request,env) {
    const path = new URL(request.url).pathname
    if (!['/','/api/status'].includes(path)) return new Response('Not found',{status:404})
    const rows = report(await env.HISTORY.get('samples','json'))
    const headers = {'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}
    if(path==='/api/status') return Response.json(rows,{headers})
    return new Response(page(rows),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
  }
}

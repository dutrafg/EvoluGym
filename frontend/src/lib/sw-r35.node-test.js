import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=readFileSync(new URL('../../public/sw.js',import.meta.url),'utf8').replace('__EVOLUGYM_LOCAL__','1')
const shell='<meta name="evolugym-shell"><div id="root"></div><script src="/assets/app.js"></script>'
const html=s=>new Response(s,{headers:{'content-type':'text/html'}})
function harness(fetch){
  let skipped=0
  const handlers={},entries=new Map()
  const cache={put:async(k,v)=>entries.set(k,v),match:async k=>entries.get(k),add:async()=>{}}
  const self={addEventListener:(k,f)=>handlers[k]=f,skipWaiting:async()=>{skipped++}}
  vm.runInNewContext(source,{self,location:new URL('https://test.local'),URL,Response,fetch,caches:{open:async()=>cache},setTimeout,clearTimeout})
  const event=(type,fields={})=>{let promise;handlers[type]({...fields,waitUntil:p=>promise=p});return promise}
  return {event,entries,skipped:()=>skipped}
}
test('SW válido instala sem ativação automática',async()=>{
  const h=harness(async u=>u==='index.html'?html(shell):new Response('ok',{headers:{'content-type':'application/javascript'}}))
  await h.event('install');assert.equal(h.skipped(),0);assert.ok(h.entries.has('index.html'))
  await h.event('message',{source:{url:'https://other.local'},data:{type:'EG_ACTIVATE'}});assert.equal(h.skipped(),0)
  await h.event('message',{source:{url:'https://test.local'},data:{type:'EG_ACTIVATE'}});assert.equal(h.skipped(),1)
})
test('SW rejeita portal cativo e não grava shell',async()=>{
  const h=harness(async()=>html('<html>login</html>'))
  await assert.rejects(h.event('install'));assert.equal(h.entries.size,0)
})
test('SW rejeita HTML em vez do bundle',async()=>{
  const h=harness(async u=>u==='index.html'?html(shell):html('<html>erro</html>'))
  await assert.rejects(h.event('install'));assert.equal(h.entries.has('index.html'),false)
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cleanEvent,readEvents,logEvent,clearEvents,observe,logPersistent,eventSummary,diagnosticRoute,classifyBrowserError,REVISION} from './evolugym-log.js'
import {restProbe} from './diagnostic-probes.js'

// Simula apenas o armazenamento dos logs; não simula IndexedDB nem declara teste de navegador.
const data=new Map()
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}})
test('remove campos privados',()=>assert.deepEqual(cleanEvent({event:'student-create',status:'OK',at:1,ms:2,name:'PRIVATE',load:99}),{event:'student-create',status:'OK',at:1,ms:2,revision:'legacy'}))
test('rejeita categorias e estados arbitrários',()=>{assert.equal(cleanEvent({event:'PRIVATE',status:'OK',at:1,ms:0}),null);assert.equal(cleanEvent({event:'student-create',status:'PRIVATE',at:1,ms:0}),null)})
test('limita duração',()=>assert.equal(cleanEvent({event:'student-list',status:'OK',at:1,ms:1e20}).ms,86400000))
test('log limitado a 250',()=>{clearEvents();for(let i=0;i<300;i++)logEvent('training-read','OK',i);assert.equal(readEvents().length,250)})
test('observa retorno e falha sem guardar mensagem',async()=>{clearEvents();assert.equal(await observe('training-read',()=>42),42);await assert.rejects(observe('training-save',()=>{throw new Error('PRIVATE_NAME')}));assert.ok(readEvents().some(e=>e.event==='training-save'&&e.status==='ERROR'));assert.ok(!JSON.stringify(readEvents()).includes('PRIVATE_NAME'))})
test('sanitiza armazenamento adulterado',()=>{clearEvents();data.set('evolugym-diagnostic-v1',JSON.stringify([{event:'student-list',status:'OK',at:1,ms:2,private:'PRIVATE'}]));assert.ok(!JSON.stringify(readEvents()).includes('PRIVATE'));assert.equal(readEvents().length,1)})
test('limpeza dos logs',()=>{clearEvents();assert.equal(readEvents().length,0);assert.equal(logPersistent(),true)})
test('quota indisponível preserva log em memória',()=>{const saved=globalThis.localStorage;Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem(){throw Error()},setItem(){throw Error()}}});logEvent('js-error','ERROR');assert.ok(readEvents().some(e=>e.event==='js-error'));assert.equal(logPersistent(),false);Object.defineProperty(globalThis,'localStorage',{configurable:true,value:saved});clearEvents()})
test('cronômetro e correção na prova de diagnóstico',()=>restProbe())

test('versão nova e legado separados',()=>{clearEvents();data.set('evolugym-diagnostic-v1',JSON.stringify([{event:'js-error',status:'ERROR',at:1,ms:0},{event:'js-error',status:'ERROR',at:2,ms:0,revision:'0.1-R20'}]));logEvent('js-error','ERROR',0,{type:'TypeError'});const sum=eventSummary();assert.deepEqual(sum,{current:1,currentErrors:1,older:1,olderErrors:1,legacy:1,legacyErrors:1});assert.equal(readEvents().at(-1).revision,REVISION)})
test('não registra UUID ou rota arbitrária',()=>{assert.equal(diagnosticRoute('#/alunos/PRIVATE_UUID'),'alunos');assert.equal(diagnosticRoute('#/PRIVATE'),'other');assert.equal(cleanEvent({event:'js-error',status:'ERROR',ms:0,at:1,route:'PRIVATE',type:'PRIVATE',revision:'PRIVATE'}).revision,'legacy')})
test('separa recurso de erro JS e retém só coordenadas técnicas',()=>{assert.deepEqual(classifyBrowserError({target:{tagName:'IMG',src:'PRIVATE'}}),{event:'resource-error',type:'image'});const v=classifyBrowserError({error:new TypeError('PRIVATE'),lineno:10,colno:20,filename:'PRIVATE'});assert.deepEqual(v,{event:'js-error',type:'TypeError',line:10,column:20});assert.ok(!JSON.stringify(v).includes('PRIVATE'))})
test('eventos idênticos no mesmo milissegundo permanecem distintos',()=>{
  clearEvents()
  const now=Date.now;Date.now=()=>12345
  try{logEvent('js-error','ERROR');logEvent('js-error','ERROR');assert.equal(readEvents().length,2)}
  finally{Date.now=now;clearEvents()}
})

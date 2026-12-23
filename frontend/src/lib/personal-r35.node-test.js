import test from 'node:test'
import assert from 'node:assert/strict'
import {canFinishWorkout,numberField,planFields,recordedRow} from './personal-session.js'
import {DEFAULTS,readSettings,saveSettings,validateSettings} from './personal-settings.js'
import {checkPersonalUpdate,activatePersonalUpdate} from './pwa-update.js'

test('aquecimento confirmado não permite concluir',()=>{
  assert.equal(canFinishWorkout({entries:[{sets:[{phase:'warmup',done:true},{warmup:true,done:true},{done:false}]}]}),false)
  assert.equal(canFinishWorkout({entries:[{sets:[{phase:'work',done:true,w:0,r:10}]}]}),true)
})
test('carga decimal brasileira',()=>assert.equal(numberField('12,5',0,100),12.5))
test('drop-set novo exige carga, legado continua importável',()=>{
  const p={method:'drop',sets:3,reps:10,weight:0,rest:90,warmupSets:0,count:2,pct:20}
  assert.throws(()=>planFields(p))
  assert.equal(planFields(p,{allowLegacyZeroDrop:true}).weight,0)
})
test('drop confirmado exige repetições positivas',()=>assert.throws(()=>recordedRow({drops:[{}]},{w:30,r:10,drops:[{w:15,r:0}]})))
test('ajustes locais têm padrões e persistência',()=>{
  const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}
  assert.deepEqual(readSettings(store),DEFAULTS)
  const edited={...DEFAULTS,rest:120,sets:4,trainer:' Personal '}
  saveSettings(edited,store)
  assert.deepEqual(readSettings(store),{...edited,trainer:'Personal'})
  assert.equal(DEFAULTS.rest,90)
})
test('ajuste inválido não substitui valores salvos',()=>{
  assert.throws(()=>validateSettings({...DEFAULTS,sets:0}))
  assert.throws(()=>validateSettings({...DEFAULTS,rest:901}))
  assert.deepEqual(readSettings({getItem(){throw Error()}}),DEFAULTS)
  assert.deepEqual(readSettings({getItem:()=>'{'}),DEFAULTS)
})
test('SW em espera informa atualização disponível sem ativar',async()=>{
  assert.equal(await checkPersonalUpdate({getRegistration:async()=>({waiting:{postMessage(){throw Error()}},update:async()=>{}})},true),'ready')
})
test('ativação explícita aguarda troca do controlador',async()=>{
  const worker=new EventTarget()
  worker.getRegistration=async()=>({waiting:{postMessage(value){assert.deepEqual(value,{type:'EG_ACTIVATE'});worker.dispatchEvent(new Event('controllerchange'))}}})
  assert.equal(await activatePersonalUpdate(worker),'activated')
})

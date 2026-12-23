import test from 'node:test'
import assert from 'node:assert/strict'
import {canFinishWorkout} from './personal-session.js'
import {checkPersonalUpdate} from './pwa-update.js'
test('bloqueia sessão vazia, sem registros ou inválida',()=>{for(const v of [null,{}, {entries:[]},{entries:[{sets:[{done:false},{done:1}]}]}])assert.equal(canFinishWorkout(v),false)})
test('permite registro confirmado',()=>assert.equal(canFinishWorkout({entries:[{sets:[{done:true}]}]}),true))
test('não consulta SW offline',async()=>assert.equal(await checkPersonalUpdate({getRegistration(){throw Error()}},false),'offline'))
test('sem registro',async()=>assert.equal(await checkPersonalUpdate({getRegistration:async()=>null},true),'unsupported'))
test('consulta atualização sem recarregar',async()=>{let updates=0;const worker={getRegistration:async()=>({update:async()=>{updates++},installing:{}})};assert.equal(await checkPersonalUpdate(worker,true),'pending');assert.equal(updates,1)})
test('sem atualização pendente',async()=>assert.equal(await checkPersonalUpdate({getRegistration:async()=>({update:async()=>{}})},true),'checked'))

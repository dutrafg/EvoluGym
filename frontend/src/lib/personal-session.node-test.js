import { test } from 'node:test'
import assert from 'node:assert/strict'
import {emptyPersonalState,personalState,numberField,planFields,recordedRow,recordPersonalSet,endPersonalRest,restRemaining,validReportPeriod} from './personal-session.js'
const base={method:'straight',sets:'3',reps:'10',weight:'50',rest:'90',warmupSets:'1'}
test('estado vazio do aluno',()=>assert.equal(personalState('A',null).studentId,'A'))
test('isola estados',()=>assert.throws(()=>personalState('B',emptyPersonalState('A'))))
test('rejeita schema inválido',()=>assert.throws(()=>personalState('A',{...emptyPersonalState('A'),schema:2})))
test('número vazio',()=>assert.throws(()=>numberField('',0,10)))
test('número fracionário inteiro',()=>assert.throws(()=>numberField(1.5,0,10,true)))
test('número negativo',()=>assert.throws(()=>numberField(-1,0,10)))
test('série normal',()=>assert.equal(planFields(base).weight,50))
test('drop-set',()=>assert.deepEqual(planFields({...base,method:'drop',pct:20,count:2}).intensifier,{type:'dropset',count:2,pct:20,on:'last'}))
test('back-off',()=>assert.equal(planFields({...base,method:'backoff',pct:20,backReps:12}).backoffPct,80))
test('back-off sem carga',()=>assert.throws(()=>planFields({...base,method:'backoff',pct:20,backReps:12,weight:0})))
test('back-off sem séries',()=>assert.throws(()=>planFields({...base,method:'backoff',pct:20,backReps:12,sets:1})))
test('registro drop',()=>assert.deepEqual(recordedRow({drops:[{}]},{w:50,r:10,drops:[{w:40,r:8}]},100).drops,[{w:40,r:8}]))
test('drop incompleto',()=>assert.throws(()=>recordedRow({drops:[{}]},{w:50,r:10})))
const active={entries:[{target:{restSec:90},sets:[{w:50,r:10,done:false},{w:50,r:10,done:false}]}],personalRest:null}
test('descanso persistente',()=>{const s=recordPersonalSet(active,0,0,{w:50,r:10},1000);assert.equal(restRemaining(s,31000),60);assert.equal(restRemaining(s,91000),0);assert.equal(endPersonalRest(s,31000).entries[0].sets[0].personalRestElapsedSec,30)})
test('bloqueia próxima série no descanso',()=>{const s=recordPersonalSet(active,0,0,{w:50,r:10},1000);assert.throws(()=>recordPersonalSet(s,0,1,{w:50,r:10},2000))})
test('corrige sem reiniciar descanso',()=>{const s=recordPersonalSet(active,0,0,{w:50,r:10},1000);const result=recordPersonalSet(s,0,0,{w:45,r:10},2000);assert.equal(result.personalRest.until,s.personalRest.until);assert.equal(result.entries[0].sets[0].at,1000)})
test('data inválida',()=>assert.throws(()=>validReportPeriod('2026-02-30','2026-03-01','2026-12-23')))
test('período válido',()=>assert.deepEqual(validReportPeriod('2026-12-01','2026-12-23','2026-12-23'),{from:'2026-12-01',to:'2026-12-23'}))
test('período futuro e longo',()=>{assert.throws(()=>validReportPeriod('2026-12-01','2027-01-01','2026-12-23'));assert.throws(()=>validReportPeriod('2024-01-01','2026-12-23','2026-12-23'))})

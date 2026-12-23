import test from 'node:test'
import assert from 'node:assert/strict'
import { periodStart,studentOverview,copyRoutine,workoutSummary,exerciseLoads } from './personal-overview.js'
const student={id:'a',name:'Aluno'}
const routine={id:'r',name:'A',studentId:'other',history:[1],ex:[{id:'supino',sets:3,reps:10,weight:50,restSec:90,intensifier:{type:'dropset',count:2}}]}
const w=(d,kg)=>({d,start:1000,end:61000,name:'A',vol:kg*10,prs:['supino'],entries:[{id:'supino',sets:[{done:true,w:kg,r:10,drops:[{w:200}]},{done:true,w:999,phase:'warmup'},{done:false,w:999}]}]})
test('janela inclusiva de 30 dias',()=>assert.equal(periodStart('2026-01-15'),'2025-12-17'))
test('isolamento de identidade',()=>assert.throws(()=>studentOverview(student,{id:'b'},'2026-01-15')))
test('contagens e último treino',()=>{const x=studentOverview(student,{id:'a',state:{studentId:'a',routines:[routine],workouts:[w('2025-12-16',2),w('2026-01-15',50),w('2026-01-15',60),w('2026-01-16',80)]}},'2026-01-15');assert.deepEqual([x.sessions,x.days,x.last,x.volume],[2,1,'2026-01-15',1100])})
test('snapshot vazio',()=>assert.equal(studentOverview(student,{id:'a',state:null},'2026-01-15').sessions,0))
test('modelo sem histórico e com cópia profunda',()=>{const c=copyRoutine(routine,'nova');assert.equal(c.id,'nova');assert.equal(c.studentId,undefined);assert.equal(c.history,undefined);c.ex[0].intensifier.count=4;assert.equal(routine.ex[0].intensifier.count,2)})
test('modelo inválido',()=>assert.throws(()=>copyRoutine({ex:[]},'x')))
test('gráfico cronológico, sem aquecimento, drops ou séries pendentes',()=>assert.deepEqual(exerciseLoads([w('2026-01-15',50),w('2026-01-14',0)])[0].points.map(x=>x.kg),[0,50]))
test('resumo de treino',()=>assert.deepEqual(workoutSummary(w('2026-01-15',50)),{name:'A',sets:1,volume:500,prs:['supino'],minutes:1}))

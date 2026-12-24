const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = fs.readFileSync(path.join(__dirname,'../source/r180_modules/02_pro_store_r112_r138.js'),'utf8');
// Testar as funções reais da fonte, sem depender do DOM.
const start = file.indexOf('function egProNormalizeTrainingRecord(');
const stop = file.indexOf('async function egProGetAll(',start);
const normalize = new Function(file.slice(start,stop)+';return egProNormalizeTrainingRecord;')();
const make = ex => ({id:'p1',studentId:'s1',days:[{id:'d1',name:'A',exercises:[{name:'Supino',...ex}]}]});
const get = x => x.days[0].exercises[0];
test('regressão R190: número 3 e repetições 12/10/8 tornam-se séries distintas',()=>{
 const raw=make({sets:3,reps:'12/10/8',rest:90,weightKg:30,catalogId:'id-ex'});
 const saved=JSON.stringify(raw); const actual=normalize(raw,true);
 assert.deepEqual(get(actual).sets.map(s=>s.reps),['12','10','8']);
 assert.deepEqual(get(actual).sets.map(s=>s.weightKg),[30,30,30]);
 assert.equal(get(actual).sets[2].rest,90); assert.equal(get(actual).catalogId,'id-ex');
 assert.equal(JSON.stringify(raw),saved);
});
test('identidade de aluno, ficha e exercício permanece estável',()=>{
 const raw=make({sets:2,reps:'8',id:'ex-1'});
 const result=normalize(raw,true);
 assert.equal(result.studentId,'s1'); assert.equal(result.id,'p1'); assert.equal(get(result).id,'ex-1');
 assert.deepEqual(normalize(result,true),result);
});
test('exercício legado sem ID recebe identificador determinístico',()=>{
 const raw=make({sets:1,reps:10});
 assert.equal(get(normalize(raw,true)).id,get(normalize(raw,true)).id);
 assert.equal(get(normalize(raw,true)).sets[0].weightKg,null);
});
test('array canônico preserva métodos, unilateralidade e metadados',()=>{
 const raw=make({id:'e',method:'back-off',unilateral:true,sets:[{type:'trabalho',reps:'8',weightLeftKg:22,weightRightKg:18,notes:'test',rir:2,cadence:'3-1-1-0'}]});
 assert.deepEqual(normalize(raw,true),raw);
});
test('contagem antiga setsCount e faixa de reps',()=>{
 assert.deepEqual(get(normalize(make({setsCount:2,reps:'8-12'}),true)).sets.map(x=>x.reps),['8-12','8-12']);
});
for(const sets of [{x:2},-1,101,1.5,'xyz',[null],null])test('rejeita série malformada '+JSON.stringify(sets),()=>{
 const raw=make({sets,reps:'10'});
 assert.throws(()=>normalize(raw,true),/incompatível/);
 const view=normalize(raw);
 assert.ok(view.egSchemaIssues.length);
 assert.deepEqual(get(view).sets,[]);
 assert.throws(()=>normalize(view,true),/incompatível/);
 assert.ok(normalize(view).egSchemaIssues.length);
});
test('rejeita sequência de repetições incompatível',()=>assert.throws(()=>normalize(make({sets:3,reps:'12/10'}),true)));
test('PWA usa chave de sessão efetiva e guarda por falha de storage',async()=>{
 const vm=require('node:vm');
 const py=fs.readFileSync(path.join(__dirname,'../source/build_r215.py'),'utf8');
 const mod=fs.readFileSync(path.join(__dirname,'../source/r180_modules/05_modules_treino_agenda_r128_r134.js'),'utf8');
 const key=mod.match(/EG_PRO_ACTIVE_SESSION_KEY = "([^"]+)"/)[1];
 const first=mod.indexOf('const EG_PRO_ACTIVE_SESSION_KEY =');
 const last=mod.indexOf('if (typeof window !==',first);
 assert.ok(first>=0&&last>first);
 const guard=(localStorage,a5)=>vm.runInNewContext(mod.slice(first,last)+';egProUpdateBlocked()', {localStorage,a5});
 const empty={getItem:()=>null}, nativeEmpty=async()=>({rows:[]});
 for(const k of [key,'eg_active_session_v1','eg_pro_active_session'])assert.equal(await guard({getItem:x=>x===k?'draft':null},nativeEmpty),true,k);
 assert.equal(await guard({getItem:()=>{throw Error('storage');}},nativeEmpty),true);
 assert.equal(await guard(empty,undefined),true);
 assert.equal(await guard(empty,async()=>({rows:[{training:{state:{active:true}}}]})),true);
 assert.equal(await guard(empty,async()=>({rows:null})),true);
 assert.equal(await guard(empty,nativeEmpty),false);
 assert.ok(py.includes('await window.egProUpdateBlocked()'));
 assert.ok(py.includes('Conclua ou cancele o atendimento ativo antes de atualizar.'));
});
test('histórico do modo aluno aplica isolamento de ID',()=>{
 const mod=fs.readFileSync(path.join(__dirname,'../source/r180_modules/05_modules_treino_agenda_r128_r134.js'),'utf8');
 const match=mod.match(/\.filter\((s => String\(s\.studentId\) === String\(lockedStudentId \|\| activePresc\?\.studentId \|\| "local"\))\)/);
 assert.ok(match,'predicado de escopo de histórico não encontrado');
 const filter=new Function('lockedStudentId','activePresc','return '+match[1]);
 const data=[{studentId:'a',name:'Homônimo'},{studentId:'b',name:'Homônimo'},{studentId:'local'}];
 assert.deepEqual(data.filter(filter('a',{studentId:'b'})),[data[0]]);
 assert.deepEqual(data.filter(filter(null,{studentId:'b'})),[data[1]]);
 assert.deepEqual(data.filter(filter(null,null)),[data[2]]);
});
test('diagnóstico não converte PASS sem observação em aprovação',()=>{
 const mod=fs.readFileSync(path.join(__dirname,'../source/r180_modules/09_modo_aluno_diag_r183_r184.js'),'utf8');
 const a=mod.indexOf('function egDiagEvidenceStatus('), b=mod.indexOf('function egDiagFormatObserved(',a);
 const status=new Function(mod.slice(a,b)+';return egDiagEvidenceStatus;')();
 assert.equal(status({status:'PASS',observed:'PASS'}),'WARN');
 assert.equal(status({status:'PASS'}),'WARN');
 assert.equal(status({status:'PASS',observed:'3/3 IDs únicos'}),'PASS');
 assert.equal(status({status:'FAIL'}),'FAIL');
 assert.equal(status({status:'MANUAL'}),'MANUAL');
});

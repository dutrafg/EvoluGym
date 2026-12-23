import { copyRoutine, exerciseLoads, studentOverview, workoutSummary } from './personal-overview.js'
import { withDiagnosticRepository } from './personal-local.js'
import { runProbe, storageProbe, restProbe } from './diagnostic-probes.js'
import { REVISION, readEvents, logEvent, logPersistent, eventSummary, classifyBrowserError, cleanEvent } from './evolugym-log.js'
import { emptyPersonalState, recordPersonalSet, canFinishWorkout } from './personal-session.js'
import { personalExerciseAllowed, personalSlot, startPersonalWorkout, finishPersonalWorkout, personalReport, personalReportHTML } from './personal-engine.js'
import { PERSONAL_CATALOGUE, normalizeExercise } from './evolugym-catalogue.js'
import { builtinById, isBodyweightEq } from './exercises.ts'
import { todayISO } from './format.ts'
import { DEFAULTS, validateSettings } from './personal-settings.js'
import { validatePersonalBackup } from './personal-backup.js'

export const CHECKS = [
  ['settings','Preferências e limites'], ['quarantine','Isolamento de histórico inconsistente'], ['logging','Classificação de erros e revisões'], ['completion','Proteção ao concluir treino'], ['catalogue','Catálogo de 500 exercícios'], ['storage','Banco de dados e isolamento'], ['rest','Cronômetro e registro'],
  ['overview','Painéis, modelos e cargas'], ['methods','Drop-set e Back-off'], ['report','Treino e cálculos de evolução'],
  ['pdf','Conteúdo do relatório PDF'], ['backup','Validação de backup'],
  ['offline','Service Worker ativo (não prova offline)'], ['device','Instalação e impressão no aparelho']
]
const ensure = condition => { if (!condition) throw new Error('ASSERTION') }

/** Fixture construindo as séries pelo mesmo motor da tela Personal. */
function fixture(method='straight',warmupSets=0) {
  const id=PERSONAL_CATALOGUE.find(e=>personalExerciseAllowed(e.id)&&!isBodyweightEq(e.id)&&builtinById(e.id)?.eq==='barbell')?.id
  const state=emptyPersonalState(crypto.randomUUID())
  const cfg=personalSlot({id,method,sets:3,reps:10,weight:50,rest:0,warmupSets,pct:20,count:2,backReps:12})
  const routine={id:crypto.randomUUID(),name:'Teste',ex:[cfg],prog:'off'}
  state.routines.push(routine)
  return startPersonalWorkout(state,routine)
}
function completed() {
  const state=fixture()
  state.active=recordPersonalSet(state.active,0,0,{w:50,r:10})
  return finishPersonalWorkout(state)
}
/** Resultados são explícitos: PASS não é atribuído a impressão ou instalação manual. */
export async function runDiagnostics() {
  const out=[]
  out.push(await runProbe('settings',()=>{ensure(validateSettings({...DEFAULTS,rest:120}).rest===120);let rejected=false;try{validateSettings({...DEFAULTS,rest:901})}catch{rejected=true}ensure(rejected)}))
  out.push(await runProbe('quarantine',()=>withDiagnosticRepository(async db=>{
    const a=await db.createStudent({name:'A'}),b=await db.createStudent({name:'B'})
    await db.corruptForProbe(a.id,emptyPersonalState(b.id))
    const rows=await db.listOverview(todayISO())
    ensure(rows.find(r=>r.id===a.id).blocked&&rows.find(r=>r.id===b.id).sessions===0)
    let rejected=false;try{await db.readStudentTraining(a.id)}catch{rejected=true}ensure(rejected)
  })))
  out.push(await runProbe('logging',()=>{
    const legacy=cleanEvent({event:'js-error',status:'ERROR',at:1,ms:0,private:'secret'})
    ensure(legacy.revision==='legacy'&&!('private' in legacy))
    ensure(classifyBrowserError({target:{tagName:'IMG'}}).event==='resource-error')
    ensure(classifyBrowserError({error:new TypeError('private')}).type==='TypeError')
  }))
  out.push(await runProbe('completion',()=>{
    const state=fixture('straight',1)
    ensure(!canFinishWorkout(state.active))
    let rejected=false;try{finishPersonalWorkout(state)}catch{rejected=true}ensure(rejected)
    state.active=recordPersonalSet(state.active,0,0,{w:25,r:10})
    ensure(!canFinishWorkout(state.active))
    rejected=false;try{finishPersonalWorkout(state)}catch{rejected=true}ensure(rejected)
    state.active=recordPersonalSet(state.active,0,1,{w:50,r:10})
    ensure(canFinishWorkout(state.active)&&finishPersonalWorkout(state).workouts.length===1)
  }))
  out.push(await runProbe('catalogue',()=>{ensure(PERSONAL_CATALOGUE.length===500 && new Set(PERSONAL_CATALOGUE.map(x=>x.id)).size===500 && new Set(PERSONAL_CATALOGUE.map(x=>normalizeExercise(x.name))).size===500 && PERSONAL_CATALOGUE.every(x=>personalExerciseAllowed(x.id))) }))
  out.push(await runProbe('storage',storageProbe))
  out.push(await runProbe('rest',restProbe))
  out.push(await runProbe('methods',()=>{
    const drop=fixture('drop').active.entries[0].sets
    ensure(drop.length===3 && drop.at(-1).drops?.length===2 && drop.at(-1).drops[0].w<drop.at(-1).w)
    const back=fixture('backoff').active.entries[0].sets
    ensure(back.length===3 && back[1].w<back[0].w && back[1].r===12)
  }))
  out.push(await runProbe('overview',()=>withDiagnosticRepository(async db=>{
    const a=await db.createStudent({name:'A'}), b=await db.createStudent({name:'B'})
    const state={...completed(),studentId:a.id}
    await db.saveStudentTraining(a.id,0,state)
    const rows=await db.listOverview(todayISO()), models=await db.listRoutineModels()
    ensure(rows.find(r=>r.id===a.id).sessions===1 && rows.find(r=>r.id===b.id).sessions===0 && models.length===1)
    const copy=copyRoutine(models[0].routine)
    ensure(copy.id!==state.routines[0].id && exerciseLoads(state.workouts)[0].points[0].kg===50 && workoutSummary(state.workouts[0]).sets===1)
  })))
  out.push(await runProbe('report',()=>{
    const state=completed(), r=personalReport(state,todayISO(),todayISO())
    ensure(state.workouts.length===1 && state.active===null && r.totals.workouts===1 && r.totals.sets===1 && r.totals.volume>0)
  }))
  out.push(await runProbe('pdf',()=>{
    const state=completed()
    const html=personalReportHTML(state,{id:state.studentId,name:'Teste'}, {from:todayISO(),to:todayISO(),trainer:'Teste profissional',cref:'CREF teste',note:'<teste> $$ 100 $` fim'})
    ensure(html.includes('Teste profissional') && html.includes('CREF teste') && html.includes('&lt;teste&gt;') && !html.includes('<teste>') && html.includes('$$ 100 $` fim') && html.includes('EvoluGym') && !html.includes('opengym.ch'))
  }))
  out.push(await runProbe('backup',()=>withDiagnosticRepository(async db=>{
    const state=completed()
    const fixture={format:'evolugym-personal-backup',version:1,student:{id:state.studentId,name:'Teste'},training:state}
    const result=validatePersonalBackup(JSON.parse(JSON.stringify(fixture)))
    ensure(result.state.workouts.length===1 && result.state.studentId===state.studentId)
    const altered=structuredClone(fixture);altered.training.workouts[0].vol=9999;ensure(validatePersonalBackup(altered).state.workouts[0].vol===state.workouts[0].vol)
    const copy=await db.restoreStudentCopy(result.student,result.state);ensure(copy.id!==state.studentId&&(await db.readStudentTraining(copy.id)).state.studentId===copy.id)
    const bad=structuredClone(fixture);bad.training.workouts[0].entries=[];let invalid=false;try{validatePersonalBackup(bad)}catch{invalid=true}ensure(invalid)
    let rejected=false
    try { validatePersonalBackup({...fixture,version:99}) } catch { rejected=true }
    ensure(rejected)
  })))
  out.push({id:'offline',status:navigator.serviceWorker?.controller?'PASS':'MANUAL',ms:0})
  out.push({id:'device',status:'MANUAL',ms:0})
  logEvent('diagnostic-run',out.some(x=>x.status==='FAIL')?'ERROR':'OK')
  return out
}
/** Exporta somente campos fixos, sem user agent completo, URL atual ou estado de treino. */
export function diagnosticReport(results) {
  const ua=navigator.userAgent
  const platform=/Android/i.test(ua)?'Android':/iPhone|iPad/i.test(ua)?'iOS':/Windows/i.test(ua)?'Windows':/Mac/i.test(ua)?'macOS':'Outro'
  const browser=/Edg/i.test(ua)?'Edge':/Chrome|CriOS/i.test(ua)?'Chrome':/Firefox|FxiOS/i.test(ua)?'Firefox':/Safari/i.test(ua)?'Safari':'Outro'
  return {format:'evolugym-diagnostic',version:2,revision:REVISION,exportedAt:new Date().toISOString(),
    environment:{platform,browser,online:navigator.onLine,secure:globalThis.isSecureContext===true,standalone:globalThis.matchMedia?.('(display-mode: standalone)')?.matches===true,logPersistent:logPersistent()},
    checks:results.filter(x=>CHECKS.some(([id])=>id===x.id)&&['PASS','FAIL','MANUAL'].includes(x.status)).map(({id,status,ms})=>({id,status,ms})),
    eventSummary:eventSummary(),events:readEvents()}
}

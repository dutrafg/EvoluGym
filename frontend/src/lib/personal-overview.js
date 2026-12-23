// Projeções leves do histórico: nunca alteram o snapshot nem misturam alunos.
const dateKey = v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)
import { isWorkSet as workRow, canFinishWorkout } from './personal-session.js'

/** 30 dias incluindo hoje, em dias de calendário, não uma janela de horas. */
export function periodStart(today,days=30){
  const day=new Date(today+'T12:00:00Z');day.setUTCDate(day.getUTCDate()-days+1);return day.toISOString().slice(0,10)
}
/** Cada linha pertence a um único aluno. Não inclui observações nem registros individuais. */
export function studentOverview(student,snapshot,today){
  if(!snapshot||snapshot.id!==student.id||(snapshot.state&&snapshot.state.studentId!==student.id)) throw new Error('Histórico divergente.')
  const s=snapshot.state, from=periodStart(today)
  const workouts=(s?.workouts||[]).filter(w=>dateKey(w.d)&&w.d<=today&&canFinishWorkout(w))
  const recent=workouts.filter(w=>w.d>=from)
  return {id:student.id,name:student.name,routines:(s?.routines||[]).map(r=>({id:r.id,name:r.name,exercises:r.ex.length})),active:!!s?.active,
    activeName:s?.active?.name||'',last:workouts.reduce((last,w)=>w.d>last?w.d:last,''),sessions:recent.length,days:new Set(recent.map(w=>w.d)).size,
    volume:recent.reduce((v,w)=>v+(Number.isFinite(w.vol)?w.vol:0),0)}
}
/** Reutiliza só a prescrição, com identidade nova e sem histórico, proprietário ou sessão ativa. */
export function copyRoutine(routine,newId=globalThis.crypto.randomUUID()){
  if(!Array.isArray(routine?.ex)||!routine.ex.length||routine.ex.length>40||typeof routine.name!=='string'||!routine.name.trim())throw new Error('Modelo inválido.')
  const keys=['id','sets','reps','weight','restSec','warmupSets','mode','prog','bodyweight','backoff','backoffPct','backoffReps','intensifier']
  const ex=routine.ex.map(row=>{
    if(typeof row?.id!=='string')throw new Error('Exercício inválido.')
    return structuredClone(Object.fromEntries(keys.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])))
  })
  return {id:newId,name:routine.name.slice(0,100),ex,prog:'off'}
}
/** Indicadores da sessão finalizada, baseados exclusivamente nas séries efetivamente registradas. */
export function workoutSummary(w){
  const rows=(w?.entries||[]).flatMap(e=>e.sets||[])
  return {name:w?.name||'',sets:rows.filter(workRow).length,volume:Math.max(0,Number(w?.vol)||0),prs:[...new Set(w?.prs||[])],
    minutes:Number.isFinite(w?.start)&&Number.isFinite(w?.end)?Math.max(0,Math.round((w.end-w.start)/60000)):0}
}
/** Carga principal máxima efetiva de cada exercício por sessão; zero é válido. */
export function exerciseLoads(workouts){
  const byId=new Map()
  for(const w of workouts||[]){
    if(!dateKey(w.d))continue
    const best=new Map()
    for(const e of w.entries||[]){
      for(const r of e.sets||[]){
        if(!workRow(r)||!Number.isFinite(r.w)||r.w<0)continue
        best.set(e.id,Math.max(best.get(e.id)??0,r.w))
      }
    }
    for(const [id,kg] of best){
      if(!byId.has(id))byId.set(id,[])
      byId.get(id).push({d:w.d,t:Number(w.start)||0,kg})
    }
  }
  return [...byId].map(([id,points])=>({id,points:points.sort((a,b)=>a.d.localeCompare(b.d)||a.t-b.t)}))
}

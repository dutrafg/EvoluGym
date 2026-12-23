import { personalState, numberField, validReportPeriod, isWorkSet, canFinishWorkout } from './personal-session.js'
import { personalSlot, personalExerciseAllowed, recomputePersonalVolumes } from './personal-engine.js'
// Tolera diferença de fuso/relógio de até 24 h, sem aceitar datas arbitrariamente futuras.
const CLOCK_TOLERANCE = 86400000

// Importação restrita ao formato do MVP, sem dados de outros aplicativos.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const id = v => { if (typeof v !== 'string' || !UUID.test(v)) throw new Error('Identificador de backup inválido.'); return v }
const name = v => { if (typeof v !== 'string' || !v.trim() || v.length>100) throw new Error('Nome inválido no backup.'); return v.trim() }
function list(value,max) { if (!Array.isArray(value)||value.length>max) throw new Error('Lista inválida no backup.'); return value }

/** Revalida a ficha pela mesma função utilizada na prescrição. */
function slot(cfg) {
  return personalSlot({ id:cfg.id, sets:cfg.sets, reps:cfg.reps, weight:cfg.weight,
    rest:cfg.restSec ?? 90, warmupSets:cfg.warmupSets ?? 0,
    method:cfg.backoff ? 'backoff' : cfg.intensifier?.type==='dropset' ? 'drop' : 'straight',
    pct:cfg.backoff ? 100-cfg.backoffPct : cfg.intensifier?.pct ?? 20,
    count:cfg.intensifier?.count ?? 2, backReps:cfg.backoffReps ?? 12 },{allowLegacyZeroDrop:true})
}

/** Reconstrói somente os campos de séries utilizados na versão presencial. */
function row(s) {
  if (typeof s?.done !== 'boolean') throw new Error('Série inválida no backup.')
  const r = { w:numberField(s.w,0,2000), r:numberField(s.r,0,100,true), done:s.done }
  if (r.done && !r.r) throw new Error('Série registrada sem repetições.')
  if (s.phase==='warmup'||s.warmup===true) r.phase='warmup'
  if (s.drops !== undefined) {
    r.type='dropset'; r.drops=list(s.drops,4).map(d=>({w:numberField(d.w,0,2000),r:numberField(d.r,s.done?1:0,100,true)}))
  }
  if (s.at != null) r.at=numberField(s.at,0,Date.now()+CLOCK_TOLERANCE)
  if (s.personalRestPlannedSec != null) r.personalRestPlannedSec=numberField(s.personalRestPlannedSec,0,900,true)
  if (s.personalRestElapsedSec != null) r.personalRestElapsedSec=numberField(s.personalRestElapsedSec,0,Number.MAX_SAFE_INTEGER,true)
  return r
}

/** Valida o arquivo e devolve uma cópia sanitizada; a restauração cria outro UUID. */
export function validatePersonalBackup(backup) {
  if (backup?.format!=='evolugym-personal-backup'||backup.version!==1) throw new Error('Formato de backup incompatível.')
  const student=backup.student
  const source=id(student?.id)
  if(student.notes!==undefined&&(typeof student.notes!=='string'||student.notes.length>1000))throw new Error('Observações inválidas no backup.')
  if (!backup.training) throw new Error('Histórico ausente no backup.')
  const S=personalState(source,backup.training)
  if (S.active) throw new Error('Conclua o treino antes de exportar um backup restaurável.')
  const routines=list(S.routines,1000).map(r=>({id:id(r.id),name:name(r.name),ex:list(r.ex,40).map(slot),prog:'off'}))
  const workouts=list(S.workouts,10000).map(w=>{
    const tomorrow=new Date(Date.now()+CLOCK_TOLERANCE);const maxDay=[tomorrow.getFullYear(),String(tomorrow.getMonth()+1).padStart(2,'0'),String(tomorrow.getDate()).padStart(2,'0')].join('-')
    validReportPeriod(w.d,w.d,maxDay)
    const start=numberField(w.start,0,Date.now()+CLOCK_TOLERANCE),end=numberField(w.end,start,Date.now()+CLOCK_TOLERANCE)
    const entries=list(w.entries,40).map(e=>{
      if (!personalExerciseAllowed(e.id)||e.target?.id!==e.id) throw new Error('Exercício inválido no backup.')
      const sets=list(e.sets,25).map(row)
      const effective=sets.filter(isWorkSet)
      const topW=effective.length?Math.max(...effective.map(s=>s.w)):null
      return {id:e.id,rid:id(e.rid),target:slot(e.target),sets,topW}
    })
    if(!canFinishWorkout({entries}))throw new Error('Treino sem série de trabalho no backup.')
    const routineIds=[...new Set(list(w.routineIds,40).map(id))]
    return {id:id(w.id),d:w.d,start,end,name:name(w.name),entries,
      routineIds,routineId:routineIds[0]??null, ...(typeof w.tz==='string'?{tz:w.tz}:{}),prs:[...new Set(list(w.prs||[],40).filter(x=>entries.some(e=>e.id===x&&e.sets.some(isWorkSet))))],
      vol:0}
  })
  const state={schema:1,studentId:source,unit:'kg',routines,workouts,active:null}
  recomputePersonalVolumes(state)
  for (const rows of [routines,workouts]) if (new Set(rows.map(x=>x.id)).size!==rows.length) throw new Error('Identificadores duplicados no backup.')
  return { student:{name:name(student.name),notes:typeof student.notes==='string'?student.notes:''}, state }
}

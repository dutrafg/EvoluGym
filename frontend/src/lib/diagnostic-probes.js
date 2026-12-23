// Provas reutilizáveis: nenhum nome, histórico ou identificador real é lido.
import { withDiagnosticRepository } from './personal-local.js'
import { emptyPersonalState, personalState, recordPersonalSet, endPersonalRest, restRemaining } from './personal-session.js'

const check = condition => { if (!condition) throw new Error('ASSERTION') }
async function rejects(action) { try { await action() } catch { return } throw new Error('EXPECTED_REJECTION') }

/** Testa transações reais, homônimos, concorrência, cópia e persistência por reabertura. */
export function storageProbe() {
  return withDiagnosticRepository(async db=>{
    const a=await db.createStudent({name:'Teste'}), b=await db.createStudent({name:'Teste'})
    check(a.id!==b.id)
    const first=emptyPersonalState(a.id)
    const r=await db.saveStudentTraining(a.id,0,first)
    check(r===1 && (await db.readStudentTraining(b.id)).state===null)
    await rejects(()=>db.saveStudentTraining(b.id,0,first))
    const races=await Promise.allSettled([db.saveStudentTraining(a.id,1,first),db.saveStudentTraining(a.id,1,first)])
    check(races.filter(x=>x.status==='fulfilled').length===1)
    const saved=await db.readStudentTraining(a.id)
    check(saved.revision===2 && saved.state.studentId===a.id)
    await db.editStudent(a.id,{name:'Teste editado'})
    check((await db.readStudentTraining(a.id)).state.studentId===a.id)
    const copy=await db.restoreStudentCopy({name:'Cópia'},saved.state)
    check(copy.id!==a.id && (await db.readStudentTraining(copy.id)).state.studentId===copy.id)
    await db.archiveStudent(b.id)
    await rejects(()=>db.readStudentTraining(b.id))
    check((await db.listStudents()).length===2)
    await rejects(()=>personalState(b.id,saved.state))
  })
}

/** Confere registro, correção e restauração do prazo após serialização. */
export function restProbe() {
  const live={entries:[{target:{restSec:90},sets:[{w:50,r:10,done:false}]}],personalRest:null}
  const next=recordPersonalSet(live,0,0,{w:50,r:10},1000)
  const restored=JSON.parse(JSON.stringify(next))
  check(restRemaining(restored,31000)===60)
  const fixed=recordPersonalSet(restored,0,0,{w:45,r:10},4000)
  check(fixed.personalRest.until===91000 && fixed.entries[0].sets[0].at===1000)
  check(endPersonalRest(fixed,31000).entries[0].sets[0].personalRestElapsedSec===30)
}
/** Executa um teste sem expor a exceção, que pode trazer dados privados. */
export async function runProbe(id, action) {
  const start=performance.now()
  try { await action(); return {id,status:'PASS',ms:Math.round(performance.now()-start)} }
  catch { return {id,status:'FAIL',ms:Math.round(performance.now()-start)} }
}

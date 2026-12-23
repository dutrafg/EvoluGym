import { studentOverview, copyRoutine } from './personal-overview.js'
import { personalState } from './personal-session.js'
import { observe } from './evolugym-log.js'
// Banco local do modo Personal. Nunca lê nem escreve o perfil individual do openGym.
const DB_NAME = 'evolugym-personal-v1'
const DB_VERSION = 1
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** Valida o cadastro e aceita somente os campos que o personal pode editar. */
export function studentFields(input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : ''
  const notes = typeof input?.notes === 'string' ? input.notes.trim() : ''
  if (!name || name.length > 100) throw new Error('Informe um nome de até 100 caracteres.')
  if (notes.length > 1000) throw new Error('Observações: máximo de 1000 caracteres.')
  return { name, notes }
}

/** Abre o IndexedDB e cria os registros separados de cadastro e treinamento. */
function openDB(name) {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('Armazenamento local indisponível.'))
    const req = indexedDB.open(name, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      db.createObjectStore('students', { keyPath: 'id' })
      db.createObjectStore('training', { keyPath: 'id' })
    }
    let blocked = false
    req.onsuccess = () => { req.result.onversionchange = () => req.result.close(); if (blocked) req.result.close(); else resolve(req.result) }
    req.onerror = () => reject(req.error)
    req.onblocked = () => { blocked = true; reject(new Error('Feche outras abas do EvoluGym e tente novamente.')) }
  })
}

/** Uma operação só termina após a transação confirmar a gravação; aborta em qualquer erro. */
async function transact(name, stores, mode, action) {
  const db = await openDB(name)
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode)
      let result, failure
      const done = value => { result = value }
      const fail = error => { failure = error; try { tx.abort() } catch { reject(error) } }
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(failure || tx.error || new Error('Operação cancelada.'))
      try { action(tx, done, fail) } catch (error) { fail(error) }
    })
  } finally { db.close() }
}

/** Verifica se a identidade existe e continua ativa antes de editar seus dados. */
function withActive(tx, id, fail, next) {
  if (!UUID.test(id)) return fail(new Error('Identificador inválido.'))
  const req = tx.objectStore('students').get(id)
  req.onsuccess = () => {
    if (!req.result || req.result.archivedAt) return fail(new Error('Aluno não encontrado ou arquivado.'))
    try { next(req.result) } catch (error) { fail(error) }
  }
}

/** A mesma implementação serve ao banco real e ao banco descartável dos testes. */
function repository(name) {
  const transaction = (stores, mode, action) => transact(name, stores, mode, action)
  /** Cria um UUID imutável e uma área de treinamento vazia na mesma transação. */
  function createStudent(input) {
    const fields = studentFields(input)
    const id = globalThis.crypto.randomUUID()
    const student = { ...fields, id, createdAt: new Date().toISOString(), archivedAt: null }
    return transaction(['students', 'training'], 'readwrite', (tx, done) => {
      tx.objectStore('students').add(student)
      tx.objectStore('training').add({ id, revision: 0, state: null })
      done(student)
    })
  }

  /** Lista apenas cadastros ativos; nomes iguais são permitidos. */
  function listStudents() {
    return transaction(['students'], 'readonly', (tx, done) => {
      const req = tx.objectStore('students').getAll()
      req.onsuccess = () => done(req.result.filter(row => !row.archivedAt).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id)))
    })
  }

  /** Lê cadastros e snapshots na mesma transação; as telas recebem somente projeções. */
  function readActivePairs(project, unavailable) {
    return transaction(['students','training'],'readonly',(tx,done,fail)=>{
      const students=tx.objectStore('students').getAll(), training=tx.objectStore('training')
      students.onsuccess=()=>{
        const rows=students.result.filter(r=>!r.archivedAt).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.id.localeCompare(b.id))
        const items=[];let blocked=0,index=0
        // Cada snapshot é projetado e descartado antes de ler o próximo.
        function next(){
          if(index===rows.length){items.blockedCount=blocked;done(items);return}
          const student=rows[index++], req=training.get(student.id)
          req.onsuccess=()=>{
            try {
              const snapshot=req.result
              if(!snapshot||snapshot.id!==student.id||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0)throw new Error('Histórico divergente.')
              personalState(student.id,snapshot.state)
              items.push(...project(student,snapshot))
            }catch{blocked++;if(unavailable)items.push(unavailable(student))}
            next()
          }
          req.onerror=()=>fail(req.error)
        }
        next()
      }
    })
  }
  function listOverview(today){return readActivePairs((s,t)=>[studentOverview(s,t,today)],s=>({id:s.id,name:s.name,blocked:true,routines:[],active:false,sessions:0,days:0,volume:0,last:''}))}
  /** Retorna apenas modelos de históricos saudáveis, com aviso de registros indisponíveis. */
  function listRoutineModels(){return readActivePairs((s,t)=>(t.state?.routines||[]).map(r=>({owner:s.name,ownerId:s.id,key:s.id+':'+r.id,routine:copyRoutine(r,r.id)})))}

  /** Edita somente o cadastro, preservando identidade e histórico. */
  function editStudent(id, input) {
    const fields = studentFields(input)
    return transaction(['students'], 'readwrite', (tx, done, fail) =>
      withActive(tx, id, fail, row => {
        const updated = { ...row, ...fields }
        tx.objectStore('students').put(updated)
        done(updated)
      }))
  }

  /** Arquiva sem apagar registros nem liberar o identificador para reutilização. */
  function archiveStudent(id) {
    return transaction(['students', 'training'], 'readwrite', (tx, done, fail) =>
      withActive(tx, id, fail, row => {
        const req = tx.objectStore('training').get(id)
        req.onsuccess = () => {
          if (!req.result || req.result.state?.active) return fail(new Error('Finalize ou descarte o treino antes de arquivar.'))
          tx.objectStore('students').put({ ...row, archivedAt: new Date().toISOString() })
          done(true)
        }
      }))
  }

  /** Obtém somente o snapshot associado ao UUID selecionado. */
  function readStudentTraining(id) {
    return transaction(['students', 'training'], 'readonly', (tx, done, fail) =>
      withActive(tx, id, fail, () => {
        const req = tx.objectStore('training').get(id)
        req.onsuccess = () => {try{if(!req.result||req.result.id!==id)throw new Error('Histórico ausente ou divergente.');personalState(id,req.result.state);done(req.result)}catch(error){fail(error)}}
      }))
  }

  /** Salva um estado individual com controle de versão, rejeitando abas desatualizadas. */
  function saveStudentTraining(id, revision, state) {
    if (!Number.isSafeInteger(revision) || revision < 0 || !state || typeof state !== 'object' || Array.isArray(state))
      throw new Error('Snapshot inválido.')
    if (state.studentId !== id) throw new Error('Snapshot de outro aluno.')
    personalState(id,state)
    return transaction(['students', 'training'], 'readwrite', (tx, done, fail) =>
      withActive(tx, id, fail, () => {
        const store = tx.objectStore('training')
        const req = store.get(id)
        req.onsuccess = () => {
          if (!req.result || req.result.revision !== revision) return fail(new Error('Histórico alterado em outra aba. Reabra o aluno.'))
          try {
            personalState(id,req.result.state)
            const next = { id, revision: revision + 1, state: structuredClone(state) }
            store.put(next)
            done(next.revision)
          } catch (error) { fail(error) }
        }
      }))
  }

  /** Restaura uma cópia validada em novo UUID, sem sobrescrever um cadastro ou histórico. */
  function restoreStudentCopy(input, state) {
    const fields = studentFields(input)
    if (state?.schema !== 1 || state.active !== null || !Array.isArray(state.routines) || !Array.isArray(state.workouts)) throw new Error('Backup inválido.')
    const id = globalThis.crypto.randomUUID()
    const student = { ...fields, id, createdAt: new Date().toISOString(), archivedAt: null }
    return transaction(['students', 'training'], 'readwrite', (tx, done) => {
      tx.objectStore('students').add(student)
      tx.objectStore('training').add({id, revision: 0, state: {...structuredClone(state), studentId:id}})
      done(student)
    })
  }
  const api={createStudent, listStudents, editStudent, archiveStudent, readStudentTraining, saveStudentTraining, restoreStudentCopy, listOverview, listRoutineModels}
  // Só existe nos bancos descartáveis de diagnóstico; impossível acessar pelo banco real.
  if(name.startsWith(DB_NAME+'-probe-'))api.corruptForProbe=(id,state)=>transaction(['training'],'readwrite',(tx,done)=>{tx.objectStore('training').put({id,revision:0,state});done(true)})
  return api
}

const live = repository(DB_NAME)
export const listOverview = today=>observe('training-read',()=>live.listOverview(today))
export const listRoutineModels = ()=>observe('training-read',()=>live.listRoutineModels())
export const createStudent = (...args) => observe('student-create', () => live.createStudent(...args))
export const listStudents = (...args) => observe('student-list', () => live.listStudents(...args))
export const editStudent = (...args) => observe('student-edit', () => live.editStudent(...args))
export const archiveStudent = (...args) => observe('student-archive', () => live.archiveStudent(...args))
export const readStudentTraining = (...args) => observe('training-read', () => live.readStudentTraining(...args))
export const saveStudentTraining = (...args) => observe('training-save', () => live.saveStudentTraining(...args))
export const restoreStudentCopy = (...args) => observe('backup-restore', () => live.restoreStudentCopy(...args))

/** Executa uma prova no banco REAL do navegador, mas com nome exclusivo e dados sintéticos. */
export async function withDiagnosticRepository(action) {
  const name = DB_NAME + '-probe-' + crypto.randomUUID()
  try { return await action(repository(name)) }
  finally {
    await new Promise((resolve,reject)=>{
      const request=indexedDB.deleteDatabase(name)
      request.onsuccess=()=>resolve()
      request.onerror=()=>reject(new Error('Falha ao limpar banco temporário.'))
      request.onblocked=()=>reject(new Error('Banco temporário bloqueado.'))
    })
  }
}

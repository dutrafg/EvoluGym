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
function openDB() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('Armazenamento local indisponível.'))
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      db.createObjectStore('students', { keyPath: 'id' })
      db.createObjectStore('training', { keyPath: 'id' })
    }
    req.onsuccess = () => { req.result.onversionchange = () => req.result.close(); resolve(req.result) }
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('Feche outras abas do EvoluGym e tente novamente.'))
  })
}

/** Uma operação só termina após a transação confirmar a gravação; aborta em qualquer erro. */
async function transaction(stores, mode, action) {
  const db = await openDB()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode)
      let result, failure
      const done = value => { result = value }
      const fail = error => { failure = error; tx.abort() }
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

/** Cria um UUID imutável e uma área de treinamento vazia na mesma transação. */
export function createStudent(input) {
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
export function listStudents() {
  return transaction(['students'], 'readonly', (tx, done) => {
    const req = tx.objectStore('students').getAll()
    req.onsuccess = () => done(req.result.filter(row => !row.archivedAt).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id)))
  })
}

/** Edita somente o cadastro, preservando identidade e histórico. */
export function editStudent(id, input) {
  const fields = studentFields(input)
  return transaction(['students'], 'readwrite', (tx, done, fail) =>
    withActive(tx, id, fail, row => {
      const updated = { ...row, ...fields }
      tx.objectStore('students').put(updated)
      done(updated)
    }))
}

/** Arquiva sem apagar registros nem liberar o identificador para reutilização. */
export function archiveStudent(id) {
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
export function readStudentTraining(id) {
  return transaction(['students', 'training'], 'readonly', (tx, done, fail) =>
    withActive(tx, id, fail, () => {
      const req = tx.objectStore('training').get(id)
      req.onsuccess = () => req.result ? done(req.result) : fail(new Error('Histórico ausente.'))
    }))
}

/** Salva um estado individual com controle de versão, rejeitando abas desatualizadas. */
export function saveStudentTraining(id, revision, state) {
  if (!Number.isSafeInteger(revision) || revision < 0 || !state || typeof state !== 'object' || Array.isArray(state))
    throw new Error('Snapshot inválido.')
  if (state.studentId !== id) throw new Error('Snapshot de outro aluno.')
  return transaction(['students', 'training'], 'readwrite', (tx, done, fail) =>
    withActive(tx, id, fail, () => {
      const store = tx.objectStore('training')
      const req = store.get(id)
      req.onsuccess = () => {
        if (!req.result || req.result.revision !== revision) return fail(new Error('Histórico alterado em outra aba. Reabra o aluno.'))
        try {
          const next = { id, revision: revision + 1, state: structuredClone(state) }
          store.put(next)
          done(next.revision)
        } catch (error) { fail(error) }
      }
    }))
}

/** Restaura uma cópia validada em novo UUID, sem sobrescrever um cadastro ou histórico. */
export function restoreStudentCopy(input, state) {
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

// Registro local e limitado. Nunca recebe nem persiste mensagens, valores, IDs ou arquivos do aluno.
export const REVISION = '0.1-R13'
const KEY = 'evolugym-diagnostic-v1'
const LIMIT = 250
const EVENTS = new Set(['js-error','promise-error','render-error','student-create','student-list','student-edit','student-archive','training-read','training-save','backup-restore','backup-export','pdf-request','routine-save','workout-start','set-record','rest-end','workout-finish','workout-discard','diagnostic-run','sw-register'])
const STATUSES = new Set(['OK','ERROR','REQUESTED'])
let memory = []
let persistent = true

/** Revalida inclusive dados antigos: nenhuma propriedade livre segue para o relatório. */
export function cleanEvent(value) {
  if (!EVENTS.has(value?.event) || !STATUSES.has(value?.status) || !Number.isFinite(value?.at) || !Number.isFinite(value?.ms)) return null
  return { event:value.event, status:value.status, at:Math.max(0, Math.round(value.at)), ms:Math.max(0,Math.min(86400000,Math.round(value.ms))) }
}
function storageEvents() {
  try {
    const raw = JSON.parse(globalThis.localStorage.getItem(KEY) || '[]')
    return Array.isArray(raw) ? raw.slice(-LIMIT).map(cleanEvent).filter(Boolean) : []
  } catch { persistent = false; return [] }
}
/** Combina memória e armazenamento para não perder a sessão quando a quota bloqueia gravações. */
export function readEvents() {
  const merged = [...storageEvents(), ...memory]
  return [...new Map(merged.map(e=>[JSON.stringify(e),e])).values()].sort((a,b)=>a.at-b.at).slice(-LIMIT)
}
export function logEvent(event,status='OK',ms=0) {
  const entry=cleanEvent({event,status,ms,at:Date.now()})
  if (!entry) return
  memory=[...memory,entry].slice(-LIMIT)
  try { globalThis.localStorage.setItem(KEY, JSON.stringify(readEvents())); persistent=true } catch { persistent=false }
}
export function clearEvents() {
  memory=[]
  try { globalThis.localStorage.removeItem(KEY); persistent=true } catch { persistent=false }
}
export const logPersistent = () => persistent

/** Mede uma operação sem alterar seu retorno ou esconder sua exceção. */
export async function observe(event, action, success='OK') {
  const start=performance.now()
  try { const result=await action(); logEvent(event,success,performance.now()-start); return result }
  catch (error) { logEvent(event,'ERROR',performance.now()-start); throw error }
}
let installed=false
/** Captura apenas categorias fixas; stacks, URLs e mensagens podem conter dados privados. */
export function installDiagnosticLog(target=globalThis) {
  if (installed || typeof target.addEventListener!=='function') return
  installed=true
  target.addEventListener('error',()=>logEvent('js-error','ERROR'),true)
  target.addEventListener('unhandledrejection',()=>logEvent('promise-error','ERROR'))
}

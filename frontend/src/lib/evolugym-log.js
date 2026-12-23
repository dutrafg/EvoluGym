// Registro local e limitado. Nunca recebe nem persiste mensagens, valores, IDs ou arquivos do aluno.
export const REVISION = '0.1-R35'
const KEY = 'evolugym-diagnostic-v1'
const LIMIT = 250
const EVENTS = new Set(['js-error','resource-error','promise-error','render-error','student-create','student-list','student-edit','student-archive','training-read','training-save','backup-restore','backup-export','pdf-request','routine-save','workout-start','set-record','rest-end','workout-finish','workout-discard','diagnostic-run','sw-register','sw-update'])
const STATUSES = new Set(['OK','ERROR','REQUESTED'])
const ERROR_TYPES=new Set(['TypeError','ReferenceError','SyntaxError','RangeError','URIError','EvalError','AbortError','QuotaExceededError','SecurityError','NotAllowedError','NetworkError','Error','unknown','script','style','image','media','other'])
const ROUTES=new Set(['home','personal-local','alunos','treinos','evolucao','aluno','biblioteca','settings','diagnostic','other'])
const errorType=value=>ERROR_TYPES.has(value?.name)?value.name:'unknown'
/** Só retorna categorias fixas, sem UUID, texto da exceção, URL, stack ou nome de aluno. */
export function diagnosticRoute(hash=''){
  const route=typeof hash==='string'?hash.replace(/^#?\//,'').split('/')[0]:''
  return ROUTES.has(route)?route:'other'
}
/** Separa falha de download de recurso de uma exceção real do JavaScript. */
export function classifyBrowserError(event){
  const tag=event?.target?.tagName?.toLowerCase?.()
  if(tag)return {event:'resource-error',type:({script:'script',link:'style',img:'image',video:'media',audio:'media'})[tag]||'other'}
  return {event:'js-error',type:errorType(event?.error),line:event?.lineno,column:event?.colno}
}
let memory = []
let persistent = true

/** Revalida inclusive dados antigos: nenhuma propriedade livre segue para o relatório. */
export function cleanEvent(value) {
  if (!EVENTS.has(value?.event) || !STATUSES.has(value?.status) || !Number.isFinite(value?.at) || !Number.isFinite(value?.ms)) return null
  const revision=typeof value.revision==='string'&&/^0\.1-R\d{1,3}$/.test(value.revision)?value.revision:'legacy'
  const entry={event:value.event,status:value.status,at:Math.max(0,Math.round(value.at)),ms:Math.max(0,Math.min(86400000,Math.round(value.ms))),revision}
  if(typeof value.uid==='string'&&/^[0-9a-f-]{36}$/i.test(value.uid))entry.uid=value.uid
  if(ROUTES.has(value.route))entry.route=value.route
  if(ERROR_TYPES.has(value.type))entry.type=value.type
  for(const key of ['line','column'])if(Number.isInteger(value[key])&&value[key]>=0&&value[key]<=10000000)entry[key]=value[key]
  return entry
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
  return [...new Map(merged.map(e=>[e.uid||JSON.stringify(e),e])).values()].sort((a,b)=>a.at-b.at).slice(-LIMIT)
}
export function logEvent(event,status='OK',ms=0,detail={}) {
  const entry=cleanEvent({event,status,ms,at:Date.now(),uid:globalThis.crypto?.randomUUID?.(),revision:REVISION,route:diagnosticRoute(globalThis.location?.hash),type:detail.type,line:detail.line,column:detail.column})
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
  catch (error) { logEvent(event,'ERROR',performance.now()-start,{type:errorType(error)}); throw error }
}
let installed=false
/** Captura apenas categorias fixas; stacks, URLs e mensagens podem conter dados privados. */
export function installDiagnosticLog(target=globalThis) {
  if (installed || typeof target.addEventListener!=='function') return
  installed=true
  target.addEventListener('error',e=>{const {event,...detail}=classifyBrowserError(e);logEvent(event,'ERROR',0,detail)},true)
  target.addEventListener('unhandledrejection',e=>logEvent('promise-error','ERROR',0,{type:errorType(e.reason)}))
}

/** Resume separadamente a revisão ativa, revisões anteriores e registros sem versão. */
export function eventSummary(events=readEvents()){
  const result={current:0,currentErrors:0,older:0,olderErrors:0,legacy:0,legacyErrors:0}
  for(const e of events){const group=e.revision===REVISION?'current':e.revision==='legacy'?'legacy':'older';result[group]++;if(e.status==='ERROR')result[group+'Errors']++}
  return result
}

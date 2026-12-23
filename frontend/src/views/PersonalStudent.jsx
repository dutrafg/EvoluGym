import { observe, logEvent } from '../lib/evolugym-log.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { copyRoutine, exerciseLoads, workoutSummary, periodStart } from '../lib/personal-overview.js'
import { readStudentTraining, saveStudentTraining, listRoutineModels } from '../lib/personal-local.js'
import { personalState, recordPersonalSet, endPersonalRest, restRemaining, canFinishWorkout, isWorkRow, isWorkSet } from '../lib/personal-session.js'
import { personalSearch, personalExerciseName, personalSlot, startPersonalWorkout, finishPersonalWorkout, personalReport, printPersonalReport } from '../lib/personal-engine.js'
import { readSettings } from '../lib/personal-settings.js'
import { todayISO } from '../lib/format.ts'

const initialSlot = () => {const p=readSettings();return {id:'',sets:String(p.sets),reps:String(p.reps),weight:'0',rest:String(p.rest),warmupSets:String(p.warmupSets),method:'straight',count:'2',pct:'20',backReps:'12'}}
const methodLabel = cfg=>cfg.backoff?'Top set + Back-off':cfg.intensifier?.type==='dropset'?'Drop-set':'Tradicional'

/** Ficha simples de musculação: o formulário cria slots do motor, não um segundo formato de treino. */
function RoutineForm({ routine, onSave, onCancel, busy }) {
  const [name, setName] = useState(routine?.name || '')
  const [ex, setEx] = useState(routine?.ex || [])
  const [query, setQuery] = useState('')
  const [slot, setSlot] = useState(initialSlot)
  const [slotIndex, setSlotIndex] = useState(null)
  const [error, setError] = useState('')
  const change = (k, v) => setSlot(s => ({ ...s, [k]: v }))
  const [limit,setLimit]=useState(30)
  const results=useMemo(()=>personalSearch(query),[query])
  const reset = () => { setSlot(initialSlot()); setSlotIndex(null); setQuery('') }
  /** Reabre a prescrição existente para individualizar carga, descanso e séries. */
  function editSlot(cfg, index) {
    setSlot({ id: cfg.id, sets: String(cfg.sets), reps: String(cfg.reps), weight: String(cfg.weight), rest: String(cfg.restSec),
      warmupSets: String(cfg.warmupSets || 0), method: cfg.backoff ? 'backoff' : cfg.intensifier?.type === 'dropset' ? 'drop' : 'straight',
      count: String(cfg.intensifier?.count || 2), pct: String(cfg.backoff ? 100 - cfg.backoffPct : cfg.intensifier?.pct || 20),
      backReps: String(cfg.backoffReps || 12) })
    setSlotIndex(index); setQuery(''); setError('')
  }
  /** Valida o exercício antes de inserir ou substituir a cópia em edição. */
  function add() {
    try {
      const cfg = personalSlot(slot)
      if (slotIndex === null && ex.length >= 40) throw new Error('Limite de 40 exercícios por ficha.')
      setEx(old => slotIndex === null ? [...old, cfg] : old.map((v, i) => i === slotIndex ? cfg : v))
      reset(); setError('')
    } catch (e) { setError(e.message) }
  }
  function save(e) {
    e.preventDefault()
    if (!name.trim() || !ex.length || slot.id) { setError('Informe o nome, inclua os exercícios e confirme a edição pendente.'); return }
    onSave({ id: routine?.id || crypto.randomUUID(), name: name.trim(), ex, prog: 'off' })
  }
  const numeric = (key, label, min, max, step = 1) => <label>{label}<input type="number" min={min} max={max} step={step} value={slot[key]} onChange={e => change(key, e.target.value)} /></label>
  return <form className="eg-form" onSubmit={save} onKeyDown={e=>{if(e.key==='Enter'&&slot.id&&e.target.tagName==='INPUT'){e.preventDefault();add()}}}>
    <h3>{routine ? 'Editar ficha' : 'Nova ficha'}</h3>
    {error && <p role="alert" className="eg-error">{error}</p>}
    <label>Nome da ficha<input maxLength={100} required value={name} onChange={e => setName(e.target.value)} /></label>
    <ul className="eg-roster">{ex.map((v, i) => <li key={i}>
      <div className="eg-name"><strong>{personalExerciseName(v.id)}</strong><small>{v.sets} × {v.reps} · {v.weight} kg · {v.restSec} s · {methodLabel(v)} · {v.warmupSets||0} aquec.</small></div>
      <button type="button" className="eg-secondary" aria-label={'Editar '+personalExerciseName(v.id)} onClick={() => editSlot(v, i)}>Editar</button>
      <button type="button" className="eg-secondary" aria-label={'Remover '+personalExerciseName(v.id)} onClick={() => { setEx(old => old.filter((_, j) => i !== j)); reset() }}>Remover</button>
    </li>)}</ul>
    <label>Buscar exercício<input value={query} onChange={e => {setQuery(e.target.value);setLimit(30)}} placeholder="Nome do exercício" /></label>
    {query.trim() && <div className="eg-search-results">{!results.length && <p className="eg-muted">Nenhum exercício encontrado.</p>}{results.slice(0,limit).map(e => <button type="button" className="eg-secondary" key={e.id} onClick={() => { change('id', e.id); setQuery('') }}>{personalExerciseName(e.id)}<small>{e.group} · {e.equipment}</small></button>)}{results.length>limit&&<button type="button" className="eg-secondary" onClick={()=>setLimit(n=>n+30)}>Mostrar mais ({results.length-limit})</button>}</div>}
    {slot.id && <>
      <strong>{personalExerciseName(slot.id)}</strong>
      <div className="eg-fields">{numeric('sets', 'Séries', slot.method==='backoff'?2:1,20)}{numeric('reps','Repetições',1,100)}
      {numeric('weight','Carga (kg)',0,2000,'any')}{numeric('rest','Descanso (s)',0,900)}{numeric('warmupSets','Aquecimentos',0,5)}</div>
      <label>Método<select value={slot.method} onChange={e => change('method',e.target.value)}><option value="straight">Tradicional</option><option value="drop">Drop-set na última série</option><option value="backoff">Top set + Back-off</option></select></label>
      {slot.method !== 'straight' && numeric('pct','Redução (%)',5,50)}
      {slot.method === 'drop' && numeric('count','Reduções',1,4)}
      {slot.method === 'backoff' && numeric('backReps','Repetições Back-off',1,100)}
      <div className="eg-actions"><button type="button" className="eg-primary" onClick={add}>{slotIndex === null ? 'Incluir exercício' : 'Confirmar alterações'}</button><button type="button" className="eg-secondary" onClick={reset}>Cancelar exercício</button></div>
    </>}
    <div className="eg-actions"><button type="submit" className="eg-primary" disabled={busy}>Salvar ficha</button><button type="button" className="eg-secondary" disabled={busy} onClick={onCancel}>Cancelar</button></div>
  </form>
}

/** Uma série tem edição local e confirmação explícita; só o resultado confirmado é salvo. */
function SetEditor({ row, title, busy, onSave }) {
  const [draft, setDraft] = useState(() => ({ w: String(row.w ?? 0), r: String(row.r ?? 0), drops: (row.drops || []).map(d => ({ w: String(d.w ?? 0), r: String(d.r ?? 0) })) }))
  function dropChange(i, k, value) { setDraft(d => ({ ...d, drops: d.drops.map((v,j) => i === j ? { ...v, [k]: value } : v) })) }
  return <div className="eg-set">
    <strong>{title}{row.done ? ' ✓' : ''}</strong>
    <div className="eg-fields"><label>Carga (kg)<input type="number" min="0" step="any" value={draft.w} onChange={e => setDraft(d => ({ ...d, w:e.target.value }))} /></label>
      <label>Repetições<input type="number" min="1" step="1" value={draft.r} onChange={e => setDraft(d => ({ ...d, r:e.target.value }))} /></label></div>
    {draft.drops.map((d,i) => <div key={i} className="eg-fields"><label>Drop {i+1} (kg)<input type="number" min="0" step="any" value={d.w} onChange={e => dropChange(i,'w',e.target.value)} /></label><label>Reps.<input type="number" min="1" value={d.r} onChange={e => dropChange(i,'r',e.target.value)} /></label></div>)}
    {row.personalRestElapsedSec != null && <small>Descanso registrado: {row.personalRestElapsedSec} s</small>}
    <button type="button" className={row.done ? 'eg-secondary' : 'eg-primary'} disabled={busy} onClick={() => onSave(draft)}>{row.done ? 'Corrigir série' : 'Registrar série'}</button>
  </div>
}

/** Timer de prazo absoluto: o tempo continua mesmo em outra aba ou após fechar o app. */
function PersonalRest({ active, busy, onEnd }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t) }, [])
  const seconds = restRemaining(active, now)
  // Libera a próxima série ao terminar; não repete a gravação em caso de erro.
  const ended=useRef(null)
  useEffect(()=>{if(seconds===0&&!busy&&ended.current!==active.personalRest.until){ended.current=active.personalRest.until;onEnd(true)}},[seconds,busy,active.personalRest.until,onEnd])
  return <div className="eg-timer" role="status"><span>{seconds ? 'Descanso' : 'Descanso concluído'}</span>
    <strong>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2,'0')}</strong>
    <button type="button" className="eg-primary" disabled={busy} onClick={()=>onEnd(false)}>Encerrar descanso</button></div>
}

/** Evolução e PDF sempre leem o snapshot confirmado do aluno aberto. */
function Evolution({ state, student, studentMode }) {
  const today = todayISO()
  const [fields, setFields] = useState(()=>{const p=readSettings();return {from:periodStart(today),to:today,trainer:p.trainer,cref:p.cref,place:p.place,note:''}})
  const [error, setError] = useState('')
  const change = (k,v) => { setFields(f => ({ ...f,[k]:v })); setError('') }
  const [exercise,setExercise]=useState('')
  const summary=useMemo(()=>{try{return personalReport(state,fields.from,fields.to)}catch{return null}},[state,fields.from,fields.to])
  const series=useMemo(()=>exerciseLoads(summary?state.workouts.filter(w=>w.d>=fields.from&&w.d<=fields.to):[]),[state,summary,fields.from,fields.to]), selected=series.find(x=>x.id===exercise)||series[0]
  const points=selected?.points.slice(-12)||[], max=Math.max(1,...points.map(p=>p.kg))
  async function pdf() {
    setError('')
    try { await observe('pdf-request', ()=>printPersonalReport(state, student, fields), 'REQUESTED') }
    catch (e) { setError(e.message) }
  }
  return <section className="eg-panel">
    <h2>Evolução</h2>
    <div className="eg-form">
      <div className="eg-fields"><label>Início<input type="date" value={fields.from} max={today} onChange={e=>change('from',e.target.value)} /></label>
      <label>Fim<input type="date" value={fields.to} max={today} onChange={e=>change('to',e.target.value)} /></label></div>
      {summary ? <div className="eg-summary"><div><span>Treinos</span><strong>{summary.totals.workouts}</strong></div><div><span>Volume (kg)</span><strong>{summary.totals.volume.toLocaleString('pt-BR')}</strong></div><div><span>Séries efetivas</span><strong>{summary.totals.sets}</strong></div><div><span>Recordes</span><strong>{summary.totals.prs}</strong></div></div> : <p>Selecione um período válido.</p>}
      {summary&&<p>Dias ativos: {new Set(state.workouts.filter(w=>canFinishWorkout(w)&&w.d>=fields.from&&w.d<=fields.to).map(w=>w.d)).size}</p>}
      {selected&&<section className="eg-chart"><h3>Evolução de cargas</h3><label>Exercício<select value={selected.id} onChange={e=>setExercise(e.target.value)}>{series.map(x=><option key={x.id} value={x.id}>{personalExerciseName(x.id)}</option>)}</select></label><p>Maior carga principal por sessão (últimas 12)</p>{points.map((p,i)=><div className="eg-chart-row" key={i}><small>{p.d.split('-').reverse().join('/')}</small><div className="eg-bar"><span style={{width:(100*p.kg/max)+'%'}}/></div><strong>{p.kg} kg</strong></div>)}</section>}
      {!studentMode&&<><label>Personal<input maxLength={100} value={fields.trainer} onChange={e=>change('trainer',e.target.value)} /></label>
      <label>CREF<input maxLength={50} value={fields.cref} onChange={e=>change('cref',e.target.value)} /></label>
      <label>Estabelecimento<input maxLength={100} value={fields.place} onChange={e=>change('place',e.target.value)} /></label>
      <label>Parecer técnico<textarea maxLength={3000} rows={3} value={fields.note} onChange={e=>change('note',e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="eg-primary" disabled={!summary || !summary.totals.workouts} onClick={pdf}>Gerar PDF de evolução</button></>}
    </div>
    <h3>Histórico</h3>
    <ul className="eg-roster">{[...(summary?.workouts || [])].reverse().map(w => <li key={w.id}><div className="eg-name"><strong>{w.name}</strong><small>{w.d.split('-').reverse().join('/')} · {(w.vol ?? 0).toLocaleString('pt-BR')} kg</small></div></li>)}</ul>
  </section>
}

/** Perfil individualizado com gravação por revisão. Nunca usa update() do store individual. */
export default function PersonalStudent({ student, onBack, initialView='train', routeView=false, studentMode=false }) {
  const [localView,setView]=useState(initialView)
  const view=routeView&&!studentMode?initialView:localView
  const [reloadSeq,setReloadSeq]=useState(0)
  const [snapshot, setSnapshot] = useState(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [models,setModels]=useState(null)
  const [modelDraft,setModelDraft]=useState(null)
  const [finished,setFinished]=useState(null)
  const [discard, setDiscard] = useState(false)
  const locked = useRef(false)
  const current = useRef(null)

  /** Carrega somente o UUID recebido; o componente é remontado ao trocar de aluno. */
  async function reload() {
    setBusy(true); setError('')
    try {
      const data = await readStudentTraining(student.id)
      if (data.id !== student.id) throw new Error('Identidade divergente.')
      const next = { revision: data.revision, state: personalState(student.id, data.state) }
      current.current = next; setSnapshot(next); setEditing(null);setReloadSeq(v=>v+1)
    } catch (e) { current.current = null; setSnapshot(null); setError(e.message) }
    finally { setBusy(false) }
  }
  useEffect(() => { reload() }, [student.id])

  /** Bloqueio síncrono evita duplo clique; CAS no IndexedDB impede sobrescrever outra aba. */
  async function commit(mut, event) {
    if (locked.current || !current.current) return false
    locked.current = true; setBusy(true); setError('')
    try {
      const old = current.current
      const start=performance.now()
      const state = personalState(student.id, mut(old.state))
      const revision = await saveStudentTraining(student.id, old.revision, state)
      if(event) logEvent(event,'OK',performance.now()-start)
      const next = { state, revision }; current.current = next; setSnapshot(next)
      return true
    } catch (e) { if(event) logEvent(event,'ERROR',0,{type:e?.name}); setError(e.message); return false }
    finally { locked.current = false; setBusy(false) }
  }

  /** Exportação manual do aluno aberto, sem escrever em outro perfil ou enviar à rede. */
  function backup() {
    if (!snapshot || snapshot.state.active) return
    try{const blob = new Blob([JSON.stringify({ format:'evolugym-personal-backup', version:1, exportedAt:new Date().toISOString(), student, training:snapshot.state }, null, 2)], {type:'application/json'})
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href=url; a.download='evolugym-'+student.id.slice(0,8)+'.json'
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000); logEvent('backup-export','REQUESTED')}catch(e){logEvent('backup-export','ERROR',0,{type:e?.name});setError('Não foi possível exportar o backup.')}
  }

  /** O modelo é somente uma cópia editável da prescrição, sem transferir dados de treino. */
  async function openModels(){
    try {setModels(await listRoutineModels());setError('')} catch(e){setError(e.message)}
  }
  function chooseModel(routine){setModelDraft(copyRoutine(routine));setEditing('new');setModels(null)}
  async function finish(){if(!canFinishWorkout(current.current?.state.active))return;if(await commit(finishPersonalWorkout,'workout-finish'))setFinished(workoutSummary(current.current.state.workouts.at(-1)))}
  const state = snapshot?.state
  const active = state?.active
  const recent=state?.workouts.filter(w=>canFinishWorkout(w)&&w.d>=periodStart(todayISO())&&w.d<=todayISO())||[]
  const setCount=active?.entries.flatMap(e=>e.sets).filter(isWorkRow)||[]
  return <section className="eg-personal">
    <div className="eg-section-head"><div><h1>{student.name}</h1><small>{studentMode?'Modo aluno neste aparelho':'Acompanhamento individual'}</small></div><button type="button" className="eg-secondary" disabled={busy} onClick={onBack}>{studentMode?'Sair do modo aluno':'Voltar'}</button></div>
    {error && <div role="alert" className="eg-message eg-error">{error} <button type="button" className="eg-secondary" disabled={busy} onClick={reload}>Recarregar</button></div>}
    {!state ? <p role="status">{busy ? 'Carregando…' : 'Não foi possível abrir o aluno.'}</p> : <>
      {studentMode&&<p className="eg-muted">Para uso neste aparelho. Não é acesso remoto nem controle de segurança.</p>}
      <div className="eg-actions">{routeView&&!studentMode?[['profile','Perfil','/alunos/'],['train','Treinos','/treinos/'],['evo','Evolução','/evolucao/']].map(([v,label,path])=><Link key={v} className={view===v?'eg-primary':'eg-secondary'} to={path+student.id}>{label}</Link>):[['train','Treinos'],['evo','Evolução']].map(([v,label])=><button key={v} type="button" className={view===v?'eg-primary':'eg-secondary'} onClick={()=>setView(v)}>{label}</button>)}</div>
      {view==='profile'&&<section className="eg-panel"><h2>Perfil do aluno</h2>{student.notes&&<p>{student.notes}</p>}<div className="eg-summary"><div><span>Fichas</span><strong>{state.routines.length}</strong></div><div><span>Treinos em 30 dias</span><strong>{recent.length}</strong></div></div><div className="eg-actions"><Link className="eg-primary" to={'/treinos/'+student.id}>{active?'Retomar treino':'Abrir fichas'}</Link><Link className="eg-secondary" to={'/evolucao/'+student.id}>Histórico e evolução</Link><Link className="eg-secondary" to={'/aluno/'+student.id}>Modo aluno</Link></div></section>}<div className="eg-pane" hidden={view!=='evo'}><Evolution student={student} state={state} studentMode={studentMode}/></div><div className="eg-pane" hidden={view!=='train'}>{active ? <section className="eg-panel">
        <h2>{active.name}</h2><p>{setCount.filter(isWorkSet).length} de {setCount.length} séries de trabalho registradas</p><progress aria-label="Séries registradas" value={setCount.filter(isWorkSet).length} max={setCount.length||1}/>{!canFinishWorkout(active)&&<p className="eg-muted">Registre uma série de trabalho para concluir.</p>}
        {active.personalRest && <PersonalRest active={active} busy={busy} onEnd={auto=>commit(s=>({...s,active:endPersonalRest(s.active,auto?Math.min(Date.now(),s.active.personalRest.until):Date.now())}),'rest-end')} />}
        {active.entries.map((entry,ei)=><div className="eg-panel eg-exercise" key={ei}><h3>{personalExerciseName(entry.id)}</h3><small>{methodLabel(entry.target||{})}</small>
          {entry.sets.map((row,si)=><SetEditor key={active.id+'-'+ei+'-'+si+'-'+reloadSeq} row={row} title={!isWorkRow(row)?'Aquecimento':entry.target?.backoff?(entry.sets.slice(0,si).some(isWorkRow)?'Back-off set':'Top set'):(row.drops?.length?'Drop-set':'Série '+entry.sets.slice(0,si+1).filter(isWorkRow).length)}
            busy={busy||(!row.done&&!!active.personalRest)} onSave={draft=>commit(s=>({...s,active:recordPersonalSet(s.active,ei,si,draft)}),'set-record')} />)}
        </div>)}
        <div className="eg-actions"><button type="button" className="eg-primary" disabled={busy||!canFinishWorkout(active)} onClick={finish}>Concluir treino</button>{!studentMode&&<button type="button" className="eg-secondary" disabled={busy} onClick={()=>setDiscard(true)}>Descartar</button>}</div>
        {discard && <div className="eg-message"><p>Descartar apenas este treino em andamento?</p><button type="button" className="eg-primary" disabled={busy} onClick={async()=>{if(await commit(s=>({...s,active:null}),'workout-discard'))setDiscard(false)}}>Confirmar descarte</button> <button type="button" className="eg-secondary" onClick={()=>setDiscard(false)}>Cancelar</button></div>}
      </section> : <section className="eg-panel">
        {finished&&<section className="eg-message"><h2>Treino concluído</h2><p>{finished.name} · {finished.sets} séries efetivas · {finished.volume.toLocaleString('pt-BR')} kg · {finished.minutes} min · {finished.prs.length} recordes</p><button className="eg-secondary" onClick={()=>setFinished(null)}>Fechar resumo</button></section>}
        <div className="eg-section-head"><h2>Fichas de treino</h2>{!studentMode&&<button type="button" className="eg-primary" disabled={busy} onClick={()=>{setModelDraft(null);setEditing('new');setModels(null)}}>Nova ficha</button>}</div>
        {!studentMode&&!editing&&<button className="eg-secondary" disabled={busy} onClick={openModels}>Reutilizar ficha como modelo</button>}
        {!studentMode&&models&&<div className="eg-panel"><h3>Modelos disponíveis</h3>{models.blockedCount>0&&<p role="alert">Há históricos indisponíveis; seus modelos não foram listados.</p>}{models.length?models.map(m=><div className="eg-section-head" key={m.key}><span>{m.routine.name} · {m.owner}{m.ownerId===student.id?' (este aluno)':''}</span><button className="eg-secondary" onClick={()=>chooseModel(m.routine)}>Usar</button></div>):<p>Nenhuma ficha disponível.</p>}<button className="eg-secondary" onClick={()=>setModels(null)}>Cancelar</button></div>}
        {editing && <RoutineForm key={editing} routine={editing==='new'?modelDraft:state.routines.find(r=>r.id===editing)} busy={busy} onCancel={()=>{setEditing(null);setModelDraft(null)}} onSave={async routine=>{
          if(await commit(s=>({...s,routines:s.routines.some(r=>r.id===routine.id)?s.routines.map(r=>r.id===routine.id?routine:r):[...s.routines,routine]}),'routine-save'))setEditing(null)
        }}/>}
        {!state.routines.length && !editing && <p className="eg-muted">{studentMode?'Aguarde a ficha do personal.':'Crie a primeira ficha.'}</p>}
        <ul className="eg-roster">{state.routines.map(r=><li key={r.id}><div className="eg-name"><strong>{r.name}</strong><small>{r.ex.length} exercícios</small></div>{!studentMode&&<button type="button" className="eg-secondary" disabled={busy} onClick={()=>{setEditing(r.id);setModels(null)}}>Editar</button>}<button type="button" className="eg-primary" disabled={busy||!!editing} onClick={()=>{setFinished(null);commit(s=>startPersonalWorkout(s,r),'workout-start')}}>Iniciar</button></li>)}</ul>
      </section>}</div>
      {!studentMode&&(view==='profile'||!routeView)&&<details className="eg-panel"><summary>Backup individual</summary><p>Arquivo JSON sem criptografia. Guarde-o em local seguro; contém dados do aluno. A restauração cria uma cópia independente.</p><button type="button" className="eg-secondary" disabled={busy || !!active} onClick={backup}>Exportar backup</button></details>}
    </>}
  </section>
}

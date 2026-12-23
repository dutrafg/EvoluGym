import { logEvent } from '../lib/evolugym-log.js'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { archiveStudent, createStudent, editStudent, listStudents, restoreStudentCopy } from '../lib/personal-local.js'
import { normalizeExercise } from '../lib/evolugym-catalogue.js'
import PersonalStudent from './PersonalStudent.jsx'
import { validatePersonalBackup } from '../lib/personal-backup.js'

/** Cadastro presencial independente, sem conta de aluno ou servidor. */
export default function PersonalLocal({ individualActive=false, standalone=false, initialView='train' }) {
  const nav = useNavigate()
  const active = individualActive
  const [rows, setRows] = useState([])
  const [selected, setSelected] = useState(null)
  const [query,setQuery]=useState(''),[success,setSuccess]=useState('')
  const fileInput=useRef(null)
  const [backupFile, setBackupFile] = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', notes: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [confirmArchive, setConfirmArchive] = useState(null)

  // Atualiza somente a lista local; mensagens de falha nunca simulam sucesso.
  async function refresh() {
    setRows(await listStudents())
  }
  useEffect(() => {
    refresh().catch(e => setError(e.message)).finally(() => setBusy(false))
  }, [])

  /** Abre um formulário limpo ou copia os campos do aluno selecionado. */
  function openForm(row = null) {
    setEditing(row?.id || 'new')
    setForm({ name: row?.name || '', notes: row?.notes || '' })
    setError('')
    setConfirmArchive(null)
  }

  /** Aguarda a transação de cadastro ou edição antes de atualizar a interface. */
  async function submit(e) {
    e.preventDefault()
    if (busy || active) return
    setBusy(true)
    setError('')
    try {
      if (editing === 'new') await createStudent(form)
      else await editStudent(editing, form)
      setEditing(null)
      await refresh()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  /** Arquiva com confirmação explícita, preservando o histórico no banco. */
  async function archive() {
    if (busy || active || !confirmArchive) return
    setBusy(true)
    setError('')
    try { await archiveStudent(confirmArchive.id); setConfirmArchive(null); await refresh() }
    catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  /** Importa apenas um arquivo validado, com nova identidade e sem alterar alunos existentes. */
  async function restoreBackup() {
    if (!backupFile || busy || active) return
    setBusy(true); setError('')
    try {
      if (backupFile.size > 20 * 1024 * 1024) throw new Error('Backup acima de 20 MB.')
      let parsed
      try { parsed=validatePersonalBackup(JSON.parse(await backupFile.text())) }
      catch(e) { logEvent('backup-restore','ERROR',0,{type:e?.name}); throw e }
      await restoreStudentCopy(parsed.student, parsed.state)
      setBackupFile(null);if(fileInput.current)fileInput.current.value='';await refresh();setSuccess('Backup restaurado como novo aluno.')
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  // Remonta o atendimento a cada UUID, descartando seleção, formulário e parecer anteriores.
  if (selected && !active) return <main className="narrow eg-personal"><PersonalStudent key={selected.id} initialView={initialView} student={selected} onBack={() => { setSelected(null); refresh().catch(e => setError(e.message)) }} /></main>

  return <main className="narrow eg-personal">
    <header className="eg-header">
      <div><h1>{standalone ? (initialView==='evo'?'Evolução':'Alunos') : <>Evolu<span>Gym</span></>}</h1><p>{initialView==='evo'?'Selecione o aluno para consultar sua evolução.':'Atendimento individualizado'}</p></div>
      {!standalone && <button type="button" className="eg-icon" onClick={() => nav('/settings')}>Configurações</button>}
    </header>
    <div className="eg-summary">
      <div><span>Alunos ativos</span><strong>{rows.length}</strong></div>
      <div><span>Atendimento</span><strong className="eg-status">Local</strong></div>
    </div>
    {active && <p role="status" className="eg-message">Finalize o treino individual em andamento antes de editar os alunos.</p>}
    {error && <p role="alert" className="eg-message eg-error">{error}</p>}
    <section className="eg-panel">
      <div className="eg-section-head"><h2>Meus alunos</h2><button className="eg-primary" type="button" disabled={busy || !!active} onClick={() => openForm()}>Novo aluno</button></div>
      {editing && <form className="eg-form" onSubmit={submit}>
        <h3>{editing === 'new' ? 'Cadastrar aluno' : 'Editar aluno'}</h3>
        <label>Nome<input required maxLength={100} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label>
        <label>Observações<textarea maxLength={1000} rows={3} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></label>
        <div className="eg-actions"><button type="submit" className="eg-primary" disabled={busy || !!active}>Salvar</button><button type="button" className="eg-secondary" disabled={busy} onClick={() => setEditing(null)}>Cancelar</button></div>
      </form>}
      <label className="eg-form">Buscar aluno<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome do aluno"/></label>{success&&<p role="status">{success}</p>}{busy && <p role="status">Carregando…</p>}
      {!busy && !rows.length && <p className="eg-muted">Nenhum aluno cadastrado.</p>}
      <ul className="eg-roster">{rows.filter(row=>normalizeExercise(row.name).includes(normalizeExercise(query))).map(row => <li key={row.id}>
        <div className="eg-avatar" aria-hidden="true">{row.name.slice(0, 1).toUpperCase()}</div>
        <div className="eg-name"><strong>{row.name}</strong><small>Aluno cadastrado</small></div>
        <button type="button" className="eg-primary" disabled={busy || !!active} aria-label={'Abrir '+row.name} onClick={() => { setEditing(null); if(standalone) nav('/alunos/'+row.id); else setSelected(row) }}>Abrir</button>
        <button type="button" className="eg-secondary" disabled={busy || !!active} aria-label={'Editar '+row.name} onClick={() => openForm(row)}>Editar</button>
        <button type="button" className="eg-secondary" disabled={busy || !!active} aria-label={'Arquivar '+row.name} onClick={() => { setEditing(null); setConfirmArchive(row) }}>Arquivar</button>
      </li>)}</ul>
      {confirmArchive && <div className="eg-message">
        <p>Arquivar {confirmArchive.name}? Os dados serão preservados.</p>
        <div className="eg-actions"><button type="button" className="eg-primary" disabled={busy || !!active} onClick={archive}>Confirmar</button><button type="button" className="eg-secondary" disabled={busy} onClick={() => setConfirmArchive(null)}>Cancelar</button></div>
      </div>}
    </section>
    <details className="eg-panel"><summary>Restaurar backup de aluno</summary><p>Cria um novo cadastro a partir de um JSON do EvoluGym, sem substituir dados existentes.</p>
      <input ref={fileInput} type="file" accept=".json,application/json" disabled={busy || !!active} onChange={e=>setBackupFile(e.target.files?.[0] || null)} />
      <button type="button" className="eg-primary" disabled={busy || !!active || !backupFile} onClick={restoreBackup}>Restaurar como cópia</button>
    </details>
    {!standalone && <><button type="button" className="eg-secondary eg-back" onClick={() => nav('/diagnostic')}>Central de diagnóstico</button><button type="button" className="eg-secondary eg-back" onClick={() => nav('/home')}>Voltar ao modo individual</button></>}
  </main>
}

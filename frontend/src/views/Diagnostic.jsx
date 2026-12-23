import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { REVISION, readEvents, clearEvents, eventSummary } from '../lib/evolugym-log.js'
import { CHECKS, runDiagnostics, diagnosticReport } from '../lib/evolugym-diagnostic.js'

const labels={PASS:'Aprovado',FAIL:'Falhou',MANUAL:'Verificar manualmente'}
/** Tela de suporte: verifica dados sintéticos e permite exportar apenas dados técnicos. */
export default function Diagnostic() {
  const nav=useNavigate()
  const [results,setResults]=useState([])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [events,setEvents]=useState(()=>readEvents())
  const stats=eventSummary(events)
  async function run() {
    setBusy(true); setError('')
    try { setResults(await runDiagnostics()) }
    catch { setError('Não foi possível concluir o diagnóstico. Exporte os registros disponíveis.') }
    finally { setEvents(readEvents()); setBusy(false) }
  }
  /** O arquivo não inclui cadastros, histórico, cargas, mensagens nem URLs. */
  function download() {
    try {
      const file=new Blob([JSON.stringify(diagnosticReport(results),null,2)],{type:'application/json'})
      const url=URL.createObjectURL(file), a=document.createElement('a')
      a.href=url; a.download='EvoluGym-diagnostico-'+REVISION+'.json'
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000)
    } catch { setError('Não foi possível solicitar o download.') }
  }
  return <main className="narrow eg-personal">
    <div className="eg-section-head"><div><h1>Diagnóstico</h1><small>EvoluGym {REVISION}</small></div><button type="button" className="eg-secondary" disabled={busy} onClick={()=>nav('/settings')}>Voltar</button></div>
    <section className="eg-panel">
      <p>Os testes usam dados fictícios e não alteram seus alunos. Nenhum relatório é enviado automaticamente.</p>
      {error && <p role="alert" className="eg-error">{error}</p>}
      <ul className="eg-roster">{CHECKS.map(([id,label])=>{
        const result=results.find(r=>r.id===id)
        return <li key={id}><div className="eg-name"><strong>{label}</strong><small>{result ? labels[result.status] : 'Não executado'}{result?.ms>0 ? ' · '+result.ms+' ms' : ''}</small></div></li>
      })}</ul>
      <button type="button" className="eg-primary" disabled={busy} onClick={run}>{busy?'Executando…':'Executar diagnóstico'}</button>
      <p className="eg-muted">Service Worker ativo não prova reabertura offline. Instalação e impressão precisam de teste manual.</p>
    </section>
    <section className="eg-panel">
      <h2>Registros técnicos</h2><p>{REVISION}: {stats.current} eventos · {stats.currentErrors} falhas</p><p className="eg-muted">Outras revisões: {stats.older} eventos · {stats.olderErrors} falhas. Sem versão: {stats.legacy} eventos · {stats.legacyErrors} falhas.</p>
      <div className="eg-actions"><button className="eg-primary" type="button" disabled={busy} onClick={download}>Exportar JSON</button>
      <button className="eg-secondary" type="button" disabled={busy} onClick={()=>setEvents(readEvents())}>Atualizar</button>
      <button className="eg-secondary" type="button" disabled={busy} onClick={()=>{if(confirm('Limpar apenas os registros técnicos?')){clearEvents();setEvents(readEvents())}}}>Limpar registros</button></div>
    </section>
  </main>
}

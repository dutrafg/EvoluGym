import { useState, Component } from 'react'
import { Routes, Route, Navigate, NavLink, Link, useLocation } from 'react-router-dom'
import PersonalLocal from './PersonalLocal.jsx'
import Diagnostic from './Diagnostic.jsx'
import { TrainingHub, EvolutionHub, StudentRoute, useOverview } from './PersonalHubs.jsx'
import { CATALOGUE_GROUPS, searchCatalogue } from '../lib/evolugym-catalogue.js'
import PersonalPreferences from './PersonalPreferences.jsx'
import { checkPersonalUpdate, activatePersonalUpdate } from '../lib/pwa-update.js'
import { REVISION, logEvent } from '../lib/evolugym-log.js'

// Protege a tela sem tocar no histórico individual nem oferecer descarte de treino alheio.
class PersonalBoundary extends Component {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(error){logEvent('render-error','ERROR',0,{type:error?.name})}
  render(){return this.state.failed ? <section className="eg-panel"><h2>Não foi possível abrir a tela</h2><button className="eg-primary" onClick={()=>location.reload()}>Recarregar</button></section> : this.props.children}
}

/** Painel de entrada com dados reais do banco local, sem indicadores fictícios. */
function Home() {
  const {rows,loading,error}=useOverview()
  const count=loading||error?null:rows.length
  return <main className="eg-personal">
    <div className="eg-title"><h1>Visão geral</h1><p>Seu espaço de atendimento.</p></div>
    {error&&<p role="alert">Não foi possível consultar os alunos.</p>}{rows.some(r=>r.blocked)&&<p role="alert">Há históricos indisponíveis. Os demais alunos podem ser utilizados normalmente.</p>}
    <div className="eg-summary"><div><span>Alunos ativos</span><strong>{count??'—'}</strong></div><div><span>Treinos em andamento</span><strong>{loading||error?'—':rows.filter(r=>r.active).length}</strong></div></div>
    <section className="eg-panel eg-start"><h2>Atendimento</h2><p>Escolha um aluno, abra a ficha e registre o treino.</p><Link className="eg-primary" to="/personal-local">Meus alunos</Link></section>
    <section className="eg-panel"><h2>Biblioteca</h2><p>Exercícios por grupo muscular e equipamento.</p><Link className="eg-secondary" to="/biblioteca">Consultar exercícios</Link></section>
  </main>
}

/** Catálogo navegável mesmo sem internet. Paginação evita renderizar os 500 itens de uma vez. */
function Library() {
  const [query,setQuery]=useState(''), [group,setGroup]=useState(''), [page,setPage]=useState(1)
  const items=searchCatalogue(query,group), size=40
  return <main className="eg-personal"><div className="eg-title"><h1>Biblioteca</h1><p>{items.length} exercícios encontrados</p></div>
    <section className="eg-panel eg-form"><label>Pesquisar exercício<input value={query} placeholder="Ex.: supino, remada, cadeira flexora" onChange={e=>{setQuery(e.target.value);setPage(1)}} /></label>
      <label>Grupo muscular<select value={group} onChange={e=>{setGroup(e.target.value);setPage(1)}}><option value="">Todos</option>{CATALOGUE_GROUPS.map(g=><option key={g}>{g}</option>)}</select></label></section>
    <ul className="eg-roster eg-catalog-list">{items.slice(0,page*size).map(e=><li key={e.id} className="eg-panel"><div className="eg-name"><strong>{e.name}</strong><small>{e.group} · {e.equipment}</small>{e.secondary.length>0&&<small>Secundários: {e.secondary.join(', ')}</small>}</div></li>)}</ul>
    {items.length>page*size&&<button className="eg-secondary" onClick={()=>setPage(p=>p+1)}>Mostrar mais</button>}
    {!items.length&&<p className="eg-muted">Nenhum exercício encontrado.</p>}
  </main>
}
/** Atualização explícita: nunca interrompe uma sessão por recarga automática. */
function Settings(){
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('')
  async function update(){setBusy(true);setStatus('');try{const result=await checkPersonalUpdate();setStatus(({offline:'Sem internet. Tente novamente quando estiver conectado.',unsupported:'Atualização pelo navegador indisponível.',pending:'Nova versão em preparação. Aguarde antes de reabrir.',ready:'Nova versão pronta. Toque em Atualizar agora.',checked:'Verificação concluída. Nenhuma atualização em espera.'})[result])}catch{setStatus('Não foi possível verificar a atualização. Tente novamente.')}finally{setBusy(false)}}
  async function apply(){setBusy(true);try{const result=await activatePersonalUpdate();if(result==='activated'||result==='checked')location.reload();else setStatus('A atualização ainda está em preparação. Tente novamente.')}catch{setStatus('Não foi possível ativar a atualização.')}finally{setBusy(false)}}
  return <main className="eg-personal"><h1>Ajustes</h1><PersonalPreferences/><section className="eg-panel"><h2>Central de diagnóstico</h2><p>Executar testes e exportar registros técnicos.</p><Link className="eg-primary" to="/diagnostic">Abrir diagnóstico</Link></section><section className="eg-panel"><h2>Armazenamento local</h2><p>Os dados ficam neste navegador. O backup individual está disponível na tela de cada aluno.</p><Link className="eg-secondary" to="/personal-local">Gerenciar alunos e backups</Link></section><section className="eg-panel"><h2>Sobre</h2><p>EvoluGym {REVISION}</p><div className="eg-actions"><button className="eg-secondary" disabled={busy} onClick={update}>{busy?'Verificando…':'Verificar atualização'}</button><button className="eg-secondary" disabled={busy} onClick={apply}>Atualizar agora</button></div>{status&&<p role="status">{status}</p>}<p>Motor derivado de openGym, AGPL-3.0, sem garantia. <a href="https://github.com/dutrafg/EvoluGym" target="_blank" rel="noreferrer">Código-fonte e licença</a>.</p></section></main>}

const tabs=[['/home','Início','home'],['/personal-local','Alunos','users'],['/treinos','Treinos','weight'],['/evolucao','Evolução','chart'],['/settings','Ajustes','gear']]
function Glyph({name}) {
  const paths={home:'M3 10 12 3l9 7v10H3z M9 20v-6h6v6',users:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M19 21v-2a4 4 0 0 0-3-4 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M18 4a3 3 0 0 1 0 6',weight:'M3 10v4 M7 7v10 M17 7v10 M21 10v4 M7 12h10',chart:'M3 3v18h18 M7 16l4-5 4 2 5-6',gear:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2'}
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
/** Navegação exclusiva do EvoluGym: nenhuma rota, tutorial ou menu legado no build local. */
export default function PersonalShell(){
  const location=useLocation()
  const studentMode=location.pathname.startsWith('/aluno/')
  return <div className="eg-shell"><header className="eg-brand">{studentMode?<span>EvoluGym · Modo aluno</span>:<><Link to="/home" aria-label="EvoluGym início">Evolu<span>Gym</span></Link><Link className="eg-brand-settings" to="/settings" aria-label="Ajustes"><Glyph name="gear"/></Link></>}</header>
    <PersonalBoundary key={/^\/(alunos|treinos|evolucao|aluno)\/[^/]+$/.test(location.pathname)?'student:'+location.pathname.split('/').at(-1)+':'+studentMode:location.pathname}><Routes>
      <Route path="/home" element={<Home/>}/><Route path="/personal-local" element={<PersonalLocal standalone/>}/>
      <Route path="/treinos" element={<TrainingHub/>}/>
      <Route path="/evolucao" element={<EvolutionHub/>}/><Route path="/:area/:id" element={<StudentRoute/>}/>
      <Route path="/biblioteca" element={<Library/>}/><Route path="/settings" element={<Settings/>}/><Route path="/diagnostic" element={<Diagnostic/>}/><Route path="*" element={<Navigate to="/home" replace/>}/>
    </Routes></PersonalBoundary>
    {!studentMode&&<nav className="eg-tabs" aria-label="Navegação principal">{tabs.map(([path,label,icon])=><NavLink key={path} to={path} className={({isActive})=>isActive||(path==='/personal-local'&&location.pathname.startsWith('/alunos/'))||(path==='/settings'&&location.pathname==='/diagnostic')?'active':''}><Glyph name={icon}/><span>{label}</span></NavLink>)}</nav>}</div>
}

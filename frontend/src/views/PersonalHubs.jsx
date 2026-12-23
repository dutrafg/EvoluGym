import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { listOverview, listStudents } from '../lib/personal-local.js'
import { normalizeExercise } from '../lib/evolugym-catalogue.js'
import { todayISO } from '../lib/format.ts'
import PersonalStudent from './PersonalStudent.jsx'

/** Uma única leitura consistente para os painéis; nenhum histórico de aluno é editado aqui. */
export function useOverview(){
  const [result,setResult]=useState({rows:[],loading:true,error:''})
  useEffect(()=>{let alive=true;listOverview(todayISO()).then(rows=>{if(alive)setResult({rows,loading:false,error:''})}).catch(e=>{if(alive)setResult({rows:[],loading:false,error:e.message})});return()=>{alive=false}},[])
  return result
}
const DateLabel = value=>value ? value.split('-').reverse().join('/') : 'Sem treino'
function Status({loading,error}){return loading?<p role="status">Carregando…</p>:error?<p role="alert" className="eg-error">{error}</p>:null}

/** Treinos: fichas e retomada, não formulário de cadastro. */
export function TrainingHub(){
  const {rows,loading,error}=useOverview()
  const [filter,setFilter]=useState('')
  const visible=rows.filter(r=>normalizeExercise(r.name).includes(normalizeExercise(filter)))
  return <main className="eg-personal"><div className="eg-title"><h1>Treinos</h1><p>Prescreva fichas ou retome o atendimento.</p></div>
    <div className="eg-summary"><div><span>Fichas</span><strong>{loading?'—':rows.reduce((n,r)=>n+r.routines.length,0)}</strong></div><div><span>Em andamento</span><strong>{loading?'—':rows.filter(r=>r.active).length}</strong></div></div>
    <Status loading={loading} error={error}/>
    <label className="eg-panel eg-form">Buscar aluno<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Nome do aluno"/></label>
    {!loading&&!error&&!rows.length&&<section className="eg-panel"><p>Cadastre um aluno para montar sua primeira ficha.</p><Link className="eg-primary" to="/personal-local">Cadastrar aluno</Link></section>}
    {visible.map(r=><section className="eg-panel" key={r.id}><div className="eg-section-head"><h2>{r.name}</h2><Link className="eg-primary" to={(r.blocked?'/alunos/':'/treinos/')+r.id}>{r.blocked?'Ver cadastro':r.active?'Retomar':'Gerenciar fichas'}</Link></div>
      {r.blocked&&<p role="alert">Histórico indisponível. Outros alunos não foram afetados.</p>}{r.active&&<p className="eg-active">Em treino: {r.activeName}</p>}
      {r.routines.length?<ul className="eg-roster">{r.routines.map(f=><li key={f.id}><div className="eg-name"><strong>{f.name}</strong><small>{f.exercises} exercícios</small></div></li>)}</ul>:<p>Nenhuma ficha criada.</p>}
    </section>)}
    {rows.length>0&&!visible.length&&<p>Nenhum aluno encontrado.</p>}
  </main>
}

/** Evolução: indicadores recentes e acesso ao relatório individual, sem editar fichas. */
export function EvolutionHub(){
  const {rows,loading,error}=useOverview()
  const [filter,setFilter]=useState('')
  const visible=rows.filter(r=>normalizeExercise(r.name).includes(normalizeExercise(filter)))
  return <main className="eg-personal"><div className="eg-title"><h1>Evolução</h1><p>Frequência dos últimos 30 dias e histórico individual.</p></div>
    <div className="eg-summary"><div><span>Sessões concluídas</span><strong>{loading?'—':rows.reduce((n,r)=>n+r.sessions,0)}</strong></div><div><span>Alunos que treinaram</span><strong>{loading?'—':rows.filter(r=>r.sessions>0).length}</strong></div></div>
    <Status loading={loading} error={error}/>
    <label className="eg-panel eg-form">Buscar aluno<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Nome do aluno"/></label>
    {!loading&&!error&&!rows.length&&<section className="eg-panel"><p>Nenhum histórico disponível.</p><Link className="eg-secondary" to="/personal-local">Meus alunos</Link></section>}
    {visible.map(r=><section className="eg-panel" key={r.id}><div className="eg-section-head"><h2>{r.name}</h2><Link className="eg-secondary" to={(r.blocked?'/alunos/':'/evolucao/')+r.id}>{r.blocked?'Ver cadastro':'Ver evolução'}</Link></div><div className="eg-summary"><div><span>Treinos</span><strong>{r.sessions}</strong></div><div><span>Dias ativos</span><strong>{r.days}</strong></div></div>{r.blocked?<p role="alert">Histórico indisponível.</p>:<p>Último treino: {DateLabel(r.last)}</p>}</section>)}
    {rows.length>0&&!visible.length&&<p>Nenhum aluno encontrado.</p>}
  </main>
}

/** Cada URL abre somente seu UUID e remonta a tela para evitar reaproveitar o estado anterior. */
export function StudentRoute(){
  const {id,area}=useParams(),nav=useNavigate()
  const studentMode=area==='aluno'
  const view=area==='evolucao'?'evo':area==='treinos'||studentMode?'train':'profile'
  const [result,setResult]=useState({owner:'',student:null,error:''})
  useEffect(()=>{let alive=true;listStudents().then(rows=>{if(alive)setResult({owner:id,student:rows.find(r=>r.id===id)||null,error:''})}).catch(e=>{if(alive)setResult({owner:id,student:null,error:e.message})});return()=>{alive=false}},[id])
  if(!['alunos','treinos','evolucao','aluno'].includes(area))return <main className="eg-personal"><p>Página não encontrada.</p><Link to="/home">Voltar</Link></main>
  const back=studentMode?'/alunos/'+id:view==='evo'?'/evolucao':view==='train'?'/treinos':'/personal-local'
  if(result.owner!==id)return <main className="eg-personal"><p role="status">Carregando aluno…</p></main>
  if(!result.student)return <main className="eg-personal"><p role="alert">{result.error||'Aluno não encontrado.'}</p><Link className="eg-secondary" to="/personal-local">Voltar aos alunos</Link></main>
  return <main className="eg-personal"><PersonalStudent key={id+':'+studentMode} student={result.student} initialView={view} routeView studentMode={studentMode} onBack={()=>nav(back)}/></main>
}

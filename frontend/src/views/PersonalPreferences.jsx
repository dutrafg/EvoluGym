import { useState } from 'react'
import { DEFAULTS, readSettings, saveSettings } from '../lib/personal-settings.js'

/** Ajustes úteis nesta fase: padrões de ficha e dados profissionais salvo neste dispositivo. */
export default function PersonalPreferences(){
  const [draft,setDraft]=useState(readSettings),[message,setMessage]=useState(''),[error,setError]=useState(false)
  const change=(key,value)=>{setDraft(d=>({...d,[key]:value}));setMessage('')}
  function save(event){event.preventDefault();try{setDraft(saveSettings(draft));setError(false);setMessage('Preferências salvas neste aparelho.')}catch(e){setError(true);setMessage(e.message)}}
  return <section className="eg-panel"><h2>Preferências do personal</h2><form className="eg-form" onSubmit={save}>
    <h3>Dados do PDF</h3>
    {[['trainer','Personal',100],['cref','CREF',50],['place','Estabelecimento',100]].map(([key,label,max])=><label key={key}>{label}<input maxLength={max} value={draft[key]} onChange={e=>change(key,e.target.value)}/></label>)}
    <h3>Padrão para novas fichas</h3>
    <div className="eg-fields">{[['sets','Séries',1,20],['reps','Repetições',1,100],['rest','Descanso (s)',0,900],['warmupSets','Aquecimentos',0,5]].map(([key,label,min,max])=><label key={key}>{label}<input type="number" required min={min} max={max} value={draft[key]} onChange={e=>change(key,e.target.value)}/></label>)}</div>
    <p className="eg-muted">Não altera fichas, cargas ou históricos já salvos. Os padrões podem ser individualizados durante a prescrição.</p>
    <div className="eg-actions"><button className="eg-primary" type="submit">Salvar preferências</button><button className="eg-secondary" type="button" onClick={()=>{setDraft({...DEFAULTS});setMessage('Padrões restaurados no formulário. Salve para aplicar.');setError(false)}}>Restaurar padrões</button></div>
    {message&&<p role={error?'alert':'status'}>{message}</p>}
  </form></section>
}

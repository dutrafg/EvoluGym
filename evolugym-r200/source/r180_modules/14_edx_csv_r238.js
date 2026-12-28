// R238 — adaptação do validador real EDX 1.0 do Trainer R100 (AGPL-3.0).
// Sem sincronização, sem inferência clínica, sem alteração automática de medidas no perfil.
const EDX_FORMAT="evolugym-edx", EDX_SCHEMA_VERSION="1.0";
const KNOWN_NUMERIC_METRICS = [
  'weightKg',
  'heightCm',
  'bmi',
  'bodyFatPct',
  'leanMassKg',
  'fatMassKg',
  'waistCm',
  'hipCm',
  'abdomenCm',
  'chestCm',
  'armRightCm',
  'armLeftCm',
  'thighRightCm',
  'thighLeftCm',
  'calfRightCm',
  'calfLeftCm',
  'handgripRightKgf',
  'handgripLeftKgf',
  'peakForceN',
  'rfdNPerS',
  'asymmetryPct',
  'cmjHeightCm',
  'sjHeightCm',
  'vo2Max',
  'restingHrBpm',
]

const EDX_CANONICAL_UNITS = {
  weightKg: 'kg', heightCm: 'cm', bmi: 'kg/m²', bodyFatPct: '%', leanMassKg: 'kg', fatMassKg: 'kg',
  waistCm: 'cm', hipCm: 'cm', abdomenCm: 'cm', chestCm: 'cm', armRightCm: 'cm', armLeftCm: 'cm',
  thighRightCm: 'cm', thighLeftCm: 'cm', calfRightCm: 'cm', calfLeftCm: 'cm',
  handgripRightKgf: 'kgf', handgripLeftKgf: 'kgf', peakForceN: 'N', rfdNPerS: 'N/s',
  asymmetryPct: '%', cmjHeightCm: 'cm', sjHeightCm: 'cm', vo2Max: 'mL/kg/min', restingHrBpm: 'bpm',
}

const NUMERIC_RANGES = {
  weightKg: [15, 350], heightCm: [80, 260], bmi: [10, 80], bodyFatPct: [1, 75],
  leanMassKg: [10, 200], fatMassKg: [0.5, 250], waistCm: [35, 220], hipCm: [40, 220],
  asymmetryPct: [0, 100], cmjHeightCm: [1, 130], sjHeightCm: [1, 130], restingHrBpm: [25, 220],
}

function validateAndCleanMeasures(rawMeasures) {
  if (!rawMeasures || typeof rawMeasures !== 'object' || Array.isArray(rawMeasures)) {
    return { ok: false, error: 'Objeto assessment.measures ausente ou inválido.' }
  }
  const cleaned = {}
  const units = {}
  for (const [k, v] of Object.entries(rawMeasures)) {
    if (['__proto__','constructor','prototype'].includes(k)) return {ok:false,error:'Chave de medida reservada.'}
    if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) continue
    const isKnownNum = KNOWN_NUMERIC_METRICS.includes(k)
    if (isKnownNum) {
      if (typeof v !== 'number' && typeof v !== 'string') {
        return { ok: false, error: `Tipo inválido para medida numérica "${k}".` }
      }
      const num = typeof v === 'number' ? v : Number(String(v).trim())
      if (!Number.isFinite(num)) {
        return { ok: false, error: `Valor não numérico rejeitado no campo "${k}": "${v}".` }
      }
      const range = NUMERIC_RANGES[k]
      if (range && (num < range[0] || num > range[1])) {
        return { ok: false, error: `Valor inconsistente em "${k}" (${num}); faixa permitida: ${range[0]} a ${range[1]}.` }
      }
      if (!range && num < 0) {
        return { ok: false, error: `Valor negativo rejeitado em "${k}": ${num}.` }
      }
      const rounded = Math.round(num * 1000) / 1000
      if (!Number.isFinite(rounded)) return {ok:false,error: `Magnitude inválida em "${k}".`}
      cleaned[k] = rounded
      if (EDX_CANONICAL_UNITS[k]) units[k] = EDX_CANONICAL_UNITS[k]
    } else if (typeof v === 'number') {
      if (!Number.isFinite(v)) return { ok: false, error: `Número inválido em "${k}".` }
      const rounded = Math.round(v * 1000) / 1000
      if (!Number.isFinite(rounded)) return {ok:false,error: `Magnitude inválida em "${k}".`}
      cleaned[k] = rounded
    } else if (typeof v === 'string') {
      cleaned[k] = v.trim().slice(0, 200)
    } else {
      return { ok: false, error: `Tipo não suportado na medida "${k}".` }
    }
  }
  return { ok: true, measures: cleaned, units }
}

function egProValidateEdxPayload(rawJson) {
  let obj
  try {
    obj = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson
  } catch {
    return { ok: false, error: 'Arquivo EDX não é um JSON válido.' }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, error: 'Payload EDX vazio ou inválido.' }
  }
  const hasUnsafeKey = (val, depth = 0) => {
    if (depth > 15 || !val || typeof val !== 'object') return false
    if (Array.isArray(val)) return val.some(v => hasUnsafeKey(v, depth + 1))
    for (const k of Object.keys(val)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return true
      if (hasUnsafeKey(val[k], depth + 1)) return true
    }
    return false
  }
  if (hasUnsafeKey(obj)) {
    return { ok: false, error: 'Payload EDX rejeitado: chave reservada proibida detectada.' }
  }
  if (obj.format !== EDX_FORMAT) {
    return { ok: false, error: `Formato inválido (esperado "${EDX_FORMAT}").` }
  }
  if (String(obj.schemaVersion || '') !== EDX_SCHEMA_VERSION) {
    return { ok: false, error: `Versão de schema EDX não suportada (esperada "${EDX_SCHEMA_VERSION}").` }
  }
  if (typeof obj.sourceApp !== 'string' || !obj.sourceApp.trim()) {
    return { ok: false, error: 'Campo obrigatório "sourceApp" ausente no arquivo EDX.' }
  }
  if(JSON.stringify(obj).length>2*1024*1024)return {ok:false,error:"Arquivo EDX excede 2 MiB."}
  const assessment = obj.assessment
  if (!assessment || typeof assessment !== 'object') {
    return { ok: false, error: 'Objeto obrigatório "assessment" ausente no arquivo EDX.' }
  }
  if (!egProValidCivilDate(String(assessment.date || ''))) {
    return { ok: false, error: 'Data da avaliação física inválida (use AAAA-MM-DD).' }
  }

  const mRes = validateAndCleanMeasures(assessment.measures)
  if (!mRes.ok) return mRes
  const measures = mRes.measures
  const units = mRes.units
  const declared = assessment.units ?? obj.units
  if (declared != null) {
    if (typeof declared !== 'object' || Array.isArray(declared)) return {ok:false,error:'Mapa de unidades EDX inválido.'}
    for (const [key,unit] of Object.entries(declared)) if (key in measures && units[key] && String(unit).trim()!==units[key]) return {ok:false,error:'Unidade incompatível em '+key+'; esperado '+units[key]+'.'}
  }
  const presentKeys = Object.keys(measures)
  if (presentKeys.length === 0) {
    return { ok: false, error: 'Nenhuma medida válida encontrada em "assessment.measures".' }
  }

  const externalId = String(assessment.externalId || obj.exportId || "").trim()
  const normalized = {
    id: `edx_${externalId.replace(/[^a-zA-Z0-9_-]+/g, '_')}`,
    externalId,
    format: EDX_FORMAT,
    schemaVersion: EDX_SCHEMA_VERSION,
    sourceApp: String(obj.sourceApp).trim(),
    sourceVersion: String(obj.sourceVersion || '').trim() || null,
    exportedAt: obj.exportedAt || null,
    date: String(assessment.date),
    protocol: String(assessment.protocol || '').trim() || null,
    evaluator: String(assessment.evaluator || '').trim() || null,
    notes: String(assessment.notes || '').trim() || null,
    measures,
    units,
    studentHint: {
      name: String(obj.student?.name || '').trim() || null,
      externalStudentId: String(obj.student?.externalId || '').trim() || null,
    },
    importedAt: new Date().toISOString(),
  }

  return { ok: true, normalized, presentKeys }
}

// Chave por origem e identificador, não por nome; ausência de ID recebe fingerprint do conteúdo.
async function egProEdxPreview(raw){
  const v=egProValidateEdxPayload(raw);if(!v.ok)throw new Error(v.error);
  const n=v.normalized, ordered=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b)));
  const fingerprint=await egProSha256(JSON.stringify({source:n.sourceApp.toLowerCase(),date:n.date,protocol:n.protocol,measures:ordered(n.measures),units:ordered(n.units),notes:n.notes,evaluator:n.evaluator}));
  n.externalId=n.externalId||"sha256:"+fingerprint;n.id="edx:"+await egProSha256(JSON.stringify([n.sourceApp.toLowerCase(),n.externalId]));
  return {...n,fingerprint};
}
function egProValidateStoredEdx(meta){
  if(meta.externalAssessments===undefined&&meta.edxHistory===undefined&&meta.edxUndo===undefined)return;
  const rows=meta.externalAssessments||[];
  if(!Array.isArray(rows)||rows.length>5000||new Set(rows.map(r=>r?.id)).size!==rows.length||rows.some(r=>!r||typeof r.id!=="string"||typeof r.externalId!=="string"||!/^[0-9a-f]{64}$/.test(r.fingerprint||"")||!egProValidateEdxPayload({format:EDX_FORMAT,schemaVersion:"1.0",sourceApp:r.sourceApp,assessment:{date:r.date,measures:r.measures,units:r.units}}).ok))throw new Error("Avaliações EDX armazenadas inválidas.");
  if(meta.edxUndo!==undefined&&(!meta.edxUndo||!Array.isArray(meta.edxUndo.before)||meta.edxUndo.afterFingerprint!==JSON.stringify(rows)))throw new Error("Recibo de desfazer EDX inválido.");
  if(meta.edxUndo?.before)egProValidateStoredEdx({externalAssessments:meta.edxUndo.before});
  if(meta.edxHistory!==undefined&&(!Array.isArray(meta.edxHistory)||meta.edxHistory.length>5000||meta.edxHistory.some(e=>!e||typeof e.id!=="string"||typeof e.at!=="string")))throw new Error("Histórico EDX inválido.");
}
async function egProImportEdx(raw,studentId,policy="skip"){
  if(!["skip","replace","keep_both"].includes(policy))throw new Error("Política de conflito inválida.");
  const n=await egProEdxPreview(raw);
  return egProWithRestoreLock(async()=>{
    const student=(await egProListAllStudents()).find(s=>String(s.id)===String(studentId));
    if(!student)throw new Error("Selecione e confirme um aluno existente.");
    if(egProReadDraftPayload().active?.startedAt)throw new Error("Conclua ou pause e encerre o atendimento antes da importação EDX.");
    const current=await egProTx("student_meta","readonly",st=>st.get(student.id)),rows=current?.externalAssessments||[];
    const same=rows.filter(r=>r.sourceApp.toLowerCase()===n.sourceApp.toLowerCase()&&r.externalId===n.externalId);
    if(same.some(r=>r.fingerprint===n.fingerprint))return {status:"duplicate",count:rows.length};
    if(same.length&&policy==="skip")return {status:"conflict",count:rows.length};
    // Snapshot integral validado pelo mesmo motor existente: falha bloqueia a importação.
    await egProBackupHistorySave(await egProExportBackup(),"edx-pre-import");
    const expected=JSON.stringify(current||null),at=new Date().toISOString(),entry={...n,id:same.length&&policy==="keep_both"?n.id+":"+egProUid("v"):n.id,importedAt:at};
    const next=policy==="replace"?rows.filter(r=>!same.includes(r)):rows.slice();next.push(entry);
    let result;
    await egProTx("student_meta","readwrite",(st,tx)=>{
      const q=st.get(student.id);
      q.onsuccess=()=>{
        if(JSON.stringify(q.result||null)!==expected){tx.abort();return;}
        const previous=q.result||egProNormalizeStudentMeta({id:student.id,studentId:student.id},student);
        result={...previous,externalAssessments:next,edxHistory:[...(previous.edxHistory||[]),{id:entry.id,at,action:same.length?policy:"import",sourceApp:n.sourceApp,externalId:n.externalId}],edxUndo:{before:rows,afterFingerprint:JSON.stringify(next)},updatedAt:at};
        egProValidateStoredEdx(result);st.put(result);
      };
    });
    egProNotifySync("student_meta","edx-import");return {status:"imported",count:next.length};
  });
}
async function egProUndoEdx(studentId){
  return egProWithRestoreLock(async()=>{
    const row=await egProTx("student_meta","readonly",st=>st.get(studentId));
    if(!row?.edxUndo||row.edxUndo.afterFingerprint!==JSON.stringify(row.externalAssessments||[]))throw new Error("Não há importação EDX reversível neste estado.");
    await egProBackupHistorySave(await egProExportBackup(),"edx-pre-undo");
    const restored={...row,externalAssessments:row.edxUndo.before,edxHistory:[...(row.edxHistory||[]),{id:egProUid("undo"),at:new Date().toISOString(),action:"undo"}]};delete restored.edxUndo;
    await egProTx("student_meta","readwrite",(st,tx)=>{const q=st.get(studentId);q.onsuccess=()=>{if(JSON.stringify(q.result)!==JSON.stringify(row)){tx.abort();return;}egProValidateStoredEdx(restored);st.put(restored);};});
    egProNotifySync("student_meta","edx-undo");return true;
  });
}
function EgProEdxPanel(){
  const [raw,setRaw]=X9.useState(""),[preview,setPreview]=X9.useState(null),[students,setStudents]=X9.useState([]),[metas,setMetas]=X9.useState([]),[target,setTarget]=X9.useState(""),[policy,setPolicy]=X9.useState("skip"),[confirmed,setConfirmed]=X9.useState(false),[msg,setMsg]=X9.useState(""),[busy,setBusy]=X9.useState(false);
  async function reload(){const [a,b]=await Promise.all([egProListAllStudents(),egProGetAll("student_meta")]);setStudents(a);setMetas(b);}
  X9.useEffect(()=>{reload().catch(e=>setMsg(e.message));const off=egProOnSync(()=>reload().catch(()=>{}));return off;},[]);
  const selected=metas.find(m=>m.id===target),matches=preview?(selected?.externalAssessments||[]).filter(x=>x.sourceApp.toLowerCase()===preview.sourceApp.toLowerCase()&&x.externalId===preview.externalId):[];
  async function selectFile(e){setPreview(null);setConfirmed(false);setTarget("");setMsg("");try{const f=e.target.files?.[0];if(!f)return;if(f.size>2*1024*1024)throw new Error("Arquivo EDX excede 2 MiB.");const text=await f.text();const n=await egProEdxPreview(text);setRaw(text);setPreview(n);}catch(err){setRaw("");setMsg(err.message);}finally{e.target.value="";}}
  async function apply(){if(!target||!preview||!confirmed||busy)return;setBusy(true);try{const r=await egProImportEdx(raw,target,policy);setMsg(r.status==="imported"?"Avaliação importada; histórico preservado.":r.status==="duplicate"?"Avaliação idêntica já importada.":"Conflito: escolha substituir ou guardar ambas as versões.");if(r.status==="imported"){setPreview(null);setRaw("");setConfirmed(false);}await reload();}catch(err){setMsg(err.message);}finally{setBusy(false);}}
  return Z9.jsxs("section",{className:"eg-card","data-eg-edx":true,children:[
    Z9.jsx("h3",{children:"EDX 1.0 · avaliações externas"}),Z9.jsx("p",{className:"eg-muted",children:"Importação manual local. Nenhuma avaliação altera automaticamente o perfil, a prescrição ou as estatísticas."}),
    Z9.jsxs("label",{className:"eg-field",children:["Arquivo EDX JSON",Z9.jsx("input",{type:"file",accept:".json,application/json",onChange:selectFile})]}),
    preview&&Z9.jsxs("div",{className:"eg-card",children:[Z9.jsx("strong",{children:"Prévia: "+preview.sourceApp+" · "+egProFmtDateBr(preview.date)}),Z9.jsx("p",{children:"Aluno sugerido na origem: "+(preview.studentHint.name||"não informado")}),Z9.jsx("ul",{children:Object.entries(preview.measures).map(([key,value])=>Z9.jsx("li",{children:`${key}: ${value} ${preview.units[key]||""}`},key))})]}),
    Z9.jsxs("label",{className:"eg-field",children:["Selecione o aluno por ID",Z9.jsxs("select",{className:"eg-select",value:target,onChange:e=>{setTarget(e.target.value);setConfirmed(false);},children:[Z9.jsx("option",{value:"",children:"Selecione explicitamente"}),...students.map(s=>Z9.jsx("option",{value:s.id,children:egProStudentLabel(s,students)+" · "+String(s.id).slice(-8)},s.id))]})]}),
    preview&&Z9.jsxs(Z9.Fragment,{children:[
      matches.length>0&&Z9.jsx("p",{role:"status",children:`${matches.length} avaliação(ões) com a mesma origem/ID. Revise o conflito.`}),
      Z9.jsxs("label",{className:"eg-field",children:["Conflitos",Z9.jsxs("select",{value:policy,className:"eg-select",onChange:e=>{setPolicy(e.target.value);setConfirmed(false);},children:[Z9.jsx("option",{value:"skip",children:"Não alterar existente"}),Z9.jsx("option",{value:"replace",children:"Substituir registro conflitante"}),Z9.jsx("option",{value:"keep_both",children:"Guardar versão adicional"})]})]}),
      Z9.jsxs("label",{className:"eg-pro-actions",children:[Z9.jsx("input",{type:"checkbox",checked:confirmed,onChange:e=>setConfirmed(e.target.checked)}),"Confirmo o aluno selecionado e a política de conflito."]}),
      Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-primary",disabled:busy||!confirmed||!target,onClick:apply,children:"Importar avaliação EDX"})
    ]}),
    selected&&Z9.jsxs("details",{children:[Z9.jsx("summary",{children:`Avaliações registradas (${(selected.externalAssessments||[]).length})`}),...(selected.externalAssessments||[]).map(r=>Z9.jsxs("details",{children:[Z9.jsx("summary",{children:r.sourceApp+" · "+egProFmtDateBr(r.date)}),Z9.jsx("ul",{children:Object.entries(r.measures||{}).map(([k,v])=>Z9.jsx("li",{children:`${k}: ${v} ${r.units?.[k]||""}`},k))})]},r.id)),Z9.jsx("p",{children:`${(selected.edxHistory||[]).length} operações de importação/undo.`}),selected.edxUndo&&Z9.jsx("button",{type:"button",className:"eg-btn",disabled:busy,onClick:async()=>{if(!window.confirm("Desfazer última importação deste aluno?"))return;setBusy(true);try{await egProUndoEdx(target);setMsg("Última importação desfeita.");await reload();}catch(e){setMsg(e.message);}finally{setBusy(false);}},children:"Desfazer última importação"})]}),
    msg&&Z9.jsx("p",{role:"status",children:msg})
  ]});
}
// CSV BR UTF-8/BOM; separador ;, texto protegido contra fórmula, números reais não tratados como texto.
function egProCsvCell(v){
  if(v==null)return '""';
  if(typeof v==="number")return Number.isFinite(v)?String(v).replace(".",","):'""';
  const original=String(v);let t=original.replace(/\r?\n/g," ");
  if(/^[\s\u0000-\u001f]*[=+\-@]/.test(t)||/^[\t\r\n]/.test(original))t="'"+t;
  return '"'+t.replace(/"/g,'""')+'"';
}
function egProCsv(rows){return "\uFEFF"+rows.map(r=>r.map(egProCsvCell).join(";")).join("\r\n");}
function egProDownloadCsv(rows,name){
  const blob=new Blob([egProCsv(rows)],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function egProCsvSeries(sessions){
 const rows=egProSeriesHistoryRows(sessions);
 return [["Aluno ID","Sessão ID","Data","Divisão","Exercício ID","Exercício","Série","Tipo","Repetições","Carga kg","Esquerda kg","Direita kg","RIR","RPE","Descanso s","Duração s","Distância km","Volume kg","Carga prescrita kg","Reps prescritas","Método"],...rows.map(r=>[r.studentId,r.sessionId,r.date,r.division,r.exerciseId,r.name,r.series,r.type,r.reps,r.weightKg,r.leftKg,r.rightKg,r.rir,r.rpe,r.rest,r.durationSec,r.distanceKm,r.volumeKg,r.plannedWeightKg,r.plannedReps,r.method])];
}
function egProCsvAgenda(agenda){
 return [["Aluno ID","Compromisso ID","Data","Hora","Título","Situação","Conclusão","Sessão ID"],...(agenda||[]).map(a=>[a.studentId,a.id,a.date,a.time,a.title,a.status,a.completion??null,a.sessionId??null])];
}
function egProCsvPrescription(p){
 const rows=[["Aluno ID","Ficha ID","Ficha","Divisão","Exercício ID","Exercício","Série","Tipo","Repetições","Carga kg","Esquerda kg","Direita kg","RIR","RPE","Cadência","Descanso s","Duração s","Distância km","Método"]];
 for(const d of p.days||[])for(const ex of d.exercises||[])for(const [i,s] of (ex.sets||[]).entries())rows.push([p.studentId,p.id,p.name,d.name,ex.catalogId||ex.id,ex.name,i+1,s.type,s.reps,s.weightKg??null,s.weightLeftKg??null,s.weightRightKg??null,s.rir??null,s.rpe??null,s.cadence??null,s.rest??null,s.durationSec??null,s.distanceKm??null,ex.method]);
 return rows;
}

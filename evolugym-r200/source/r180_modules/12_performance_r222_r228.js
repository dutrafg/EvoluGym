/* R222–R224 — Ciência do treinamento. Dados de PSE e prontidão são registros
 * adicionais nas coleções existentes: preservam snapshots de treino, backups 2.3,
 * UUIDs, IndexedDB e compatibilidade. Não há interpretação clínica automática. */
const EG_PERF_PSE="session-pse",EG_PERF_READY="readiness",EG_PERF_REST="rest-confirmed";
const EG_READY_FIELDS=[
 ["sleepQuality","Qualidade do sono","0 péssima · 10 excelente",false],
 ["disposition","Disposição","0 nenhuma · 10 excelente",false],
 ["fatigue","Fadiga","0 nenhuma · 10 extrema",true],
 ["stress","Estresse","0 nenhum · 10 extremo",true],
 ["soreness","Dor muscular tardia","0 nenhuma · 10 extrema",true],
 ["motivation","Motivação","0 nenhuma · 10 excelente",false],
 ["recovery","Recuperação percebida","0 nenhuma · 10 completa",false]
];
function egPerfOptionalNum(value,min,max,label){
 if(value==null||String(value).trim()==="")return null;
 const n=Number(value);if(!Number.isFinite(n)||n<min||n>max)throw Error(label+" deve estar entre "+min+" e "+max+".");return n;
}
function egPerfValidSession(s){return s&&egProValidCivilDate(s.date)&&!["canceled","cancelled","scheduled","incomplete"].includes(s.status)&&(s.status==="completed"||s.status==="partial"||s.completedAt)&&Number(s.totalSetsDone)>0;}
/** PSE global nunca é inferida de RIR/RPE; duração confirmada separada do cronômetro. */
function egPerfSessionLoad(pse,durationSec){
 try{const a=egPerfOptionalNum(pse,0,10,"PSE"),b=egPerfOptionalNum(durationSec,1,86400,"Duração");return a===null||b===null?null:a*b/60;}catch{return null;}
}
function egPerfNormalizeReadiness(raw){
 const fields={};
 if(!egProValidCivilDate(raw.date))throw Error("Data inválida.");
 for(const [k,label] of EG_READY_FIELDS)fields[k]=egPerfOptionalNum(raw[k],0,10,label);
 fields.sleepHours=egPerfOptionalNum(raw.sleepHours,0,24,"Horas de sono");
 fields.restHeartRate=egPerfOptionalNum(raw.restHeartRate,20,250,"FC em repouso");
 fields.rmssdMs=egPerfOptionalNum(raw.rmssdMs,0.1,500,"RMSSD");
 fields.bodyweightKg=egPerfOptionalNum(raw.bodyweightKg,1,650,"Peso corporal");
 if((fields.restHeartRate!==null||fields.rmssdMs!==null||fields.bodyweightKg!==null)&&!String(raw.measurementContext||"").trim())throw Error("Informe as condições da medição (horário, posição e método/equipamento).");
 const notes=String(raw.notes||"").trim().slice(0,1200),measurementContext=String(raw.measurementContext||"").trim().slice(0,300);
 if(!Object.values(fields).some(x=>x!==null)&&!notes)throw Error("Informe ao menos um indicador ou uma observação.");
 return {...fields,notes,measurementContext,date:raw.date};
}
/** Índice próprio: só com 7 respostas completas, escalas negativas invertidas.
 * Não inclui horas, FC, HRV ou peso. Nunca vale como avaliação clínica. */
function egPerfReadinessScore(row){
 const values=EG_READY_FIELDS.map(([k,_,__,invert])=>{const v=row[k];return v==null||v===""||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>10?null:invert?10-Number(v):Number(v);});
 return values.some(x=>x===null)?null:values.reduce((a,b)=>a+b,0)/values.length;
}
async function egPerfSavePse(studentId,sessionId,raw){
 const value=egPerfOptionalNum(raw.pse,0,10,"PSE global");
 const mins=egPerfOptionalNum(raw.durationMinutes,1/60,1440,"Duração em minutos");
 if(value===null||mins===null)throw Error("Informe PSE global e duração efetiva.");
 if(!studentId||["local","sem_aluno"].includes(studentId))throw Error("Vincule a sessão a um aluno.");
 const performance=egPerfOptionalNum(raw.performance,0,10,"Percepção de desempenho"),notes=String(raw.notes||"").trim().slice(0,1200);
 const db=await egProOpenDB();const id="pse:"+sessionId;const stamp=new Date().toISOString();
 const saved=await new Promise((ok,err)=>{
  const tx=db.transaction(["sessions","feedbacks"],"readwrite"),store=tx.objectStore("feedbacks");let result=null,reason=null;
  const req=tx.objectStore("sessions").get(sessionId);
  req.onsuccess=()=>{const session=req.result;if(!egPerfValidSession(session)||String(session.studentId)!==String(studentId)){reason=Error("Sessão não pertence ao aluno ou não foi realizada.");tx.abort();return;}
   const previous=store.get(id);previous.onsuccess=()=>{const old=previous.result;if(old&&old.studentId!==studentId){reason=Error("Vínculo de PSE incompatível.");tx.abort();return;}
    result={id,kind:EG_PERF_PSE,studentId,sessionId,date:session.date,pse:value,durationSec:Math.round(mins*60),performance,notes,recordedAt:stamp,firstRecordedAt:old?.firstRecordedAt||stamp,updatedAt:stamp};
    store.put(result);};};
  tx.oncomplete=()=>{db.close();ok(result);};tx.onabort=()=>{db.close();err(reason||tx.error||Error("PSE não gravada."));};
 });egProNotifySync("feedbacks");return saved;
}
async function egPerfSaveReadiness(studentId,raw,rest=false){
 const stu=await egProRequireActiveStudent(studentId);
 if(!egProValidCivilDate(raw.date)||raw.date>egProLocalDateIso())throw Error("Escolha data válida, sem futuro.");
 const kind=rest?EG_PERF_REST:EG_PERF_READY,date=raw.date,id=kind+":"+studentId+":"+date;
 const data=rest?{date,notes:String(raw.notes||"").slice(0,1200)}:egPerfNormalizeReadiness(raw);
 const saved=await egProPut("checkins",{id,kind,studentId:stu.id,studentName:stu.name,...data,recordedAt:new Date().toISOString()});egProNotifySync("checkins");return saved;
}
/** Valida novos registros na prévia de backup; backups antigos sem esses tipos são aceitos. */
function egPerfValidateBackup(stores){
 const sessions=new Map((stores.sessions||[]).map(s=>[s.id,s])),seen=new Set();
 for(const c of stores.cycles||[])if(c.periodPlan)egPerfCyclePlan(c.periodPlan,c.weeks);
 for(const f of stores.feedbacks||[])if(f.kind===EG_PERF_PSE){
  const s=sessions.get(f.sessionId);
  if(!s||!egPerfValidSession(s)||s.studentId!==f.studentId||s.date!==f.date||f.id!=="pse:"+s.id||seen.has(s.id)||egPerfSessionLoad(f.pse,f.durationSec)===null)throw Error("PSE vinculada a sessão inválida ou duplicada.");
  seen.add(s.id);
 }
 for(const c of stores.checkins||[])if([EG_PERF_READY,EG_PERF_REST].includes(c.kind)){
  if(c.id!==c.kind+":"+c.studentId+":"+c.date||!egProValidCivilDate(c.date))throw Error("Identidade de prontidão/descanso inválida.");
  if(c.kind===EG_PERF_READY)egPerfNormalizeReadiness(c);
 }
}
/** Motor diário acoplado. A soma de um dia só é conhecida quando todas as
 * sessões efetivas do dia têm PSE; descanso explícito sem sessão é zero. */
function egPerfDailyLoads(studentId,sessions,feedbacks,checkins,from,to){
 if(!egProValidCivilDate(from)||!egProValidCivilDate(to)||from>to)throw Error("Período inválido.");
 const span=Math.round((Date.parse(to+"T00:00:00Z")-Date.parse(from+"T00:00:00Z"))/86400000)+1;
 if(span>3700)throw Error("Período muito extenso.");
 const own=sessions.filter(s=>s.studentId===studentId&&egPerfValidSession(s)&&s.date>=from&&s.date<=to);
 const psem=new Map(feedbacks.filter(f=>f.kind===EG_PERF_PSE&&f.studentId===studentId).map(f=>[f.sessionId,f]));
 const rests=new Set(checkins.filter(c=>c.kind===EG_PERF_REST&&c.studentId===studentId).map(c=>c.date));
 const byDay=new Map();
 for(const s of own){const f=psem.get(s.id),value=f&&f.date===s.date?egPerfSessionLoad(f.pse,f.durationSec):null;const d=byDay.get(s.date)||{known:0,count:0,sum:0};d.count++;if(value!==null){d.known++;d.sum+=value;}byDay.set(s.date,d);}
 return Array.from({length:span},(_,i)=>{const date=egProShiftCivilDate(from,i),d=byDay.get(date);return {date,sessions:d?.count||0,withPse:d?.known||0,knownLoad:d?.sum||0,load:d?(d.count===d.known?d.sum:null):rests.has(date)?0:null,confirmedRest:!d&&rests.has(date)};});
}
function egPerfWindow(daily,n){
 const rows=daily.slice(-n),known=rows.filter(d=>d.load!==null),complete=rows.length===n&&known.length===n;
 const total=complete?known.reduce((a,b)=>a+b.load,0):null;
 return {days:n,knownDays:known.length,sessions:rows.reduce((a,b)=>a+b.sessions,0),withPse:rows.reduce((a,b)=>a+b.withPse,0),knownSum:rows.reduce((a,b)=>a+b.knownLoad,0),total};
}
function egPerfAdvanced(daily){
 const acute=egPerfWindow(daily,7),chronic=egPerfWindow(daily,28),chronicWeekly=chronic.total===null?null:chronic.total/4;
 const mean=acute.total===null?null:acute.total/7;
 const sd=mean===null?null:Math.sqrt(daily.slice(-7).reduce((sum,d)=>sum+(d.load-mean)**2,0)/7);
 const monotony=sd!=null&&sd>0?mean/sd:null;
 return {acute:acute.total,chronic:chronicWeekly,acwr:acute.total!==null&&chronicWeekly!==null&&chronicWeekly>0?acute.total/chronicWeekly:null,monotony,strain:monotony===null?null:acute.total*monotony,acuteCoverage:acute,chronicCoverage:chronic,sd};
}
function egPerfExternalMetrics(sessions,studentId,from,to){
 const own=sessions.filter(s=>s.studentId===studentId&&egPerfValidSession(s)&&s.date>=from&&s.date<=to);
 const m=egProComputeEvolutionMetrics(own,{fromDate:from,toDate:to,oneRmFormula:W6().oneRmFormula||"epley"});
 const byExercise=Object.create(null),byMuscle=Object.create(null),daily=Object.create(null),plannedDaily=Object.create(null),executedMatchedDaily=Object.create(null);let planned=0,plannedCount=0,executedMatchedKg=0,durationSec=0,durationCount=0;
 for(const s of own){
  if(Number.isFinite(s.durationSec)&&s.durationSec>0){durationSec+=s.durationSec;durationCount++;}
  let plan=Number.isFinite(s.plannedStrengthVolumeKg)&&s.plannedStrengthVolumeKg>=0?s.plannedStrengthVolumeKg:null;
  if(plan===null&&Array.isArray(s.exercises)&&s.exercises.length&&s.exercises.every(ex=>!ex.substituted&&ex.sets?.length&&ex.sets.every(st=>st.prescribed))){
   const p=egProAnalyzePrescription({name:"Snapshot",days:[{id:"d",name:"Dia",exercises:s.exercises.map((ex,i)=>({...ex,id:"e"+i,name:ex.originalName||ex.executedName||"Exercício",sets:ex.sets.map(st=>st.prescribed)}))}]});
   if(p.valid)plan=p.strengthVolumeKg;
  }
  if(plan!==null){planned+=plan;plannedCount++;plannedDaily[s.date]=(plannedDaily[s.date]||0)+plan;const measured=egProComputeEvolutionMetrics([s],{fromDate:s.date,toDate:s.date}).totalStrengthVolKg;executedMatchedKg+=measured;executedMatchedDaily[s.date]=(executedMatchedDaily[s.date]||0)+measured;}
  for(const ex of s.exercises||[]){
   const sem=egProExerciseSemantics(ex);if(sem.assisted||sem.isometric||ex.block==="cardiovascular"||ex.mode==="cardio")continue;
   const name=ex.executedName||ex.originalName||ex.name||"Exercício",muscle=ex.muscle||"Outros";
   for(const st of ex.sets||[]){if(!st.done||st.warmup||["preparatoria","aquecimento"].includes(st.type)||egR244IsTimed(ex,st))continue;
    const reps=Number(st.reps),w=ex.unilateral&&st.weightLeftKg!=null&&st.weightRightKg!=null?Number(st.weightLeftKg)+Number(st.weightRightKg):Number(st.weightKg);
    const v=Number.isFinite(st.volumeKg)&&st.volumeKg>=0?st.volumeKg:Number.isFinite(w)&&w>=0&&Number.isFinite(reps)&&reps>0?w*reps:0;
    byExercise[name]=(byExercise[name]||0)+v;byMuscle[muscle]=(byMuscle[muscle]||0)+v;daily[s.date]=(daily[s.date]||0)+v;
   }
  }
 }
 return {...m,byExercise,byMuscle,daily,plannedDaily,executedMatchedDaily,plannedKg:plannedCount?planned:null,executedMatchedKg:plannedCount?executedMatchedKg:null,plannedCount,plannedCoverage:own.length,executedDurationSec:durationCount?durationSec:null,durationCount};
}
/** Comparação temporal de escores completos e associação descritiva, por dia,
 * entre prontidão e percepção pós-treino. Sem imputação ou inferência causal. */
function egPerfRecoverySummary(studentId,checkins,feedbacks,sessions,from,to){
 const ready=checkins.filter(c=>c.kind===EG_PERF_READY&&c.studentId===studentId&&egProValidCivilDate(c.date)&&c.date<=to).map(c=>({date:c.date,score:egPerfReadinessScore(c)})).filter(c=>c.score!==null);
 const meanWindow=(n,offset=0)=>{const end=egProShiftCivilDate(to,-offset),start=egProShiftCivilDate(end,1-n);const a=ready.filter(c=>c.date>=start&&c.date<=end);return {days:n,count:a.length,value:a.length?a.reduce((t,c)=>t+c.score,0)/a.length:null};};
 const days=new Map(ready.filter(x=>x.date>=from).map(x=>[x.date,x.score]));
 const valid=new Map(sessions.filter(x=>x.studentId===studentId&&egPerfValidSession(x)&&x.date>=from&&x.date<=to).map(x=>[x.id,x.date]));
 const byDay=new Map();
 for(const f of feedbacks){if(f.kind!==EG_PERF_PSE||f.studentId!==studentId||valid.get(f.sessionId)!==f.date||!days.has(f.date)||f.performance==null||f.performance==="")continue;
  const value=Number(f.performance);if(!Number.isFinite(value)||value<0||value>10)continue;
  const bucket=byDay.get(f.date)||{sum:0,count:0};bucket.sum+=value;bucket.count++;byDay.set(f.date,bucket);}
 const pairs=[...byDay].map(([d,v])=>[days.get(d),v.sum/v.count]),n=pairs.length;
 let correlation=null;
 if(n>=5){const x=pairs.reduce((a,b)=>a+b[0],0)/n,y=pairs.reduce((a,b)=>a+b[1],0)/n;
  const xx=pairs.reduce((a,b)=>a+(b[0]-x)**2,0),yy=pairs.reduce((a,b)=>a+(b[1]-y)**2,0);
  if(xx>0&&yy>0)correlation=Math.max(-1,Math.min(1,pairs.reduce((a,b)=>a+(b[0]-x)*(b[1]-y),0)/Math.sqrt(xx*yy)));}
 return {weekly:meanWindow(7),priorWeekly:meanWindow(7,7),monthly:meanWindow(30),priorMonthly:meanWindow(30,30),pairs:n,correlation};
}
/** Métricas por aluno e período, com janelas de 7/28 dias independentes do filtro visual. */
function egPerfMetrics(studentId,sessions,feedbacks,checkins,agenda,from,to){
 const allFrom=egProShiftCivilDate(from,-27),daily=egPerfDailyLoads(studentId,sessions,feedbacks,checkins,allFrom,to);
 const period=daily.filter(d=>d.date>=from),advanced=egPerfAdvanced(daily);
 const trends=period.map((d,i)=>{const a=egPerfAdvanced(daily.slice(Math.max(0,i),i+28));return {date:d.date,acute:a.acute,chronic:a.chronic};});
 const readiness=checkins.filter(c=>c.kind===EG_PERF_READY&&c.studentId===studentId&&c.date>=from&&c.date<=to).sort((a,b)=>a.date.localeCompare(b.date)).map(c=>({...c,score:egPerfReadinessScore(c)}));
 const days=period.length;
 return {studentId,advanced,daily:period,trends,recoverySummary:egPerfRecoverySummary(studentId,checkins,feedbacks,sessions,from,to),periodLoad:egPerfWindow(period,days),external:egPerfExternalMetrics(sessions,studentId,from,to),readiness,adherence:egProCalcAdherence(agenda.filter(a=>a.studentId===studentId),days,to),from,to};
}
function EgPerfPseForm({studentId,session}){
 const [form,setForm]=X9.useState({pse:"",durationMinutes:session?.durationSec>0?String(Math.round(session.durationSec/60*100)/100):"",performance:"",notes:""}),[message,setMessage]=X9.useState(""),[busy,setBusy]=X9.useState(false);
 X9.useEffect(()=>{let alive=true;egProGetByStudent("feedbacks",studentId).then(rows=>{const f=rows.find(x=>x.kind===EG_PERF_PSE&&x.sessionId===session.id);if(f&&alive)setForm({pse:String(f.pse),durationMinutes:String(f.durationSec/60),performance:f.performance??"",notes:f.notes||""});}).catch(()=>{});return()=>{alive=false;};},[studentId,session.id]);
 const change=(k,v)=>setForm(f=>({...f,[k]:v}));
 const load=egPerfSessionLoad(form.pse,form.durationMinutes===""?null:Number(form.durationMinutes)*60);
 async function save(e){e.preventDefault();if(busy)return;setBusy(true);try{const f=await egPerfSavePse(studentId,session.id,form);setMessage("PSE gravada: "+egProNumberBr(egPerfSessionLoad(f.pse,f.durationSec))+" u.a.");}catch(err){setMessage(err.message);}finally{setBusy(false);}}
 return Z9.jsxs("details",{className:"eg-card eg-perf-capture",children:[
  Z9.jsx("summary",{children:"Registrar PSE global da sessão (opcional)"}),
  Z9.jsxs("form",{onSubmit:save,children:[
   Z9.jsx("p",{className:"eg-muted",children:"Avalie a sessão inteira, preferencialmente cerca de 30 minutos após terminar. CR10: 0 repouso, 1 muito leve, 3 moderado, 5 forte, 7 muito forte, 10 máximo. Não é RIR/RPE de uma série."}),
   Z9.jsxs("div",{className:"eg-grid-2",children:[
    Z9.jsxs("label",{className:"eg-field",children:["PSE global (0–10)",Z9.jsx("input",{type:"number",className:"eg-input",min:0,max:10,step:0.5,value:form.pse,onChange:e=>change("pse",e.target.value),required:true})]}),
    Z9.jsxs("label",{className:"eg-field",children:["Duração efetiva (min)",Z9.jsx("input",{type:"number",className:"eg-input",min:0.01,max:1440,step:"any",value:form.durationMinutes,onChange:e=>change("durationMinutes",e.target.value),required:true})]}),
    Z9.jsxs("label",{className:"eg-field",children:["Percepção de desempenho (0 ruim – 10 excelente)",Z9.jsx("input",{type:"number",className:"eg-input",min:0,max:10,step:.5,value:form.performance,onChange:e=>change("performance",e.target.value)})]})
   ]}),
   Z9.jsxs("label",{className:"eg-field",children:["Observações finais",Z9.jsx("textarea",{className:"eg-textarea",maxLength:1200,value:form.notes,onChange:e=>change("notes",e.target.value)})]}),
   Z9.jsx("p",{children:"Carga interna: "+(load===null?"Sem dados":egProNumberBr(load)+" u.a.")}),
   Z9.jsx("button",{type:"submit",className:"eg-btn eg-btn-primary",disabled:busy,children:"Salvar PSE"}),message&&Z9.jsx("p",{role:"status",children:message})
  ]})
 ]});
}
function EgPerfReadinessForm({studentId,initialDate=egProLocalDateIso()}){
 const [form,setForm]=X9.useState({date:initialDate}),[message,setMessage]=X9.useState(""),[busy,setBusy]=X9.useState(false);
 const change=(k,v)=>setForm(f=>({...f,[k]:v}));
 X9.useEffect(()=>{let alive=true;egProGetByStudent("checkins",studentId).then(rows=>{const x=rows.find(c=>c.kind===EG_PERF_READY&&c.date===form.date);if(alive&&x)setForm({...x});}).catch(()=>{});return()=>{alive=false;};},[studentId,form.date]);
 async function save(rest=false){if(busy)return;if(rest&&!window.confirm("Confirmar que não houve treinamento neste dia? Se uma sessão for registrada, ela prevalecerá."))return;setBusy(true);try{await egPerfSaveReadiness(studentId,form,rest);setMessage(rest?"Descanso confirmado.":"Prontidão registrada.");}catch(err){setMessage(err.message);}finally{setBusy(false);}}
 return Z9.jsxs("details",{className:"eg-card eg-perf-capture",children:[
  Z9.jsx("summary",{children:"Prontidão pré-treino (opcional)"}),
  Z9.jsxs("form",{onSubmit:e=>{e.preventDefault();save();},children:[
   Z9.jsx("p",{className:"eg-muted",children:"Preencha apenas os campos informados. Não é avaliação clínica. As escalas têm extremos descritos."}),
   Z9.jsxs("label",{className:"eg-field",children:["Data do check-in",Z9.jsx("input",{type:"date",className:"eg-input",max:egProLocalDateIso(),value:form.date,onChange:e=>setForm({date:e.target.value})})]}),
   Z9.jsxs("div",{className:"eg-grid-2",children:[
    ...EG_READY_FIELDS.map(([key,label,ends])=>Z9.jsxs("label",{className:"eg-field",children:[label+" ("+ends+")",Z9.jsx("input",{type:"number",className:"eg-input",min:0,max:10,step:.5,value:form[key]??"",onChange:e=>change(key,e.target.value)})]},key)),
    Z9.jsxs("label",{className:"eg-field",children:["Horas de sono",Z9.jsx("input",{type:"number",className:"eg-input",min:0,max:24,step:.5,value:form.sleepHours??"",onChange:e=>change("sleepHours",e.target.value)})]})
   ]}),
   Z9.jsxs("details",{children:[Z9.jsx("summary",{children:"Medições complementares (opcionais)"}),Z9.jsxs("div",{className:"eg-grid-2",children:[
    ...[["restHeartRate","FC repouso (bpm)",20,250,1],["rmssdMs","HRV RMSSD (ms)",.1,500,.1],["bodyweightKg","Peso corporal (kg)",1,650,.1]].map(([key,label,min,max,step])=>Z9.jsxs("label",{className:"eg-field",children:[label,Z9.jsx("input",{type:"number",className:"eg-input",min,max,step,value:form[key]??"",onChange:e=>change(key,e.target.value)})]},key)),
    Z9.jsxs("label",{className:"eg-field",children:["Condições da medição",Z9.jsx("input",{className:"eg-input",maxLength:300,value:form.measurementContext??"",onChange:e=>change("measurementContext",e.target.value)})]})
   ]})]}),
   Z9.jsxs("label",{className:"eg-field",children:["Desconfortos e observações",Z9.jsx("textarea",{className:"eg-textarea",maxLength:1200,value:form.notes??"",onChange:e=>change("notes",e.target.value)})]}),
   Z9.jsxs("div",{className:"eg-pro-actions",children:[Z9.jsx("button",{type:"submit",className:"eg-btn eg-btn-primary",disabled:busy,children:"Salvar prontidão"}),Z9.jsx("button",{type:"button",className:"eg-btn",disabled:busy,onClick:()=>save(true),children:"Confirmar descanso no dia"})]}),
   message&&Z9.jsx("p",{role:"status",children:message})
  ]})
 ]});
}

/* R225 — Planejamento integrado ao registro versionado de ciclos existente.
 * Metas são editáveis e opcionais; não alteram fichas/sessões automaticamente. */
const EG_PERF_PERIOD_MODELS=[["linear","Linear"],["reverse","Linear reversa"],["daily","Ondulatória diária"],["weekly","Ondulatória semanal"],["blocks","Em blocos"],["custom","Personalizada"]];
function egPerfCyclePlan(raw={},weeks){
 const count=Number(weeks);if(!Number.isInteger(count)||count<1||count>52)throw Error("Quantidade de semanas inválida.");
 const text=(v,n=240)=>String(v??"").trim().slice(0,n);
 const model=EG_PERF_PERIOD_MODELS.some(x=>x[0]===raw.model)?raw.model:"custom";
 return {model,macrocycle:text(raw.macrocycle),mesocycle:text(raw.mesocycle),objective:text(raw.objective,500),
  weeks:Array.from({length:count},(_,i)=>{
   const w=raw.weeks?.[i]||{};
   const days=[...new Set((Array.isArray(w.sessionDays)?w.sessionDays:[]).map(Number).filter(x=>Number.isInteger(x)&&x>=0&&x<7))].sort((a,b)=>a-b);
   return {label:text(w.label)||"Microciclo "+(i+1),phase:text(w.phase)||"Planejamento",objective:text(w.objective,500),recover:!!w.recover,
    volumeSets:egPerfOptionalNum(w.volumeSets,0,1000,"Séries planejadas"),volumeKg:egPerfOptionalNum(w.volumeKg,0,10000000,"Volume planejado"),intensityPct:egPerfOptionalNum(w.intensityPct,0,120,"Intensidade relativa"),frequency:egPerfOptionalNum(w.frequency,0,30,"Frequência"),rir:egPerfOptionalNum(w.rir,0,10,"RIR"),progressionKg:egPerfOptionalNum(w.progressionKg,-1000,1000,"Progressão"),sessionDays:days};
  })};
}
function EgPerfCyclePlanEditor({value={},weeks,onChange}){
 const count=Math.max(1,Math.min(52,Number(weeks)||1)),[index,setIndex]=X9.useState(0),i=Math.min(index,count-1);
 const current=value.weeks?.[i]||{},names=["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"];
 const change=(k,v)=>onChange({...value,[k]:v});
 const changeWeek=(k,v)=>{const rows=Array.from({length:count},(_,j)=>value.weeks?.[j]||{});rows[i]={...rows[i],[k]:v};change("weeks",rows);};
 const move=delta=>{const j=i+delta;if(j<0||j>=count)return;const rows=Array.from({length:count},(_,k)=>value.weeks?.[k]||{});[rows[i],rows[j]]=[rows[j],rows[i]];change("weeks",rows);setIndex(j);};
 return Z9.jsxs("details",{className:"eg-card eg-perf-capture",children:[
  Z9.jsx("summary",{children:"Planejamento profissional · macro, meso e microciclos"}),
  Z9.jsx("p",{className:"eg-muted",children:"Planejamento editável. As metas não modificam sessões concluídas, nem prescrevem progressões automáticas."}),
  Z9.jsxs("div",{className:"eg-grid-2",children:[
   Z9.jsxs("label",{className:"eg-field",children:["Modelo de periodização",Z9.jsx("select",{className:"eg-select",value:value.model||"custom",onChange:e=>change("model",e.target.value),children:EG_PERF_PERIOD_MODELS.map(([k,l])=>Z9.jsx("option",{value:k,children:l},k))})]}),
   ...[["macrocycle","Macrociclo"],["mesocycle","Mesociclo"],["objective","Objetivo geral"]].map(([k,l])=>Z9.jsxs("label",{className:"eg-field",children:[l,Z9.jsx("input",{className:"eg-input",maxLength:240,value:value[k]||"",onChange:e=>change(k,e.target.value)})]},k))
  ]}),
  Z9.jsxs("div",{className:"eg-pro-actions",children:[Z9.jsxs("label",{children:["Semana / microciclo",Z9.jsx("select",{className:"eg-select",value:i,onChange:e=>setIndex(Number(e.target.value)),children:Array.from({length:count},(_,j)=>Z9.jsx("option",{value:j,children:"Semana "+(j+1)},j))})]}),Z9.jsx("button",{type:"button",className:"eg-btn",disabled:i===0,onClick:()=>move(-1),children:"Mover semana anterior"}),Z9.jsx("button",{type:"button",className:"eg-btn",disabled:i===count-1,onClick:()=>move(1),children:"Mover semana seguinte"})]}),
  Z9.jsxs("div",{className:"eg-grid-2",children:[
    ...[["label","Nome do microciclo"],["phase","Objetivo da fase"],["objective","Observações da semana"]].map(([k,l])=>Z9.jsxs("label",{className:"eg-field",children:[l,Z9.jsx("input",{className:"eg-input",maxLength:240,value:current[k]||"",onChange:e=>changeWeek(k,e.target.value)})]},k)),
    ...[["volumeSets","Séries efetivas planejadas",0,1000,1],["volumeKg","Volume planejado (kg)",0,10000000,.1],["intensityPct","Intensidade (% 1RM, se aplicável)",0,120,.5],["frequency","Sessões planejadas",0,30,1],["rir","RIR alvo",0,10,.5],["progressionKg","Progressão prevista (kg)",-1000,1000,.5]].map(([k,l,min,max,step])=>Z9.jsxs("label",{className:"eg-field",children:[l,Z9.jsx("input",{className:"eg-input",type:"number",min,max,step,value:current[k]??"",onChange:e=>changeWeek(k,e.target.value)})]},k))
  ]}),
  Z9.jsxs("label",{children:[Z9.jsx("input",{type:"checkbox",checked:!!current.recover,onChange:e=>changeWeek("recover",e.target.checked)})," Semana de recuperação / deload"]}),
  Z9.jsx("p",{className:"eg-muted",children:"Dias de sessão planejados (posição 1–7 a partir do início deste microciclo, não dias fixos da semana):"}),
  Z9.jsx("div",{className:"eg-pro-actions",children:names.map((_,j)=>Z9.jsxs("label",{className:"eg-btn eg-btn-sm",children:[Z9.jsx("input",{type:"checkbox",checked:current.sessionDays?.includes(j)||false,onChange:e=>changeWeek("sessionDays",e.target.checked?[...(current.sessionDays||[]),j]:(current.sessionDays||[]).filter(x=>x!==j))}),"Dia "+(j+1)]},j))})
 ]});
}
function egPerfCycleWeeks(cycle,sessions){
 if(!cycle.periodPlan||!egProValidCivilDate(cycle.startDate))return [];
 return cycle.periodPlan.weeks.map((w,i)=>{
  const start=egProShiftCivilDate(cycle.startDate,i*7),end=egProShiftCivilDate(start,6);
  const own=sessions.filter(s=>s.studentId===cycle.studentId&&egPerfValidSession(s)&&s.date>=start&&s.date<=end);
  const actual=egProComputeEvolutionMetrics(own,{fromDate:start,toDate:end});
  return {...w,start,end,sessions:own.length,actualKg:actual.totalStrengthVolKg,actualSets:actual.totalWorkingSets,dates:(w.sessionDays||[]).map(d=>egProShiftCivilDate(start,d))};
 });
}
function EgPerfCycleTimeline({cycle,sessions=[]}){
 const rows=egPerfCycleWeeks(cycle,sessions);if(!rows.length)return null;
 return Z9.jsxs("details",{className:"eg-perf-capture",children:[
  Z9.jsx("summary",{children:"Linha do tempo · "+(EG_PERF_PERIOD_MODELS.find(x=>x[0]===cycle.periodPlan.model)?.[1]||"Personalizada")}),
  Z9.jsx("p",{children:[cycle.periodPlan.macrocycle,cycle.periodPlan.mesocycle,cycle.periodPlan.objective].filter(Boolean).join(" · ")||"Sem objetivo informado"}),
  Z9.jsx("ol",{className:"eg-perf-timeline",children:rows.map((w,i)=>Z9.jsxs("li",{children:[
   Z9.jsx("strong",{children:w.label+(w.recover?" · Recuperação/deload":"")}),
   Z9.jsx("p",{children:egProFmtDateBr(w.start)+" a "+egProFmtDateBr(w.end)+" · "+w.phase}),
   Z9.jsx("p",{children:"Sessões "+egProNumberBr(w.sessions,0)+" / "+egProNumberBr(w.frequency,0)+" · Séries "+egProNumberBr(w.actualSets,0)+" / "+egProNumberBr(w.volumeSets,0)+" · Volume "+egProNumberBr(w.actualKg)+" / "+egProNumberBr(w.volumeKg)+" kg"}),
   w.dates.length>0&&Z9.jsx("p",{children:"Calendário planejado: "+w.dates.map(egProFmtDateBr).join(", ")}),
   w.objective&&Z9.jsx("p",{className:"eg-muted",children:w.objective})
  ]},i))}),
  Z9.jsx("small",{className:"eg-muted",children:"Realizado / meta informada. Datas futuras não representam falta. Alterações preservam as versões anteriores."})
 ]});
}

/* R226 — Performance individual. Gráficos filtrados por identidade e recorte,
 * com dados ausentes explícitos e expansão progressiva. */
function egPerfPlotBuckets(points,keys=["value"],max=100){
 if(points.length<=max)return points;
 const width=Math.ceil(points.length/max),result=[];
 for(let i=0;i<points.length;i+=width){
  const slice=points.slice(i,i+width),row={label:slice[0].label+" a "+slice.at(-1).label};
  for(const k of keys){const vals=slice.filter(x=>x[k]!=null&&Number.isFinite(x[k]));row[k]=vals.length?vals.reduce((n,x)=>n+x[k],0)/vals.length:null;row[k+"Count"]=vals.length;row.bucketCount=slice.length;}
  result.push(row);
 }
 return result;
}
function EgPerfComparisonChart({title,unit,labels,points}){
 const original=points.length;points=egPerfPlotBuckets(points,["a","b"]);
 const known=points.flatMap(p=>[p.a,p.b]).filter(x=>x!=null&&Number.isFinite(x));
 if(!known.length)return Z9.jsxs("section",{className:"eg-perf-chart",children:[Z9.jsx("h3",{children:title}),Z9.jsx("p",{className:"eg-muted",children:"Sem pares comparáveis no período."})]});
 const max=Math.max(1,...known),n=points.length,left=36,right=348,top=14,bottom=126;
 const pos=i=>left+(n===1?(right-left)/2:i*(right-left)/(n-1)),y=v=>bottom-Math.max(0,v)/max*(bottom-top);
 const lines=key=>{const groups=[];let current=[];points.forEach((p,i)=>{if(p[key]==null){if(current.length)groups.push(current);current=[];}else current.push([pos(i),y(p[key])]);});if(current.length)groups.push(current);return groups;};
 const colors=["var(--eg-chart-1, var(--acc))","var(--eg-chart-2, #38bdf8)"];
 const gid="eg-cmp-"+String(title).replace(/[^a-z0-9]/gi,"").slice(0,12);
 const areaPath=g=>g.length>1?`M ${g[0][0]},${bottom} L ${g.map(p=>p.join(",")).join(" L ")} L ${g[g.length-1][0]},${bottom} Z`:"";
 return Z9.jsxs("section",{className:"eg-perf-chart",children:[
  Z9.jsx("h3",{children:title}),
  Z9.jsxs("svg",{viewBox:"0 0 360 140",role:"img","aria-label":title,children:[
   Z9.jsxs("defs",{children:[
    Z9.jsxs("linearGradient",{id:gid+"-a",x1:"0",y1:"0",x2:"0",y2:"1",children:[Z9.jsx("stop",{offset:"0%",stopColor:colors[0],stopOpacity:.24}),Z9.jsx("stop",{offset:"100%",stopColor:colors[0],stopOpacity:0})]}),
    Z9.jsxs("linearGradient",{id:gid+"-b",x1:"0",y1:"0",x2:"0",y2:"1",children:[Z9.jsx("stop",{offset:"0%",stopColor:colors[1],stopOpacity:.18}),Z9.jsx("stop",{offset:"100%",stopColor:colors[1],stopOpacity:0})]})
   ]}),
   ...[0,0.5,1].map(f=>{const gy=bottom-f*(bottom-top);return Z9.jsxs("g",{children:[Z9.jsx("line",{x1:left,y1:gy,x2:right,y2:gy,stroke:"var(--eg-chart-grid, rgba(128,128,128,0.14))",strokeDasharray:f===0?undefined:"3 4",strokeWidth:1}),Z9.jsx("text",{x:left-6,y:gy+3,textAnchor:"end",fill:"var(--label-2)",fontSize:8.5,fontWeight:600,children:egProNumberBr(max*f,max>=10?0:1)})]},"grid-"+f);}),
   ...["a","b"].flatMap((k,i)=>[
    ...lines(k).map((g,j)=>g.length>1?Z9.jsx("path",{d:areaPath(g),fill:`url(#${gid}-${k})`},k+"-area-"+j):null),
    ...lines(k).map((g,j)=>Z9.jsx("polyline",{points:g.map(p=>p.join(",")).join(" "),stroke:colors[i],strokeWidth:2.3,strokeLinecap:"round",strokeLinejoin:"round",fill:"none"},k+j)),
    ...points.map((p,j)=>p[k]!=null?Z9.jsx("circle",{cx:pos(j),cy:y(p[k]),r:3.2,fill:colors[i],stroke:"var(--surface)",strokeWidth:1.4},k+"-p"+j):null)
   ])
  ]}),
  Z9.jsxs("div",{className:"eg-chart-legend",children:[
   Z9.jsxs("span",{className:"eg-chart-legend-item",children:[Z9.jsx("span",{className:"eg-chart-dot",style:{background:colors[0]}}),labels[0]]}),
   Z9.jsxs("span",{className:"eg-chart-legend-item",children:[Z9.jsx("span",{className:"eg-chart-dot",style:{background:colors[1]}}),labels[1]]}),
   Z9.jsx("span",{children:"Máx. "+egProNumberBr(max)+" "+unit})
  ]}),
  original>points.length&&Z9.jsx("p",{className:"eg-muted",children:"Médias dos valores informados por bloco de datas; lacunas sem observações não são zero."}),
  Z9.jsxs("details",{children:[Z9.jsx("summary",{children:"Valores comparativos"}),Z9.jsx("ul",{children:points.map((p,i)=>Z9.jsx("li",{children:p.label+": "+egPerfValue(p.a,unit)+" / "+egPerfValue(p.b,unit)},i))})]})
 ]});
}
function EgPerfChart({title,points,unit=""}){
 const original=points.length;points=egPerfPlotBuckets(points);
 const clean=points.filter(x=>x.value!=null&&Number.isFinite(x.value));
 if(!clean.length)return Z9.jsxs("section",{className:"eg-perf-chart",children:[Z9.jsx("h3",{children:title}),Z9.jsx("p",{className:"eg-muted",children:"Dados insuficientes para este gráfico."})]});
 const max=Math.max(1,...clean.map(x=>Math.abs(x.value))),n=points.length,left=36,right=348,top=14,bottom=126;
 const pos=i=>left+(n===1?(right-left)/2:i*(right-left)/(n-1)),y=v=>bottom-Math.max(0,v)/max*(bottom-top);
 const color="var(--eg-chart-1, var(--acc))";
 const gid="eg-line-"+String(title).replace(/[^a-z0-9]/gi,"").slice(0,12);
 // Segmentos separados: o gráfico não interpola dias desconhecidos.
 let groups=[],part=[];points.forEach((x,i)=>{if(x.value==null||!Number.isFinite(x.value)){if(part.length)groups.push(part);part=[];}else part.push([pos(i),y(x.value)]);});if(part.length)groups.push(part);
 const areaPath=g=>g.length>1?`M ${g[0][0]},${bottom} L ${g.map(p=>p.join(",")).join(" L ")} L ${g[g.length-1][0]},${bottom} Z`:"";
 return Z9.jsxs("section",{className:"eg-perf-chart",children:[
  Z9.jsx("h3",{children:title}),
  Z9.jsxs("svg",{viewBox:"0 0 360 140",role:"img","aria-label":title+" · "+clean.length+" de "+n+" pontos com dados",children:[
   Z9.jsx("defs",{children:Z9.jsxs("linearGradient",{id:gid,x1:"0",y1:"0",x2:"0",y2:"1",children:[Z9.jsx("stop",{offset:"0%",stopColor:color,stopOpacity:.28}),Z9.jsx("stop",{offset:"100%",stopColor:color,stopOpacity:0})]})}),
   ...[0,0.5,1].map(f=>{const gy=bottom-f*(bottom-top);return Z9.jsxs("g",{children:[Z9.jsx("line",{x1:left,y1:gy,x2:right,y2:gy,stroke:"var(--eg-chart-grid, rgba(128,128,128,0.14))",strokeDasharray:f===0?undefined:"3 4",strokeWidth:1}),Z9.jsx("text",{x:left-6,y:gy+3,textAnchor:"end",fill:"var(--label-2)",fontSize:8.5,fontWeight:600,children:egProNumberBr(max*f,max>=10?0:1)})]},"grid-"+f);}),
   ...groups.map((g,i)=>g.length>1?Z9.jsx("path",{d:areaPath(g),fill:`url(#${gid})`},"area-"+i):null),
   ...groups.map((g,i)=>Z9.jsx("polyline",{points:g.map(x=>x.join(",")).join(" "),fill:"none",stroke:color,strokeWidth:2.4,strokeLinecap:"round",strokeLinejoin:"round"},i)),
   ...points.map((p,i)=>p.value!=null&&Number.isFinite(p.value)?Z9.jsx("circle",{cx:pos(i),cy:y(p.value),r:3.3,fill:color,stroke:"var(--surface)",strokeWidth:1.5},i):null)
  ]}),
  Z9.jsxs("div",{className:"eg-chart-legend",children:[
   Z9.jsxs("span",{className:"eg-chart-legend-item",children:[Z9.jsx("span",{className:"eg-chart-dot",style:{background:color}}),"Máx. "+egProNumberBr(max)+" "+unit]}),
   Z9.jsx("span",{children:clean.length+"/"+n+" pontos informados"+(original>n?" · Médias por bloco":"")})
  ]}),
  Z9.jsxs("details",{children:[Z9.jsx("summary",{children:"Valores do gráfico"}),Z9.jsx("ul",{children:points.map((p,i)=>Z9.jsx("li",{children:p.label+": "+(p.value==null?"Sem dados":egProNumberBr(p.value)+" "+unit)},i))})]})
 ]});
}
const egPerfValue=(value,unit="",digits=1)=>value==null?"Sem dados":egProNumberBr(value,digits)+(unit?" "+unit:"");
function EgPerfPanel({student,meta={}}){
 const id=student.id,[data,setData]=X9.useState(null),[error,setError]=X9.useState(""),[tab,setTab]=X9.useState("summary"),[filter,setFilter]=X9.useState("30"),[range,setRange]=X9.useState(()=>egProCalendarWindow(30)),[from,setFrom]=X9.useState(range.fromDate),[to,setTo]=X9.useState(range.toDate),[note,setNote]=X9.useState(""),[periodMsg,setPeriodMsg]=X9.useState("");
 X9.useEffect(()=>{let live=true;const load=()=>Promise.all([egProReadHistory(id),egProGetByStudent("feedbacks",id),egProGetByStudent("checkins",id),egProGetByStudent("agenda",id),egProGetByStudent("cycles",id)]).then(([sessions,feedbacks,checkins,agenda,cycles])=>{if(live){setData({sessions,feedbacks,checkins,agenda,cycles});setError("");}}).catch(e=>{if(live)setError("Não foi possível consultar a performance: "+e.message);});load();const off=egProOnSync(load);return()=>{live=false;off();};},[id]);
 const choose=value=>{setPeriodMsg("");if(value==="custom"){setFilter(value);return;}const cycle=data?.cycles.find(c=>c.id===value);if(cycle){if(!egProValidCivilDate(cycle.startDate)||!egProValidCivilDate(cycle.endDate)||cycle.startDate>egProLocalDateIso()){setPeriodMsg("Ciclo futuro ou com datas inválidas: período anterior preservado.");return;}setFilter(value);const end=cycle.endDate<egProLocalDateIso()?cycle.endDate:egProLocalDateIso();setRange({fromDate:cycle.startDate,toDate:end});setFrom(cycle.startDate);setTo(end);}else{setFilter(value);const next=egProCalendarWindow(Number(value));setRange(next);setFrom(next.fromDate);setTo(next.toDate);}};
 const apply=()=>{if(!egProValidCivilDate(from)||!egProValidCivilDate(to)||from>to||to>egProLocalDateIso()||(Date.parse(to)-Date.parse(from))/86400000>3660){setPeriodMsg("Informe período civil válido, sem datas futuras (máx. 3.660 dias).");return;}setRange({fromDate:from,toDate:to});setPeriodMsg("");};
 const m=X9.useMemo(()=>data?egPerfMetrics(id,data.sessions,data.feedbacks,data.checkins,data.agenda,range.fromDate,range.toDate):null,[id,data,range]);
 if(error||!m)return Z9.jsx("p",{role:error?"alert":"status",children:error||"Carregando performance…"});
 const a=m.advanced,ext=m.external;const point=(date,value)=>({label:egProFmtDateBr(date),value});
 const ready=m.readiness,latest=ready.at(-1),active=egProStudentStatus(student,meta)==="ativo";
 const list=(pairs)=>Z9.jsx("dl",{className:"eg-perf-kpis",children:pairs.map(([k,v])=>Z9.jsxs("div",{children:[Z9.jsx("dt",{children:k}),Z9.jsx("dd",{children:v})]},k))});
 return Z9.jsxs("section",{className:"eg-card eg-perf-panel","aria-label":"Performance individual",children:[
  Z9.jsx("h2",{children:"Performance · "+student.name}),
  Z9.jsxs("div",{className:"eg-pro-actions",children:[
   Z9.jsxs("label",{className:"eg-field",children:["Período de performance",Z9.jsx("select",{className:"eg-select",value:filter,onChange:e=>choose(e.target.value),children:[...[7,14,30,60,90].map(n=>Z9.jsx("option",{value:String(n),children:n+" dias"},n)),Z9.jsx("option",{value:"custom",children:"Personalizado"}),...(data.cycles||[]).filter(c=>!c.archived).map(c=>Z9.jsx("option",{value:c.id,children:"Ciclo: "+c.name},c.id))]})]}),
   Z9.jsx("button",{className:"eg-btn eg-btn-primary",onClick:()=>egProOpenPdfReport("performance",{student,meta,metrics:m,cycles:data.cycles,sessionData:data.sessions,note,forceNative:true}),children:"PDF Performance"})
  ]}),
  filter==="custom"&&Z9.jsxs("div",{className:"eg-grid-2",children:[Z9.jsxs("label",{className:"eg-field",children:["Início",Z9.jsx("input",{type:"date",className:"eg-input",value:from,onChange:e=>setFrom(e.target.value)})]}),Z9.jsxs("label",{className:"eg-field",children:["Fim",Z9.jsx("input",{type:"date",className:"eg-input",value:to,onChange:e=>setTo(e.target.value)})]}),Z9.jsx("button",{className:"eg-btn",onClick:apply,children:"Aplicar período de performance"})]}),
  periodMsg&&Z9.jsx("p",{role:"alert",children:periodMsg}),
  Z9.jsx("p",{className:"eg-muted",children:egProFmtDateBr(m.from)+" a "+egProFmtDateBr(m.to)+" · indicadores descritivos; sem diagnóstico ou risco automático."}),
  Z9.jsx("div",{className:"eg-pro-actions",role:"group","aria-label":"Visões de performance",children:[["summary","Resumo"],["loads","Cargas"],["recovery","Recuperação"],["periodization","Periodização"]].map(([k,l])=>Z9.jsx("button",{type:"button",className:"eg-tab-btn","aria-pressed":tab===k,onClick:()=>setTab(k),children:l},k))}),
  tab==="summary"&&Z9.jsxs(Z9.Fragment,{children:[
   list([["Aderência",egProPctBr(m.adherence.adherencePct)],["Sessões",String(ext.sessionsCount)],["Frequência semanal",egPerfValue(ext.sessionsCount/(m.daily.length/7),"x/sem")],["Volume executado",egPerfValue(ext.totalStrengthVolKg,"kg")],["Séries efetivas",String(ext.totalWorkingSets)],["Carga interna no período",egPerfValue(m.periodLoad.total,"u.a.")],["Carga aguda (7d)",egPerfValue(a.acute,"u.a.")],["Carga crônica (28d/4)",egPerfValue(a.chronic,"u.a.")],["ACWR",egPerfValue(a.acwr,"",2)],["Monotonia",egPerfValue(a.monotony,"",2)],["Strain",egPerfValue(a.strain,"u.a.")],["Prontidão mais recente",egPerfValue(latest?.score,"/10")],["Recuperação percebida",egPerfValue(latest?.recovery,"/10")],["Recordes",String(ext.totalRecordsCount||0)]]),
   Z9.jsx("p",{className:"eg-muted",children:"Cobertura: "+a.acuteCoverage.knownDays+"/7 dias, "+a.chronicCoverage.knownDays+"/28 dias; "+m.periodLoad.withPse+"/"+m.periodLoad.sessions+" sessões com PSE. Descanso confirmado = 0; ausência = desconhecida."}),
   m.periodLoad.total===null&&m.periodLoad.withPse>0&&Z9.jsx("p",{children:"Carga registrada parcial: "+egPerfValue(m.periodLoad.knownSum,"u.a.")+" (não representa o total do período)."}),
   active&&Z9.jsx(EgPerfReadinessForm,{key:id,studentId:id}),
   Z9.jsx("p",{className:"eg-muted",children:"PSE de sessões anteriores: use Histórico do aluno. Os registros não alteram a ficha original."})
  ]}),
  tab==="loads"&&Z9.jsxs(Z9.Fragment,{children:[
   Z9.jsx(EgPerfChart,{title:"Carga interna diária",unit:"u.a.",points:m.daily.map(d=>point(d.date,d.load))}),
   Z9.jsx(EgPerfChart,{title:"Carga externa diária",unit:"kg",points:m.daily.map(d=>point(d.date,ext.daily[d.date]??(d.confirmedRest?0:null)))}),
   Z9.jsx(EgPerfComparisonChart,{title:"Carga aguda × crônica",unit:"u.a.",labels:["Aguda (7d)","Crônica (28d/4)"],points:m.trends.map(d=>({label:egProFmtDateBr(d.date),a:d.acute,b:d.chronic}))}),
   Z9.jsx(EgPerfComparisonChart,{title:"Volume planejado × realizado",unit:"kg",labels:["Planejado","Realizado (mesmas sessões)"],points:m.daily.map(d=>({label:egProFmtDateBr(d.date),a:ext.plannedDaily[d.date]??null,b:ext.executedMatchedDaily[d.date]??null}))}),
   list([["Planejado (sessões comparáveis)",egPerfValue(ext.plannedKg,"kg")],["Realizado nas mesmas sessões",egPerfValue(ext.executedMatchedKg,"kg")],["Cobertura de plano",ext.plannedCount+"/"+ext.plannedCoverage+" sessões"]]),
   Z9.jsx("h3",{children:"Volume por grupo muscular"}),list(Object.entries(ext.byMuscle).sort((a,b)=>b[1]-a[1]).map(([n,v])=>[n,egPerfValue(v,"kg")])),
   Z9.jsx("h3",{children:"Evolução de força e intensidade relativa retrospectiva"}),
   Z9.jsx("ul",{children:ext.exercises.slice(0,30).map((x,i)=>Z9.jsx("li",{children:x.name+": "+egPerfValue(x.firstWeightKg,"kg")+" → "+egPerfValue(x.lastWeightKg,"kg")+" · 1RM estimada "+egPerfValue(x.best1RM,"kg")+(x.best1RM>0&&!x.bodyweight&&!x.assisted&&!x.isometric?" · última carga ≈ "+egProNumberBr(100*x.lastWeightKg/x.best1RM)+"% da melhor estimativa no período":"")},i))})
  ]}),
  tab==="recovery"&&Z9.jsxs(Z9.Fragment,{children:[
   Z9.jsx(EgPerfChart,{title:"Prontidão (índice descritivo)",unit:"/10",points:ready.map(x=>point(x.date,x.score))}),
   Z9.jsx(EgPerfChart,{title:"Fadiga percebida",unit:"/10",points:ready.map(x=>point(x.date,x.fatigue))}),
   Z9.jsx(EgPerfChart,{title:"Horas de sono",unit:"h",points:ready.map(x=>point(x.date,x.sleepHours))}),
   list([["Prontidão últimos 7 dias",egPerfValue(m.recoverySummary.weekly.value,"/10")+" · "+m.recoverySummary.weekly.count+" registros"],["7 dias anteriores",egPerfValue(m.recoverySummary.priorWeekly.value,"/10")+" · "+m.recoverySummary.priorWeekly.count+" registros"],["Últimos 30 dias",egPerfValue(m.recoverySummary.monthly.value,"/10")+" · "+m.recoverySummary.monthly.count+" registros"],["30 dias anteriores",egPerfValue(m.recoverySummary.priorMonthly.value,"/10")+" · "+m.recoverySummary.priorMonthly.count+" registros"]]),
   Z9.jsx("p",{children:"Associação descritiva prontidão × percepção de desempenho: "+(m.recoverySummary.correlation==null?"dados insuficientes": "r = "+egProNumberBr(m.recoverySummary.correlation,2))+" · "+m.recoverySummary.pairs+" dias pareados. Não indica causalidade; mínimo de cinco pares e variação em ambas as medidas."}),
   Z9.jsx("p",{className:"eg-muted",children:"Índice = média dos sete itens (sono, disposição, motivação e recuperação; fadiga, estresse e dor invertidos). Só quando todos preenchidos. Não validado clinicamente. Medidas complementares não entram no índice; comparar somente em condições equivalentes."}),
   Z9.jsx("ul",{children:[...ready].reverse().slice(0,30).map(x=>Z9.jsxs("li",{children:[Z9.jsx("strong",{children:egProFmtDateBr(x.date)})," · prontidão "+egPerfValue(x.score,"/10")+" · sono "+egPerfValue(x.sleepHours,"h")+" · FC "+egPerfValue(x.restHeartRate,"bpm")+" · RMSSD "+egPerfValue(x.rmssdMs,"ms")+" · peso "+egPerfValue(x.bodyweightKg,"kg"),x.measurementContext&&Z9.jsx("p",{children:x.measurementContext}),x.notes&&Z9.jsx("p",{children:x.notes})]},x.id))})
  ]}),
  tab==="periodization"&&Z9.jsxs(Z9.Fragment,{children:[
   data.cycles.length?data.cycles.map(c=>Z9.jsx(EgPerfCycleTimeline,{cycle:c,sessions:data.sessions},c.id)):Z9.jsx("p",{children:"Nenhum ciclo cadastrado para este aluno."}),
   Z9.jsx(hr,{className:"eg-btn",to:"/programas",children:"Gerenciar programas e ciclos"})
  ]}),
  Z9.jsxs("label",{className:"eg-field",children:["Parecer técnico do PDF (opcional)",Z9.jsx("textarea",{className:"eg-textarea",value:note,maxLength:1000,onChange:e=>setNote(e.target.value)})]})
 ]});
}

/* R228 — Mesmo modelo de dados para prévia imprimível e PDF binário nativo. */
function egPerfReportModel(payload){
 if(!payload.student?.id||payload.metrics?.studentId!==payload.student.id)throw Error("Relatório de performance: identidade incompatível.");
 const m=payload.metrics,a=m.advanced,e=m.external,latest=m.readiness.at(-1),hide=Boolean(W6().pdfHideSensitive||W6().pdfPrivacyHideSensitive||W6().privacyHideSensitive);
 const fmt=egPerfValue,cycles=(payload.cycles||[]).filter(c=>c.studentId===payload.student.id&&c.startDate<=m.to&&c.endDate>=m.from);
 return {student:payload.student.name,period:egProFmtDateBr(m.from)+" a "+egProFmtDateBr(m.to),objective:hide?"Omitido conforme privacidade":String(payload.meta?.primaryGoal||payload.student.goals||"Não informado").slice(0,160),
  summary:[["Aderência",egProPctBr(m.adherence.adherencePct)],["Frequência semanal",fmt(e.sessionsCount/(m.daily.length/7),"x/sem")],["Sessões e séries efetivas",e.sessionsCount+" / "+e.totalWorkingSets],["Volume externo executado",fmt(e.totalStrengthVolKg,"kg")],["Carga interna no período",fmt(m.periodLoad.total,"u.a.")],["Duração registrada",fmt(e.executedDurationSec==null?null:e.executedDurationSec/60,"min")],["Carga aguda 7d",fmt(a.acute,"u.a.")],["Carga crônica 28d / 4",fmt(a.chronic,"u.a.")],["ACWR acoplada",fmt(a.acwr,"",2)],["Monotonia",fmt(a.monotony,"",2)],["Strain",fmt(a.strain,"u.a.")]],
  coverage:"Cobertura: "+a.acuteCoverage.knownDays+"/7 dias e "+a.chronicCoverage.knownDays+"/28 dias; "+m.periodLoad.withPse+"/"+m.periodLoad.sessions+" sessões com PSE. Dias sem dado não são repousos.",
  comparison:[["Planejado (snapshots)",fmt(e.plannedKg,"kg")],["Realizado nas mesmas sessões",fmt(e.executedMatchedKg,"kg")],["Cobertura de plano",e.plannedCount+"/"+e.plannedCoverage],["Recordes",String(e.totalRecordsCount||0)]],
  cycles:cycles.slice(0,4).map(c=>String(c.name).slice(0,80)+" · "+(EG_PERF_PERIOD_MODELS.find(x=>x[0]===c.periodPlan?.model)?.[1]||c.phase||"Planejamento")+" · "+egProFmtDateBr(c.startDate)+" a "+egProFmtDateBr(c.endDate)),
  muscle:Object.entries(e.byMuscle).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>[k,fmt(v,"kg")]),
  strength:e.exercises.slice(0,6).map(x=>[String(x.name).slice(0,75),fmt(x.firstWeightKg,"kg")+" → "+fmt(x.lastWeightKg,"kg")]),
  ready:[["Prontidão",fmt(latest?.score,"/10")],["Sono",fmt(latest?.sleepHours,"h")],["Fadiga",fmt(latest?.fatigue,"/10")],["Recuperação",fmt(latest?.recovery,"/10")],["FC repouso",fmt(latest?.restHeartRate,"bpm")],["RMSSD",fmt(latest?.rmssdMs,"ms")],["Peso corporal",fmt(latest?.bodyweightKg,"kg")]],
  charts:[{title:"Carga interna (u.a.)",values:m.daily.map(d=>({label:egProFmtShortDateBr(d.date),value:d.load}))},{title:"Volume de carga (kg)",values:m.daily.map(d=>({label:egProFmtShortDateBr(d.date),value:e.daily[d.date]??(d.confirmedRest?0:null)}))},{title:"Prontidão (/10)",values:m.readiness.map(d=>({label:egProFmtShortDateBr(d.date),value:d.score}))}],
  note:hide?"Observações sensíveis omitidas.":String(payload.note||"Nenhum parecer registrado.").slice(0,850),context:hide?"":String(latest?.measurementContext||"").slice(0,180),observations:hide?"":String(latest?.notes||"").slice(0,180),
  limits:"PSE global × duração confirmada em minutos. ACWR acoplada: 7d / média semanal de 28d; monotonia usa DP populacional, strain = carga semanal × monotonia. Ausência ou denominador/DP zero torna o índice indefinido. Prontidão é autorrelato descritivo, não validada clinicamente. Não diagnostica overtraining, não prevê lesões nem prescreve treino. FC/HRV/peso só comparáveis em condições equivalentes. Volume externo exclui assistência, isometria e cardio; carga adicional em peso corporal não representa massa corporal total."
 };
}
function egPerfReportHtml(payload){
 const r=egPerfReportModel(payload),cfg=W6(),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const table=a=>"<table>"+a.map(([k,v])=>"<tr><th>"+esc(k)+"</th><td>"+esc(v)+"</td></tr>").join("")+"</table>";
 const chart=c=>{const points=c.values.filter(x=>x.value!=null&&Number.isFinite(x.value)),max=Math.max(1,...points.map(x=>x.value)),n=c.values.length;return "<h3>"+esc(c.title)+"</h3>"+(!points.length?"<p>Dados insuficientes.</p>":'<svg viewBox="0 0 320 75" width="100%" height="75" role="img" aria-label="'+esc(c.title)+'"><path d="M5 5V68H315" fill="none" stroke="#94a3b8"/>'+c.values.map((x,i)=>x.value==null?"":'<rect x="'+(5+i*310/n)+'" y="'+(68-60*x.value/max)+'" width="'+Math.max(.5,310/n-1)+'" height="'+(60*x.value/max)+'" fill="#65a30d"/>').join("")+"</svg><p>"+points.length+"/"+n+" dias/pontos · máximo "+esc(egProNumberBr(Math.max(...points.map(x=>x.value))))+"</p>");};
 const page=(n,title,body)=>'<section class="perf-sheet"><header><b>EVOLUGYM PROFESSIONAL 2.0</b><h1>Relatório de Performance e Controle de Carga</h1><p>'+esc(r.student)+" · "+esc(r.period)+'</p><small>'+esc([cfg.trainer,cfg.cref,cfg.place].filter(Boolean).join(" · ")||"Profissional não informado")+'</small></header><h2>'+esc(title)+'</h2>'+body+'<footer>EvoluGym '+esc(k)+' · Página '+n+' de 3</footer></section>';
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Performance</title><style>@page{size:A4;margin:12mm}body{font:12px system-ui;color:#111827;background:white;margin:0}header{border-top:3px solid #65a30d;border-bottom:1px solid #d1d5db;padding:10px 0}h1{font-size:17px}h2{font-size:15px}h3{font-size:12px}p{margin:5px 0;line-height:1.4}table{border-collapse:collapse;width:100%}th,td{padding:5px;text-align:left;border-bottom:1px solid #e5e7eb}th{width:60%;font-weight:500}td{font-weight:bold}footer{border-top:1px solid #ddd;padding:6px 0;margin-top:8px;font-size:10px}.perf-sheet{break-after:page;padding:8px;max-width:186mm;margin:auto}.perf-sheet:last-child{break-after:auto}</style></head><body>'+page(1,"Resumo, carga interna e cobertura","<p>Objetivo: "+esc(r.objective)+"</p>"+table(r.summary)+"<p>"+esc(r.coverage)+"</p>"+chart(r.charts[0]))+page(2,"Volume, desempenho e periodização",table(r.comparison)+chart(r.charts[1])+"<h3>Ciclos</h3><p>"+esc(r.cycles.join(" | ")||"Sem ciclo no período")+"</p><h3>Distribuição de volume (principais grupos)</h3>"+table(r.muscle.slice(0,6))+"<h3>Progressão por exercício</h3>"+table(r.strength.slice(0,4)))+page(3,"Prontidão, recuperação e parecer",table(r.ready)+chart(r.charts[2])+"<p>"+esc(r.context)+" "+esc(r.observations)+"</p><h3>Parecer técnico</h3><p>"+esc(r.note)+"</p><h3>Limitações</h3><p>"+esc(r.limits)+"</p>")+'</body></html>';
}

/** R229 — Dados fictícios derivados do histórico existente, sem tocar alunos reais,
 * sem sobrescrever PSE ou prontidão já editadas. IDs determinísticos para recarga. */
function egPerfDemoExtras(stores,ids){
 const out={feedbacks:[],checkins:[],cycles:[]};
 for(const id of ids){
  const pi=EG_DEMO_PROFILES.findIndex(p=>p.id===id);if(pi<0)continue;
  const profile=EG_DEMO_PROFILES[pi],meta=stores.student_meta.find(m=>m.id===id);
  if(!egProIsDemoStudent(id,meta))continue;
  const sessions=stores.sessions.filter(s=>s.studentId===id&&egPerfValidSession(s)&&String(s.notes||"").startsWith("Sessão demonstrativa")).sort((a,b)=>a.date.localeCompare(b.date));
  if(!sessions.length)continue;
  const start=egProValidCivilDate(meta.startDate)?meta.startDate:sessions[0].date,end=egProShiftCivilDate(start,29);
  const existingPse=new Set(stores.feedbacks.filter(f=>f.kind===EG_PERF_PSE).map(f=>f.sessionId));
  const existingChecks=new Set(stores.checkins.map(c=>c.id)),sessionDates=new Set(stores.sessions.filter(s=>s.studentId===id&&egPerfValidSession(s)).map(s=>s.date));
  sessions.forEach((s,i)=>{
   if(existingPse.has(s.id)||!Number.isFinite(s.durationSec)||s.durationSec<=0)return;
   const value=Math.min(9,5+pi+(i*3+pi)%4),stamp=new Date(Date.parse(s.finishedAt||s.date+"T18:00:00Z")+1800000).toISOString();
   out.feedbacks.push({id:"pse:"+s.id,kind:EG_PERF_PSE,studentId:id,sessionId:s.id,date:s.date,pse:value,durationSec:s.durationSec,performance:7+(i+pi)%3,notes:"Registro fictício pós-treino para testes.",recordedAt:stamp,firstRecordedAt:stamp,updatedAt:stamp,demoDataset:EG_DEMO_TAG});
  });
  for(let i=0;i<30;i++){
   const date=egProShiftCivilDate(start,i),stamp=date+"T07:00:00.000Z",rest=!sessionDates.has(date);
   const checkId=EG_PERF_READY+":"+id+":"+date,restId=EG_PERF_REST+":"+id+":"+date;
   if(!existingChecks.has(checkId))out.checkins.push({id:checkId,kind:EG_PERF_READY,studentId:id,studentName:profile.name,date,sleepQuality:6+(i+pi)%4,sleepHours:6.5+(i*3+pi)%6/2,disposition:6+(i+2*pi)%4,fatigue:rest?2+(i%3):3+(i+pi)%5,stress:2+(i*2+pi)%5,soreness:rest?1+i%3:2+(i+pi)%4,motivation:7+(i+pi)%3,recovery:rest?8:6+(i*2+pi)%4,restHeartRate:null,rmssdMs:null,bodyweightKg:null,notes:"Prontidão fictícia para teste.",measurementContext:"",recordedAt:stamp,updatedAt:stamp,demoDataset:EG_DEMO_TAG});
   if(rest&&!existingChecks.has(restId))out.checkins.push({id:restId,kind:EG_PERF_REST,studentId:id,date,notes:"Dia sem treinamento confirmado no cenário fictício.",recordedAt:date+"T20:00:00Z",updatedAt:date+"T20:00:00Z",demoDataset:EG_DEMO_TAG});
  }
  const cycleId="demo-r230-cycle:"+id;
  if(!stores.cycles.some(c=>c.id===cycleId)){
   const prog=stores.programs.find(p=>p.demoOwner===id&&p.demoDataset===EG_DEMO_TAG),weeks=5;
   const plan=egPerfCyclePlan({model:["linear","weekly","blocks"][pi],macrocycle:"Hipertrofia demonstrativa",mesocycle:"Primeiro ciclo · 5 semanas",objective:"Acompanhar progressão, recuperação e aderência em dados fictícios.",weeks:Array.from({length:weeks},(_,i)=>({label:"Microciclo "+(i+1),phase:i===4?"Recuperação":"Acumulação",recover:i===4,frequency:profile.week.length,volumeSets:profile.week.length*21,rir:i===4?4:2,progressionKg:i===4?0:pi+1,sessionDays:Array.from({length:7},(_,d)=>d).filter(d=>profile.week.includes(new Date(egProShiftCivilDate(start,i*7+d)+"T12:00:00Z").getUTCDay()))}))},weeks);
   out.cycles.push({id:cycleId,studentId:id,programId:prog?.id||null,programName:prog?.name||null,name:"Ciclo demonstrativo · "+profile.name,phase:"Acumulação",weeks,startDate:start,endDate:egProShiftCivilDate(start,weeks*7-1),version:1,history:[],incrementKg:pi+1,suggestion:"Planejamento demonstrativo; nenhuma alteração automática.",suggestionApproved:false,archived:false,periodPlan:plan,createdAt:start+"T12:00:00Z",updatedAt:end+"T12:00:00Z",demoDataset:EG_DEMO_TAG});
  }
 }
 return out;
}

// R243 — integração seletiva do Trainer R138 (mesma licença AGPL-3.0).
// Os modelos abaixo adaptam a semântica de séries ao esquema histórico do Professional.
// Não importam IDs, alunos ou cargas absolutas de outro aluno.
function egR243SeriesKind(ex) {
  return ex.block==="cardiovascular"||ex.mode==="cardio"?"cardio":egProExerciseSemantics(ex).isometric?"tempo":"reps";
}

function egR243NormalizeProtocols(raw) {
  if(raw==null)return [];
  if(!Array.isArray(raw)||raw.length>50)throw Error("Modelos de séries inválidos (máximo 50).");
  const ids=new Set();
  const num=(v,min,max,optional=false,integer=false)=>{
    if(v==null||v===""){if(optional)return null;throw Error("Parâmetro de série obrigatório.");}
    const n=Number(v);if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw Error("Parâmetro de série fora dos limites.");
    return n;
  };
  return raw.map(p=>{
    if(!p||typeof p.id!=="string"||!/^serie_[\w-]{1,110}$/.test(p.id)||ids.has(p.id)||typeof p.name!=="string"||!p.name.trim()||p.name.length>80||!["reps","tempo","cardio"].includes(p.kind)||!Array.isArray(p.sets)||p.sets.length<1||p.sets.length>25)throw Error("Modelo de séries inválido.");
    ids.add(p.id);
    const sets=p.sets.map(s=>{
      if(!s||!["aquecimento","preparatoria","trabalho","topset","backoff","complementar","falha"].includes(s.type))throw Error("Tipo de série inválido.");
      const cadence=String(s.cadence??"");if(cadence&&(cadence.length>20||egProCalcTUT(cadence,1)===null))throw Error("Cadência inválida.");
      const set={type:s.type,rest:num(s.rest,0,900),cadence,rir:num(s.rir,0,10,true),rpe:num(s.rpe,1,10,true),notes:String(s.notes??"").slice(0,400)};
      if(p.kind==="reps"&&s.trackingMode==="time"){set.trackingMode="time";set.durationSec=num(s.durationSec,1,86400,false,true);}
      else if(p.kind==="reps"){
        const reps=String(s.reps??"").trim(),v=reps.split(/[-–]/).map(Number);
        if(!/^\d{1,3}(?:\s*[-–]\s*\d{1,3})?$/.test(reps)||v.some(n=>n<1||n>500)||v.length===2&&v[1]<v[0])throw Error("Repetições inválidas.");
        set.reps=reps;
      }else{
        set.durationSec=num(s.durationSec,1,86400,false,true);
        if(p.kind==="cardio")set.distanceKm=num(s.distanceKm??0,0,1000);
      }
      if(s.referencePct!=null)set.referencePct=num(s.referencePct,0,100);
      return set;
    });
    return {id:p.id,name:p.name.trim(),kind:p.kind,sets};
  });
}
function egR243BuiltinProtocols(){
  const row=(type,reps,rest,rir,referencePct=null)=>({type,reps,rest,rir,cadence:"2-0-2-0",...(referencePct===null?{}:{referencePct})});
  const p=(id,name,sets)=>({id:"serie_"+id,name,kind:"reps",sets});
  return egR243NormalizeProtocols([
    p("warm3","Aquecimento + 3 séries",[row("aquecimento","12",45,null,50),row("trabalho","10",90,2),row("trabalho","10",90,2),row("trabalho","10",90,1)]),
    p("feeder3","Aquecimento + aproximação + 3 séries",[row("aquecimento","12",45,null,45),row("preparatoria","6",60,null,75),...Array.from({length:3},(_,i)=>row("trabalho","8-10",90,i===2?1:2))]),
    p("piramide","Pirâmide 12–10–8",[row("aquecimento","12",45,null,50),row("trabalho","12",75,2),row("trabalho","10",90,2),row("trabalho","8",120,1)]),
    p("topback","Top set + 2 back-off",[row("aquecimento","10",45,null,50),row("preparatoria","5",60,null,80),row("topset","6-8",150,1),row("backoff","10-12",90,2,85),row("backoff","10-12",90,2,85)]),
    p("prep_only","Somente preparação",[row("aquecimento","12",45,null,50),row("preparatoria","6",60,null,75)]),
    {id:"serie_tempo",name:"Isometria · 3 × 30 s",kind:"tempo",sets:Array.from({length:3},()=>({type:"trabalho",durationSec:30,rest:60}))}
  ]);
}
function egR243ProtocolCompatible(ex,p){
  return egR243SeriesKind(ex)===p.kind&&!egProGroupId(ex)&&!EG_PRO_INTRA_METHODS.includes(ex.method)&&(!p.sets?.some(s=>s.trackingMode==="time")||egR244CanMix(ex));
}
function egR243ApplyProtocol(ex,protocol){
  const p=egR243NormalizeProtocols([protocol])[0];
  if(!egR243ProtocolCompatible(ex,p))throw Error("Modelo incompatível com a modalidade ou método agrupado.");
  const working=ex.sets?.find(s=>!["aquecimento","preparatoria"].includes(s.type))||ex.sets?.[0]||{};
  const scale=(value,pct)=>value==null||value===""||!Number.isFinite(Number(value))?0:Math.round(Math.max(0,Math.min(1000,Number(value)*pct/100))*1000)/1000;
  return p.sets.map(row=>{
    const pct=row.referencePct??100;
    const result={type:row.type,rest:row.rest,cadence:row.cadence,rir:row.rir,rpe:row.rpe,notes:row.notes,weightKg:p.kind==="cardio"?0:scale(working.weightKg,pct)};
    if(ex.unilateral&&p.kind!=="cardio"){result.weightLeftKg=scale(working.weightLeftKg??working.weightKg,pct);result.weightRightKg=scale(working.weightRightKg??working.weightKg,pct);}
    if(p.kind==="reps"&&row.trackingMode==="time"){result.trackingMode="time";result.durationSec=row.durationSec;result.reps="";}else if(p.kind==="reps")result.reps=row.reps;else{result.reps="";result.durationSec=row.durationSec;if(p.kind==="cardio"){result.distanceKm=row.distanceKm;result.speedKmh=egProCardioSpeed(row.distanceKm,row.durationSec)??0;}}
    return result;
  });
}
function egR243ProtocolFromExercise(ex,name,id){
  if(!egR243ProtocolCompatible(ex,{kind:egR243SeriesKind(ex)}))throw Error("Use um exercício sem método agrupado para salvar um modelo.");
  const kind=egR243SeriesKind(ex);
  return egR243NormalizeProtocols([{id,name,kind,sets:(ex.sets||[]).map(s=>({type:s.type||"trabalho",trackingMode:s.trackingMode,reps:s.reps,rest:s.rest??90,cadence:s.cadence||"",rir:s.rir,rpe:s.rpe,durationSec:s.durationSec,distanceKm:s.distanceKm}))}])[0];
}
async function egR243UpdateCustomProtocols(transform){
  const run=async()=>{
    const previous=W6(),all=egR243NormalizeProtocols(previous.seriesProtocols);
    const next=egR243NormalizeProtocols(transform(all));
    const saved=G6({...previous,seriesProtocols:next});
    try{await egProPersistPreferences(saved);}catch(err){G6(previous);throw err;}
    window.dispatchEvent(new Event("eg-r243-protocols"));
    egR243MarkBackup("modelos");
    return next;
  };
  return navigator.locks?navigator.locks.request("eg-r243-protocols",run):run();
}
function EgR243ProtocolPanel({exercise,onApply}){
  const [selected,setSelected]=X9.useState(""),[custom,setCustom]=X9.useState(()=>W6().seriesProtocols||[]),[name,setName]=X9.useState(""),[message,setMessage]=X9.useState(""),[busy,setBusy]=X9.useState(false),[quick,setQuick]=X9.useState("");
  const refresh=()=>setCustom(W6().seriesProtocols||[]);
  X9.useEffect(()=>{window.addEventListener("eg-r243-protocols",refresh);return()=>window.removeEventListener("eg-r243-protocols",refresh);},[]);
  const list=[...egR243BuiltinProtocols(),...custom].filter(p=>egR243ProtocolCompatible(exercise,p));
  if(!egR243ProtocolCompatible(exercise,{kind:egR243SeriesKind(exercise)}))return null;
  const chosen=list.find(p=>p.id===selected);
  const change=async(remove)=>{
    setBusy(true);setMessage("");
    try{
      if(remove){if(!custom.some(p=>p.id===selected))throw Error("Selecione um modelo próprio.");if(!confirm("Remover este modelo reutilizável? As fichas aplicadas não serão alteradas."))return;await egR243UpdateCustomProtocols(all=>all.filter(p=>p.id!==selected));setSelected("");setMessage("Modelo removido.");}
      else{const p=egR243ProtocolFromExercise(exercise,name,"serie_"+egProUid("modelo"));await egR243UpdateCustomProtocols(all=>[...all,p]);setName("");setSelected(p.id);setMessage("Modelo salvo no armazenamento local.");}
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  };
  return Z9.jsxs("details",{className:"eg-r243-protocols",children:[
    Z9.jsx("summary",{children:"Modelos de séries"}),
    Z9.jsxs("div",{className:"eg-r243-protocol-fields",children:[
      Z9.jsxs("label",{className:"eg-field",children:["Modelo",Z9.jsxs("select",{className:"eg-select","aria-label":"Modelo de séries reutilizável",value:selected,onChange:e=>setSelected(e.target.value),children:[Z9.jsx("option",{value:"",children:"Escolher modelo"}),...list.map(p=>Z9.jsx("option",{value:p.id,children:p.name},p.id))]})]}),
      Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:!chosen||busy,onClick:()=>{try{if(!confirm("Substituir as séries deste exercício? Revise a carga antes de salvar."))return;onApply(egR243ApplyProtocol(exercise,chosen));setMessage("Modelo aplicado. Revise as cargas.");}catch(e){setMessage(e.message);}},children:"Aplicar modelo"}),
      Z9.jsxs("label",{className:"eg-field",children:["Salvar séries atuais",Z9.jsx("input",{className:"eg-input","aria-label":"Nome do modelo de séries",value:name,maxLength:80,onChange:e=>setName(e.target.value),placeholder:"Nome do modelo"})]}),
      Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:busy||!name.trim(),onClick:()=>change(false),children:"Salvar modelo"}),
      custom.some(p=>p.id===selected)&&Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm eg-btn-danger",disabled:busy,onClick:()=>change(true),children:"Excluir modelo"})
    ]}),
    egR243SeriesKind(exercise)==="reps"&&Z9.jsxs("div",{className:"eg-r243-protocol-fields",children:[
       Z9.jsxs("label",{className:"eg-field",children:["Entrada rápida",Z9.jsx("input",{className:"eg-input","aria-label":"Entrada rápida de séries",value:quick,onChange:e=>setQuick(e.target.value),placeholder:"3x8-12 30kg 90s RIR 2"})]}),
       Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:!quick.trim()||busy,onClick:()=>{try{const sets=egR243QuickSeries(quick,exercise);if(!confirm("Substituir as séries de trabalho e manter as preparatórias?"))return;onApply(sets);setQuick("");setMessage("Séries de trabalho preparadas; revise antes de salvar.");}catch(e){setMessage(e.message);}},children:"Montar séries"})
    ]}),
    Z9.jsx("small",{className:"eg-muted",children:"Modelos guardam parâmetros, não a carga absoluta de outro aluno. As cargas sugeridas partem do exercício atual."}),
    message&&Z9.jsx("p",{role:"status",className:"eg-muted",children:message})
  ]});
}
// PWA: as séries e alterações em andamento já possuem diário IndexedDB. Além disso,
// solicitar checkpoint integral local após alterações confirmadas quando habilitado.
// O marcador só desaparece após uma cópia validada; orçamento de retenção original.
const EG_R243_PENDING_BACKUP="eg_pro_pending_backup_r243";
let egR243BackupTimer=null;
function egR243MarkBackup(reason){
  try{
    if(egProRestoring||!W6().autoBackup)return;
    localStorage.setItem(EG_R243_PENDING_BACKUP,JSON.stringify({reason,token:egProUid("checkpoint"),at:Date.now()}));
    clearTimeout(egR243BackupTimer);
    egR243BackupTimer=setTimeout(()=>egProMaybeAutoBackup().catch(()=>{}),1000);
  }catch{}
}
function EgR243SeriesPlan({set:s}){
  return Z9.jsxs("div",{className:"eg-r243-set-plan",children:[
    Z9.jsx("span",{children:"Pausa "+(s.rest??90)+" s"}),
    s.cadence&&Z9.jsx("span",{children:"Cadência "+s.cadence}),
    s.rir!=null&&s.rir!==""&&Z9.jsx("span",{children:"RIR alvo "+s.rir}),
    s.rpe!=null&&s.rpe!==""&&Z9.jsx("span",{children:"RPE alvo "+s.rpe}),
    s.notes&&Z9.jsx("small",{children:s.notes})
  ]});
}
// Entrada rápida adaptada do parser R138: somente o exercício já selecionado,
// sem adivinhar nome de catálogo, método ou cargas. Texto inválido não altera a ficha.
function egR243QuickSeries(raw,ex){
  if(!egR243ProtocolCompatible(ex,{kind:"reps"}))throw Error("Entrada rápida disponível para exercícios comuns de repetições.");
  const match=String(raw??"").trim().match(/^(\d{1,2})\s*[x×]\s*(\d{1,3}(?:\s*[-–]\s*\d{1,3})?)(?:\s+(\d+(?:[.,]\d+)?)\s*kg)?(?:\s+(\d{1,3})\s*s)?(?:\s+RIR\s*(\d(?:[.,]\d)?|10))?$/i);
  if(!match)throw Error("Use o formato 3x8-12 30kg 90s RIR 2 (peso, pausa e RIR são opcionais).");
  const count=Number(match[1]),reps=match[2],kg=match[3]==null?null:Number(match[3].replace(",",".")),rest=match[4]==null?null:Number(match[4]),rir=match[5]==null?null:Number(match[5].replace(",","."));
  if(count<1||count>20||kg!==null&&kg>1000||rest!==null&&rest>900||rir!==null&&rir>10)throw Error("Parâmetro fora dos limites.");
  const working=ex.sets?.find(s=>!["aquecimento","preparatoria"].includes(s.type))||ex.sets?.[0]||{};
  const p={id:"serie_entrada",name:"Entrada rápida",kind:"reps",sets:Array.from({length:count},()=>({type:"trabalho",reps,rest:rest??working.rest??90,rir:rir??working.rir??null,cadence:working.cadence||""}))};
  // Preserva exatamente as séries preparatórias anteriores; texto só recria trabalho.
  const prep=(ex.sets||[]).filter(s=>["aquecimento","preparatoria"].includes(s.type)).map(s=>structuredClone(s));
  if(kg!==null&&ex.unilateral)throw Error("Para exercícios unilaterais, informe as cargas esquerda/direita no editor.");
  const generated=egR243ApplyProtocol(ex,p).map(s=>kg===null?s:{...s,weightKg:kg});
  return [...prep,...generated];
}
function egR243EquipmentIncrement(equipment,fallback){
  const eq=String(equipment||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  if(/peso.corporal|bodyweight/.test(eq))return 0;
  if(/halter|dumbbell|kettlebell/.test(eq))return 2;
  if(/barra|barbell|maquina|machine|polia|cabo|cable/.test(eq))return 2.5;
  return fallback;
}
// Volume direto/indireto do Trainer R138. Métrica de planejamento opcional,
// não altera volume de carga, registros históricos ou estimativa de hipertrofia.
function egR243MuscleVolume(doc,secondaryWeight=.5){
  const factor=[0,.25,.5,1].includes(Number(secondaryWeight))?Number(secondaryWeight):.5;
  const by=new Map();
  const key=label=>String(label||"Geral").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
  const add=(label,field,n)=>{
    const k=key(label);if(!k)return;
    const row=by.get(k)||{muscle:String(label||"Geral").trim(),direct:0,indirect:0};row[field]+=n;by.set(k,row);
  };
  for(const day of doc?.days||[])for(const ex of day.exercises||[]){
    if(ex.block==="cardiovascular"||ex.mode==="cardio")continue;
    const n=(ex.sets||[]).filter(s=>!["aquecimento","preparatoria"].includes(s.type)).length;
    if(!n)continue;
    add(ex.muscle,"direct",n);
    const seen=new Set([key(ex.muscle)]);
    for(const sm of Array.isArray(ex.secondaryMuscles)?ex.secondaryMuscles:[]){
      if(typeof sm!=="string"||!sm.trim()||seen.has(key(sm)))continue;seen.add(key(sm));add(sm,"indirect",n);
    }
  }
  return [...by.values()].map(x=>({...x,weighted:x.direct+x.indirect*factor})).sort((a,b)=>b.weighted-a.weighted||a.muscle.localeCompare(b.muscle,"pt-BR"));
}
function EgR243MuscleSummary({doc}){
  const [factor,setFactor]=X9.useState(.5),rows=egR243MuscleVolume(doc,factor);
  if(!rows.length)return null;
  const previous=doc.versions?.at(-1),prev=new Map(egR243MuscleVolume(previous,factor).map(x=>[x.muscle.toLowerCase(),x.weighted]));
  const fmt=n=>Number(n).toLocaleString("pt-BR",{maximumFractionDigits:2});
  return Z9.jsxs("details",{className:"eg-r243-protocols",children:[
    Z9.jsx("summary",{children:"Volume direto e indireto"}),
    Z9.jsxs("label",{className:"eg-field",children:["Peso das séries indiretas",Z9.jsx("select",{className:"eg-select",value:factor,onChange:e=>setFactor(Number(e.target.value)),children:[0,.25,.5,1].map(v=>Z9.jsx("option",{value:v,children:fmt(v)},v))})]}),
    Z9.jsx("small",{className:"eg-muted",children:"Estimativa de planejamento: diretas + indiretas × peso. Não equivale a volume de carga nem a séries efetivamente realizadas."}),
    Z9.jsx(EgR244MapPanel,{rows}),
    Z9.jsx("div",{className:"eg-r243-muscles",children:rows.map(row=>{
      const delta=row.weighted-(prev.get(row.muscle.toLowerCase())??0);
      return Z9.jsxs("div",{children:[Z9.jsx("strong",{children:row.muscle}),Z9.jsx("span",{children:row.direct+" D · "+row.indirect+" I"}),Z9.jsx("b",{children:fmt(row.weighted)}),previous&&Z9.jsx("small",{children:"vs. anterior: "+(delta>0?"+":"")+fmt(delta)})]},row.muscle);
    })})
  ]});
}

// R244: registro individual, mapas locais e arquivo incremental.
function egR244IsTimed(ex,set){return egProExerciseSemantics(ex).isometric||set?.trackingMode==="time";}
function egR244CanMix(ex){return ex.block!=="cardiovascular"&&ex.mode!=="cardio"&&!egProExerciseSemantics(ex).isometric&&!egProGroupId(ex)&&!EG_PRO_INTRA_METHODS.includes(ex.method)&&!["piramide_cresc","piramide_decr","dropset"].includes(ex.method);}
function egR244SetModePatch(mode,s,cfg={}){return mode==="time"?{trackingMode:"time",durationSec:Number(s.durationSec)>0?Number(s.durationSec):30,reps:"",cadence:""}:{trackingMode:"reps",durationSec:0,reps:String(s.reps||cfg.reps||10),cadence:s.cadence||cfg.cadence||"2-0-2-0"};}
function EgR244SetMode({exercise,set,onChange}){
 if(!egR244CanMix(exercise)&&set.trackingMode!=="time")return null;
 return Z9.jsxs("select",{className:"eg-select eg-r244-mode","aria-label":"Forma de registro da série",value:set.trackingMode==="time"?"time":"reps",onChange:e=>onChange(egR244SetModePatch(e.target.value,set,W6())),children:[Z9.jsx("option",{value:"reps",children:"Reps"}),Z9.jsx("option",{value:"time",disabled:!egR244CanMix(exercise),children:"Tempo (s)"})]});
}
function egR244BodyRegions(raw){
 const k=String(raw||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const groups=[[/peit|chest|pectoral/,"chest"],[/lombar|lower.back|erector/,"lower-back"],[/latissim|dorsal|\blats\b|costas|romboid|upper.back/,"upper-back"],[/ombro|deltoid|delts|shoulder/,"deltoids"],[/trapez|traps/,"trapezius"],[/tricep/,"triceps"],[/bicep|braquial|brachialis/,"biceps"],[/antebrac|forearm|punho|wrist/,"forearm"],[/obliqu/,"obliques"],[/abdomen|abdomin|core|\babs\b/,"abs"],[/quadricep|quad|anterior de coxa/,"quadriceps"],[/posterior.*coxa|isquiotib|hamstring/,"hamstring"],[/glute|abdutor|abductor/,"gluteal"],[/adutor|adductor/,"adductors"],[/panturr|calves|soleo|gastrocn/,"calves"],[/tibial|tibialis/,"tibialis"]];
 return groups.filter(([re])=>re.test(k)).slice(0,1).map(([,id])=>id);
}
function EgR244BodyMap({load={},figure="male",label="Mapa muscular"}){
 const views=EG_R244_BODY_PATHS[figure]||EG_R244_BODY_PATHS.male,peak=Math.max(1,...Object.values(load).filter(Number.isFinite));
 return Z9.jsx("div",{className:"eg-r244-body-map",role:"img","aria-label":label,children:["front","back"].map(side=>Z9.jsxs("div",{className:"eg-r244-body-view",children:[Z9.jsx("svg",{viewBox:views[side].vb,"aria-hidden":true,children:Object.entries(views[side].p).flatMap(([slug,paths])=>paths.map((d,i)=>Z9.jsx("path",{d,fill:load[slug]>0?(load[slug]/peak>=.75?"var(--eg-body-primary, var(--acc))":"var(--eg-body-secondary, var(--chart))"):"var(--eg-body-silhouette,#48525c)",stroke:"var(--bg-el,#171b20)",strokeWidth:1.1},slug+i)))}),Z9.jsx("small",{children:side==="front"?"Frente":"Costas"})]},side))});
}
function EgR244MapPanel({exercise,rows}){
 const [open,setOpen]=X9.useState(false),[figure,setFigure]=X9.useState("male"),load={};
 if(exercise){for(const label of exercise.secondaryMuscles||[])for(const k of egR244BodyRegions(label))load[k]=.5;for(const k of egR244BodyRegions(exercise.muscle))load[k]=1;}
 else for(const row of rows||[])for(const k of egR244BodyRegions(row.muscle))load[k]=(load[k]||0)+row.weighted;
 if(!Object.keys(load).length)return null;
 return Z9.jsxs("details",{className:"eg-r244-map-panel",onToggle:e=>setOpen(e.currentTarget.open),children:[Z9.jsx("summary",{children:exercise?"Mapa muscular":"Mapa do volume planejado"}),open&&Z9.jsxs(Z9.Fragment,{children:[Z9.jsx(EgR244BodyMap,{load,figure,label:exercise?"Mapa de "+exercise.name:"Distribuição muscular planejada"}),Z9.jsxs("label",{className:"eg-field",children:["Silhueta",Z9.jsxs("select",{className:"eg-select",value:figure,onChange:e=>setFigure(e.target.value),children:[Z9.jsx("option",{value:"male",children:"Masculina"}),Z9.jsx("option",{value:"female",children:"Feminina"})]})]}),Z9.jsx("small",{className:"eg-muted",children:exercise?"Cor de destaque: principal · tom intermediário: secundário. Grupos aproximados. Geometria: MuscleMap (MIT).":"Intensidade relativa ao maior grupo planejado. Geometria: MuscleMap (MIT)."})]})]});
}
const EG_R244_ARCHIVE="evolugym-pro-incremental-v1",EG_R244_ARCHIVE_CIPHER="evolugym-pro-incremental-encrypted-v1";
function egR244Delta(a,b){
 if(JSON.stringify(a)===JSON.stringify(b))return null;
 if(a&&b&&typeof a==="object"&&typeof b==="object"&&Array.isArray(a)===Array.isArray(b)){
  if(Array.isArray(b))return ["a",b.map((v,i)=>egR244Delta(a[i],v))];
  return ["o",Object.entries(b).map(([k,v])=>[k,egR244Delta(Object.hasOwn(a,k)?a[k]:undefined,v)])];
 }
 return ["v",b];
}
function egR244ApplyDelta(a,p,depth=0){
 if(depth>64)throw Error("Estrutura incremental profunda demais.");
 if(p===null){if(a===undefined)throw Error("Referência incremental ausente.");return a;}
 if(!Array.isArray(p)||p.length!==2)throw Error("Alteração incremental inválida.");
 const [tag,v]=p;if(tag==="v")return v;
 if(!Array.isArray(v)||v.length>100000)throw Error("Alteração incremental inválida.");
 if(tag==="a"&&Array.isArray(a))return v.map((x,i)=>egR244ApplyDelta(a[i],x,depth+1));
 if(tag==="o"&&a&&typeof a==="object"&&!Array.isArray(a)){const seen=new Set();return Object.fromEntries(v.map(entry=>{if(!Array.isArray(entry)||entry.length!==2||typeof entry[0]!=="string"||seen.has(entry[0]))throw Error("Chave incremental inválida.");const [k,d]=entry;seen.add(k);return [k,egR244ApplyDelta(Object.hasOwn(a,k)?a[k]:undefined,d,depth+1)];}));}
 throw Error("Tipo incremental incompatível.");
}
async function egR244ValidatedSnapshot(obj){const result=await egProPreviewBackup(obj);if(result.format!=="evolugym-pro-v2"||!result.checksumValid)throw Error("Checkpoint integral inválido.");return result.parsed;}
async function egR244BuildArchive(password=""){
 const rows=(await egProGetAll(EG_PRO_BACKUP_HISTORY,EG_PRO_DB_NAME,true)).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id)),snapshots=[];
 // Uma cadeia integral não pode omitir checkpoints silenciosamente.
 for(const row of rows){
  try{snapshots.push(await egR244ValidatedSnapshot(JSON.parse(row.text)));}
  catch{throw Error("Checkpoint "+row.id+" inválido. Arquivo incremental não gerado; histórico preservado. Exporte uma cópia integral separada.");}
 }
 snapshots.push(await egR244ValidatedSnapshot(JSON.parse(await egProExportBackup())));
 const base=snapshots[0],deltas=[];
 for(let i=1;i<snapshots.length;i++)deltas.push({from:snapshots[i-1].checksum,to:snapshots[i].checksum,patch:egR244Delta(snapshots[i-1],snapshots[i])});
 const raw=JSON.stringify({format:EG_R244_ARCHIVE,base,deltas,head:snapshots.at(-1).checksum});
 if(!password)return raw;
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await egProBackupKey(password,salt),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(EG_R244_ARCHIVE_CIPHER)},key,new TextEncoder().encode(raw));
 return JSON.stringify({format:EG_R244_ARCHIVE_CIPHER,kdf:"PBKDF2-SHA256",iterations:EG_PRO_KDF_ITERATIONS,algorithm:"AES-256-GCM",salt:egProBytesBase64(salt),iv:egProBytesBase64(iv),ciphertext:egProBytesBase64(new Uint8Array(cipher))});
}
async function egR244UnpackArchive(raw,password=""){
 let obj;try{obj=JSON.parse(raw);}catch{throw Error("Arquivo de backup inválido ou JSON corrompido.");}
 if(obj?.format===EG_R244_ARCHIVE_CIPHER){
  try{if(obj.kdf!=="PBKDF2-SHA256"||obj.iterations!==EG_PRO_KDF_ITERATIONS||obj.algorithm!=="AES-256-GCM")throw Error();const salt=egProBase64Bytes(obj.salt),iv=egProBase64Bytes(obj.iv),cipher=egProBase64Bytes(obj.ciphertext);if(salt.length!==16||iv.length!==12||cipher.length<16)throw Error();const key=await egProBackupKey(password,salt),bytes=await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(EG_R244_ARCHIVE_CIPHER)},key,cipher);obj=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));if(obj?.format!==EG_R244_ARCHIVE)throw Error();}catch{throw Error("Senha incorreta ou arquivo incremental adulterado.");}
 }else if(obj?.format!==EG_R244_ARCHIVE)return egProDecryptBackup(raw,password);
 if(!Array.isArray(obj.deltas)||obj.deltas.length>3)throw Error("Cadeia incremental inválida.");
 let current=await egR244ValidatedSnapshot(obj.base);
 for(const d of obj.deltas){if(!d||d.from!==current.checksum)throw Error("Checkpoint anterior ausente ou alterado.");current=await egR244ValidatedSnapshot(egR244ApplyDelta(current,d.patch));if(current.checksum!==d.to)throw Error("Checkpoint incremental adulterado.");}
 if(current.checksum!==obj.head)throw Error("Último checkpoint ausente ou alterado.");
 return JSON.stringify(current);
}

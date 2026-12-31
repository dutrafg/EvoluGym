/* ==========================================================================
   EvoluGym Professional 2.0 (R112–R138)
   Camada de Persistência IndexedDB (EvoluGymProV2), Motores de Cálculo,
   Programas, Prescrições/Versões, Agenda, Aderência, Feedbacks e Backup
   ========================================================================== */

const EG_PRO_DB_NAME = "EvoluGymProV2";
const EG_PRO_DB_VERSION = 5;
const EG_PRO_ACTIVE_DRAFT_STORE = "active_draft";
const EG_PRO_BACKUP_HISTORY = "backup_history";
const EG_PRO_RESTORE_JOURNAL = "restore_journal";
const EG_PRO_STORES = Object.freeze([
  "programs",
  "prescriptions",
  "cycles",
  "agenda",
  "feedbacks",
  "checkins",
  "custom_exercises",
  "student_meta",
  "sessions"
]);

const EG_PRO_PROFILE_KEY = "eg_pro_module_profile_v1";
const EG_PRO_SIDEBAR_KEY = "eg_pro_sidebar_state_v1";
const EG_PRO_DRAFT_PREFIX = "eg_pro_draft_";

/** R245 — Tolerância a falhas somente nas preferências visuais descartáveis.
 * Não utilizar estas funções para rascunhos, restauração ou confirmação de backup. */
function egProSafeStorageGet(key, fallback = null) {
  try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; }
}
function egProSafeStorageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

/** Data civil local: datas de agenda e sessão não devem virar no meio da noite UTC. */
function egProLocalDateIso(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return Number.isFinite(d.getTime()) ? [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-") : "";
}
/** Intervalo inclusivo de N datas civis, independente de DST. */
function egProCalendarWindow(days = 30, endIso = egProLocalDateIso()) {
  const n = Math.max(1, Math.trunc(Number(days) || 30));
  const start = new Date(Date.parse(endIso+"T00:00:00Z") - (n-1)*86400000);
  return { fromDate:start.toISOString().slice(0,10), toDate:endIso, periodDays:n };
}
/** Desloca datas civis; o horário UTC é só suporte ao calendário, não data de sessão. */
function egProShiftCivilDate(iso, days) {
  return new Date(Date.parse(iso+"T00:00:00Z") + days*86400000).toISOString().slice(0,10);
}

/** Semântica da carga: assistência não é carga externa; isometria mede tempo. */
function egProExerciseSemantics(ex = {}) {
  const name = egProNormText(ex.executedName || ex.name || ex.originalName || "");
  const equipment = egProNormText(ex.equipment || "");
  const movement = egProNormText(ex.movement || ex.pattern || "");
  const assisted = Boolean(ex.assisted || /\bassistid[oa]s?\b/.test(name));
  const bodyweight = !assisted && Boolean(ex.bodyweight || equipment === "peso corporal" || equipment === "bodyweight");
  const isometric = Boolean(ex.isometric || movement === "isometric" || movement === "isometria" || ex.method === "isometria" || /\bisometric[oa]s?\b/.test(name));
  return { assisted, bodyweight, isometric };
}

/** Velocidade média somente quando o tempo e a distância realmente existem. */
function egProCardioSpeed(distanceKm,durationSec) {
  if(distanceKm==null||durationSec==null||String(distanceKm).trim()===""||String(durationSec).trim()==="")return null;
  const km=Number(distanceKm),sec=Number(durationSec);
  return Number.isFinite(km)&&km>=0&&Number.isFinite(sec)&&sec>0?Math.round(km*3600/sec*1000)/1000:null;
}
function egProFmtSpeed(speedKmh,unit="km") {
  if(speedKmh===null||speedKmh===undefined||!Number.isFinite(Number(speedKmh)))return "—";
  return (Number(speedKmh)*(unit==="mi"?0.621371:1)).toLocaleString("pt-BR",{maximumFractionDigits:2})+" "+(unit==="mi"?"mph":"km/h");
}
/** Séries importadas conservam lados, segmentos e métricas ausentes sem completar valores fictícios. */
function egProImportedSetText(ex,st,wUnit,dUnit){
  const has=v=>v!==null&&v!==undefined&&String(v)!=="";
  const weight=v=>has(v)?egFmtWeight(Number(v),wUnit):"carga não informada";
  const reps=v=>has(v)?String(v)+" reps":"repetições não informadas";
  const side=x=>x?.done===true?[weight(x.w),reps(x.r)].join(" × "):"não registrado";
  if(st.legacySides)return "E "+side(st.legacySides.L)+" / D "+side(st.legacySides.R);
  if(ex.block==="cardiovascular")return [has(st.durationSec)?st.durationSec+" s":"tempo não informado",has(st.distanceKm)?egFmtDist(st.distanceKm,dUnit):"distância não informada"].join(" · ");
  if(ex.legacyTimed)return [has(st.durationSec)?st.durationSec+" s":"tempo não informado",weight(st.weightKg)].join(" · ");
  return [weight(st.weightKg)+" × "+reps(st.reps),...(st.legacyDrops||[]).map(d=>"Drop: "+weight(d.w)+" × "+reps(d.r))].join(" · ");
}
/** Texto de histórico preserva o sentido real do valor registrado, sem confundir tempo e distância. */
function egProHistorySetText(ex, st, wUnit, dUnit) {
  if(st.source==="legacy-import")return egProImportedSetText(ex,st,wUnit,dUnit);
  const sem=egProExerciseSemantics(ex);
  const w = st.weightLeftKg != null ? `E ${egFmtWeight(st.weightLeftKg,wUnit)} / D ${egFmtWeight(st.weightRightKg,wUnit)}` : egFmtWeight(st.weightKg||0,wUnit);
  const primary=ex.block==="cardiovascular" || ex.mode==="cardio" ? `${st.durationSec||0}s · ${egFromKm(st.distanceKm||0,dUnit)} ${dUnit||"km"}` :
    egR244IsTimed(ex,st) ? `${st.durationSec||0}s por tempo · carga ${w}` :
    sem.assisted ? `${st.reps} reps · assistência ${w}` :
    sem.bodyweight ? `${st.reps} reps · carga adicional ${w}` : `${w} × ${st.reps}`;
  return [primary,(ex.block==="cardiovascular"||ex.mode==="cardio")?"Média "+egProFmtSpeed(egProCardioSpeed(st.distanceKm,st.durationSec),dUnit):"",egProMethodSetSuffix(ex,st)].filter(Boolean).join(" · ");
}

/**
 * Gera identificador único estável para registros do EvoluGym Professional 2.0.
 */
function egProUid(prefix = "eg") {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Abre (ou cria) o banco IndexedDB EvoluGymProV2 com índices por aluno e data.
 */
function egProOpenDB(dbName = EG_PRO_DB_NAME) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, EG_PRO_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(EG_PRO_ACTIVE_DRAFT_STORE)) db.createObjectStore(EG_PRO_ACTIVE_DRAFT_STORE,{keyPath:"id"});
      if (!db.objectStoreNames.contains(EG_PRO_RESTORE_JOURNAL)) db.createObjectStore(EG_PRO_RESTORE_JOURNAL,{keyPath:"id"});
      if (!db.objectStoreNames.contains(EG_PRO_BACKUP_HISTORY)) db.createObjectStore(EG_PRO_BACKUP_HISTORY,{keyPath:"id"});
      for (const name of EG_PRO_STORES) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath: "id" });
          if (["prescriptions", "cycles", "agenda", "feedbacks", "checkins"].includes(name)) {
            store.createIndex("by_student", "studentId", { unique: false });
          }
          if (name === "agenda") {
            store.createIndex("by_date", "date", { unique: false });
          }
        }
      }
      // Índices novos via migração não destrutiva; registros existentes permanecem.
      const sess=req.transaction.objectStore("sessions");
      if(!sess.indexNames.contains("by_student"))sess.createIndex("by_student","studentId",{unique:false});
      if(!sess.indexNames.contains("by_date"))sess.createIndex("by_date","date",{unique:false});
    };
    req.onsuccess = () => {const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
    req.onblocked = () => reject(new Error("Atualização do banco bloqueada; feche as outras abas e recarregue."));
    req.onerror = () => reject(req.error || new Error("Falha ao abrir EvoluGymProV2."));
  });
}

/**
 * Executa transação segura em um objectStore do EvoluGymProV2.
 */
async function egProTx(storeName, mode, fn, dbName = EG_PRO_DB_NAME) {
  const db = await egProOpenDB(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let out;
    try {
      out = fn(store, tx);
    } catch (err) {
      tx.abort();
      db.close();
      reject(err);
      return;
    }
    tx.oncomplete = () => {
      db.close();
      resolve(out instanceof IDBRequest ? out.result : out);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error(`Erro na transação ${storeName}.`));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error || new Error(`Transação ${storeName} abortada.`));
    };
  });
}

/**
 * Operações CRUD genéricas no EvoluGymProV2.
 */
/**
 * R191 — Normaliza somente representações legadas conhecidas de séries.
 * Não altera o objeto original nem inventa carga executada. Registros não
 * recuperáveis permanecem no banco original e são bloqueados para execução.
 */
function egProNormalizeTrainingRecord(record, strict = false) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new Error("Registro de treino inválido.");
  }
  const errors = Array.isArray(record.egSchemaIssues) ? [...record.egSchemaIssues] : [];
  function fail(path) { errors.push(path); }
  const days = Array.isArray(record.days) ? record.days : (fail("days"), []);
  const output = { ...record, days: days.map((day, di) => {
    if (!day || typeof day !== "object" || Array.isArray(day)) {
      fail("days[" + di + "]"); return { id: record.id + "_day_" + di, name: "Dia inválido", exercises: [] };
    }
    const dayId = day.id || record.id + "_day_" + di;
    const exercises = Array.isArray(day.exercises) ? day.exercises : (fail("days[" + di + "].exercises"), []);
    return { ...day, id: dayId, exercises: exercises.map((ex, ei) => {
      const path = "days[" + di + "].exercises[" + ei + "]";
      if (!ex || typeof ex !== "object" || Array.isArray(ex)) {
        fail(path); return { id: dayId + "_ex_" + ei, name: "Exercício inválido", sets: [] };
      }
      let sets;
      if (Array.isArray(ex.sets) && ex.sets.every(s => s && typeof s === "object" && !Array.isArray(s))) {
        sets = ex.sets.map(s => ({ ...s }));
      } else {
        const raw = ex.sets == null ? ex.setsCount : ex.sets;
        const count = typeof raw === "number" || (typeof raw === "string" && /^\d+$/.test(raw.trim())) ? Number(raw) : NaN;
        const reps = typeof ex.reps === "string" || typeof ex.reps === "number" ? String(ex.reps) : "";
        const parts = reps.split("/").map(s => s.trim());
        const repsValid = parts.length === 1 || (parts.length === count && parts.every(s => s.length > 0));
        if (Number.isInteger(count) && count >= 1 && count <= 100 && repsValid) {
          sets = Array.from({ length: count }, (_, si) => ({
            type: "trabalho", reps: parts.length === 1 ? reps : parts[si],
            weightKg: ex.weightKg ?? null, rest: ex.rest ?? ex.restSec ?? null,
            cadence: ex.cadence ?? "", rir: ex.rir ?? null, rpe: ex.rpe ?? null,
            ...(ex.block === "cardiovascular" ? { distanceKm: ex.distanceKm ?? null, durationSec: ex.durationSec ?? null } : {})
          }));
        } else {
          fail(path + ".sets");
          sets = [];
        }
      }
      return { ...ex, id: ex.id || record.id + "_" + dayId + "_ex_" + ei, sets };
    }) };
  }) };
  if (strict && errors.length) throw new Error("Estrutura de treino incompatível: " + errors.join(", ") + ". Revise o registro antes de salvar.");
  // Marcação transitória: nunca gravar uma visualização inválida por acidente.
  if (errors.length) output.egSchemaIssues = [...new Set(errors)];
  else delete output.egSchemaIssues;
  if (strict && record.egSchemaIssues?.length) throw new Error("Registro incompatível. Preserve o backup e corrija a origem antes de salvar.");
  return output;
}

function egProTrainingView(storeName, item) {
  return ["prescriptions", "programs"].includes(storeName) ? egProNormalizeTrainingRecord(item) : item;
}

async function egProGetAll(storeName, dbName = EG_PRO_DB_NAME, raw = false) {
  const db = await egProOpenDB(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => { db.close(); const rows = req.result || []; try { resolve(raw ? rows : rows.map(row => egProTrainingView(storeName, row))); } catch (err) { reject(err); } };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

/** Histórico importado: fonte nativa por ID, sem copiar registros para a store profissional.
 * A sessão original continua editável/exportável apenas no motor de origem. Não presume ficha, agenda nem progressão. */
async function egProReadHistory(studentId = null) {
  const [professional,training] = await Promise.all([
    studentId ? egProGetByStudent("sessions",studentId) : egProGetAll("sessions"),
    iCe(e5,["training"],"readonly",(tx,done,fail)=>{
      const q=studentId?tx.objectStore("training").get(studentId):tx.objectStore("training").getAll();
      q.onsuccess=()=>done(studentId?(q.result?[q.result]:[]):q.result);q.onerror=()=>fail(q.error);
    })
  ]);
  const catalog=new Map(egProCatalogService.getAll([],true).filter(x=>["core","trainer_r100"].includes(x.source)).map(x=>[String(x.id),x]));
  const existing=new Set(professional.filter(s=>s.legacyWorkoutId).map(s=>JSON.stringify([s.studentId,s.legacyWorkoutId])));
  const imported=[];
  const finite=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))?Number(v):null;
  const instant=v=>Number.isFinite(v)&&Number.isFinite(new Date(v).getTime())?new Date(v).toISOString():null;
  for(const row of training){
    const state=row?.state;const owner=String(row?.id||"");
    if(!owner||String(state?.studentId||"")!==owner||!Array.isArray(state.workouts))continue;
    for(const w of state.workouts){
      if(!w.personalImported||!w.id||!Pi(w)||existing.has(JSON.stringify([owner,w.id])))continue;
      const exercises=[];
      for(const [ei,entry] of (w.entries||[]).entries()){
        const info=catalog.get(String(entry.id)),name=info?.name||String(entry.name||entry.id||"Exercício importado");
        // O modo vem do registro de origem; duração e distância ausentes não são inventadas.
        const cardio=entry.target?.mode==="cardio"||info?.block==="cardiovascular"||info?.muscle==="Cardiovascular";
        const time=entry.target?.mode==="time";
        const sets=[];
        for(const [si,st] of (entry.sets||[]).entries()){
          if(st.done!==true)continue;
          const warm=Boolean(st.warmup||st.phase==="warmup");
          const reps=finite(st.r),weight=finite(st.w);
          const duration=cardio?(finite(st.min)===null?null:Math.round(st.min*60)):time?finite(st.sec):null;
          const distance=cardio?finite(Ir(st)):null;
          const volume=cardio||time?0:Ng({entries:[{...entry,sets:[st]}]},{warmups:true,externalOnly:true});
          const item={setIndex:si+1,done:true,type:warm?"aquecimento":"trabalho",weightKg:weight,reps:reps===null?"":String(reps),durationSec:duration,distanceKm:distance,volumeKg:volume,rir:finite(st.rir),rpe:finite(st.rpe)};
          if(st.sides){item.weightLeftKg=finite(st.sides.L?.w);item.weightRightKg=finite(st.sides.R?.w);item.legacySides=structuredClone(st.sides);}
          if(st.drops)item.legacyDrops=structuredClone(st.drops);
          item.source="legacy-import";
          sets.push(item);
        }
        if(!sets.length)continue;
        exercises.push({exerciseId:"legacy-ex:"+ei+":"+entry.id,catalogId:entry.id,executedCatalogId:entry.id,originalName:name,executedName:name,
          muscle:info?.muscle||"Outros",equipment:info?.equipment||"",block:cardio?"cardiovascular":"principal",mode:cardio?"cardio":time?"time":"reps",
          unilateral:sets.some(x=>Boolean(x.legacySides)),isometric:Boolean(info?.isometric),legacyTimed:time,assisted:Boolean(info?.assisted||entry.target?.assisted),bodyweight:Boolean(info?.bodyweight),
          ...(info&&Array.isArray(info.secondaryMuscles)?{secondaryMuscles:info.secondaryMuscles}:{}),sets});
      }
      const all=exercises.flatMap(e=>e.sets),work=all.filter(s=>s.type==="trabalho");
      if(!work.length)continue;
      const start=instant(w.start),end=instant(w.end);
      const date=String(w.d||"");
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
      imported.push({id:"legacy:"+encodeURIComponent(owner)+":"+encodeURIComponent(w.id),legacyWorkoutId:w.id,source:"legacy-import",studentId:owner,
        prescriptionId:null,prescriptionName:"Histórico importado",prescriptionVersion:null,dayLabel:w.name||"Treino importado",status:"completed",date,startedAt:start,finishedAt:end,
        durationSec:start&&end?Math.max(0,Math.round((w.end-w.start)/1000)):null,unit:"kg",totalSetsDone:all.length,totalWorkingSets:work.length,
        totalVolumeKg:work.reduce((n,s)=>n+s.volumeKg,0),totalVolumeAllKg:all.reduce((n,s)=>n+s.volumeKg,0),exercises,excludeFromProgression:true});
    }
  }
  return [...professional,...imported];
}

async function egProGetByStudent(storeName, studentId, dbName = EG_PRO_DB_NAME) {
  const db = await egProOpenDB(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.indexNames.contains("by_student")
      ? store.index("by_student").getAll(studentId)
      : store.getAll();
    req.onsuccess = () => {
      db.close();
      const rows = req.result || [];
      const selected = store.indexNames.contains("by_student") ? rows : rows.filter(r => r.studentId === studentId);
      try { resolve(selected.map(row => egProTrainingView(storeName, row))); } catch (err) { reject(err); }
    };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

/** Arquivo local opcional, sem SVG ou URLs externas. Limite de 4 MiB; validar assinatura antes de persistir/importar. */
function egProValidateCustomMedia(media) {
  if (media == null) return null;
  const m = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(media.data || ""));
  if (!m || media.type!==m[1] || m[2].length>Math.ceil(4*1024*1024/3)*4+4) throw new Error("Mídia inválida ou maior que 4 MiB.");
  let bytes;try {bytes=atob(m[2]);}catch{throw new Error("Mídia corrompida.");}
  const sig=Array.from(bytes.slice(0,12),x=>x.charCodeAt(0));
  const valid=m[1]==="image/png" ? [137,80,78,71,13,10,26,10].every((v,i)=>sig[i]===v)
    : m[1]==="image/jpeg" ? sig[0]===255&&sig[1]===216&&sig[2]===255
    : m[1]==="image/gif" ? /^(GIF87a|GIF89a)/.test(bytes)
    : bytes.slice(0,4)==="RIFF"&&bytes.slice(8,12)==="WEBP";
  if (!valid || bytes.length>4*1024*1024 || media.size!==bytes.length) throw new Error("Assinatura ou tamanho de mídia inválido.");
  return {type:m[1],size:bytes.length,data:media.data};
}
async function egProReadCustomMedia(file) {
  if(!file || file.size>4*1024*1024 || !/^image\/(png|jpeg|gif|webp)$/.test(file.type)) throw new Error("Escolha PNG, JPEG, GIF ou WebP de até 4 MiB.");
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error("Não foi possível ler a imagem."));reader.readAsDataURL(file);});
  const media=egProValidateCustomMedia({type:file.type,size:file.size,data});
  const image=new Image(); image.src=media.data;await image.decode();
  if(!image.naturalWidth || !image.naturalHeight || image.naturalWidth*image.naturalHeight>40000000) throw new Error("Dimensões de imagem inválidas ou excessivas.");
  return media;
}
async function egProPut(storeName, record, dbName = EG_PRO_DB_NAME) {
  let item = { ...record, id: record.id || egProUid(storeName.slice(0, 4)), updatedAt: new Date().toISOString() };
  if (["prescriptions", "programs"].includes(storeName)) item = egProNormalizeTrainingRecord(item, true);
  if (storeName==="custom_exercises" && item.media != null) item.media=egProValidateCustomMedia(item.media);
  await egProTx(storeName, "readwrite", store => store.put(item), dbName);
  if(dbName===EG_PRO_DB_NAME&&EG_PRO_STORES.includes(storeName))egR243MarkBackup(storeName);
  return item;
}

/** Agenda: valida datas civis e grava recorrência/reagendamento numa única transação.
 * O ID, aluno e vínculo de sessão são imutáveis; alteração é preservada no histórico. */
async function egProSaveAgendaAtomic(form, previous = null, newStatus = null, dbName = EG_PRO_DB_NAME) {
  const allowedStatus=["scheduled","completed","missed","justified","canceled"];
  const studentId=previous?.studentId || form.studentId;
  if(typeof studentId!=="string"||!studentId.trim())throw new Error("Selecione um aluno.");
  // A restrição operacional não impede registrar cancelamento/falta de um compromisso já existente.
  const closingExisting=Boolean(previous&&["canceled","missed","justified"].includes(newStatus));
  const student=dbName===EG_PRO_DB_NAME?(closingExisting?(await egProListAllStudents()).find(s=>s.id===studentId):await egProRequireActiveStudent(studentId)):{id:studentId,name:form.studentName||"Teste"};
  if(!student)throw new Error("Aluno inexistente.");
  const status=newStatus||"scheduled";
  if(!allowedStatus.includes(status))throw new Error("Situação inválida.");
  const weeks=previous?1:Number(form.repeatWeeks);
  const date=String(form.date||""),time=String(form.time||""),title=String(form.title||"").trim()||"Sessão";
  if(!newStatus && (!egProValidCivilDate(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Number.isInteger(weeks)||weeks<1||weeks>12||title.length>200))throw new Error("Informe data, horário, descrição e recorrência válidos (1–12 semanas).");
  const db=await egProOpenDB(dbName);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(["agenda","sessions"],"readwrite"),store=tx.objectStore("agenda"),sessions=tx.objectStore("sessions");
    let reason=null,result=[];
    const abort=msg=>{reason=new Error(msg);tx.abort();};
    tx.oncomplete=()=>{db.close();if(dbName===EG_PRO_DB_NAME)egProNotifySync("agenda");resolve(result);};
    tx.onabort=()=>{db.close();reject(reason||tx.error||new Error("Agenda não salvou; nenhuma alteração aplicada."));};
    const r=store.getAll(),sr=sessions.getAll();
    sr.onsuccess=()=>{
      try{
        const all=r.result||[],current=previous&&all.find(x=>x.id===previous.id),now=new Date().toISOString();
        if(previous){
          if(!current||JSON.stringify(current)!==JSON.stringify(previous))return abort("Compromisso alterado em outro contexto. Atualize a agenda.");
          let draft=null;try{draft=JSON.parse(localStorage.getItem("eg_pro_active_session_v2")||"null");}catch{}
          if(current.sessionId || sr.result.some(x=>x.appointmentId===current.id) || draft?.startedAt&&draft.appointmentId===current.id)return abort("Compromisso vinculado a atendimento real/ativo não pode ser alterado.");
          if(!newStatus && all.some(x=>x.id!==current.id&&x.studentId===studentId&&x.date===date&&x.time===time&&x.status!=="canceled"))return abort("Já existe compromisso deste aluno nesta data e horário.");
          const history=[...(current.editHistory||[]),{date:current.date,time:current.time,title:current.title,status:current.status,changedAt:now}];
          result=[{...current,...(newStatus?{}:{date,time,title}),status,editHistory:history,updatedAt:now}];
        }else{
          const dates=Array.from({length:weeks},(_,w)=>egProShiftCivilDate(date,w*7));
          if(dates.some(d=>all.some(x=>x.studentId===studentId&&x.date===d&&x.time===time&&x.status!=="canceled")))return abort("Já existe compromisso deste aluno nesta data e horário; nenhum item da recorrência foi salvo.");
          const seriesId=weeks>1?egProUid("rec"):null;
          result=dates.map(d=>({id:egProUid("ag"),studentId,studentName:student.name,date:d,time,title,status:"scheduled",recurring:weeks>1,seriesId,editHistory:[],createdAt:now,updatedAt:now}));
        }
        result.forEach(item=>store.put(item));
      }catch(err){abort(err.message||"Falha de gravação da agenda.");}
    };
  });
}
/** R196 — Grava uma execução real e, quando inequívoco, seu compromisso na mesma transação. */
async function egProCompleteSessionAtomic(record, dbName = EG_PRO_DB_NAME, expectedDraftToken = null) {
  if(dbName===EG_PRO_DB_NAME)await egProDraftWriteChain;
  if (!record?.id || !record.studentId || !Number.isInteger(record.totalSetsDone) || record.totalSetsDone < 1) {
    throw new Error("Sessão sem séries realizadas ou identidade inválida.");
  }
  if(dbName===EG_PRO_DB_NAME && !["local","sem_aluno"].includes(record.studentId)){
    await egProRequireActiveStudent(record.studentId);
  }
  const db = await egProOpenDB(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["sessions", "agenda", EG_PRO_ACTIVE_DRAFT_STORE], "readwrite");
    const sessions = tx.objectStore("sessions"), agenda = tx.objectStore("agenda");
    let reason = null;
    const fail = msg => { reason = new Error(msg); tx.abort(); };
    tx.oncomplete = () => { db.close(); if (dbName === EG_PRO_DB_NAME) { egProNotifySync("sessions"); egProNotifySync("agenda"); } resolve(record); };
    tx.onabort = () => { db.close(); reject(reason || tx.error || new Error("Conclusão abortada; nenhum registro alterado.")); };
    const req = agenda.getAll(), draftReq=tx.objectStore(EG_PRO_ACTIVE_DRAFT_STORE).get("active");
    draftReq.onsuccess = () => {
      if(expectedDraftToken && (draftReq.result?.draft?.sessionId!==record.id||draftReq.result.draft.writeToken!==expectedDraftToken)){fail("Outra aba alterou ou concluiu a sessão. Reabra para recuperar o estado atual.");return;}
      if(draftReq.result?.draft?.sessionId===record.id){const ds=tx.objectStore(EG_PRO_ACTIVE_DRAFT_STORE);ds.put({id:"active",draft:null,closedSessionId:record.id});ds.put({id:"closed:"+record.id,closedAt:new Date().toISOString()});}
      const all = req.result || [];
      const eligible = all.filter(a => a.studentId === record.studentId && a.status === "scheduled" && a.date === record.date);
      const matched = record.appointmentId ? all.find(a => a.id === record.appointmentId && a.studentId === record.studentId && a.status === "scheduled") : eligible.length === 1 ? eligible[0] : null;
      if (record.appointmentId && !matched) { fail("Compromisso não está disponível para este aluno. Confira a agenda."); return; }
      try {
        const now = new Date().toISOString();
        sessions.add({ ...record, appointmentId: matched?.id || null, updatedAt: now });
        if (matched) agenda.put({ ...matched, status: "completed", completion:record.completion==="partial"?"partial":"full", sessionId: record.id, updatedAt: now });
      } catch (err) { fail(err.message || "Erro ao gravar sessão."); }
    };
  });
}

/** R199 — Ficha ativa única e versão anterior protegida por compare-and-save no IndexedDB. */
async function egProSavePrescriptionAtomic(record, previous = null, dbName = EG_PRO_DB_NAME, draftKey=null) {
  if(draftKey)await egProPrescriptionDraftChain;
  const expectedDraft=draftKey?localStorage.getItem(draftKey):null;
  const item = egProNormalizeTrainingRecord({ ...record, updatedAt: new Date().toISOString() }, true);
  if(dbName===EG_PRO_DB_NAME&&!["local","sem_aluno"].includes(item.studentId))await egProRequireActiveStudent(item.studentId);
  const db = await egProOpenDB(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(draftKey?["prescriptions",EG_PRO_ACTIVE_DRAFT_STORE]:"prescriptions", "readwrite"), store = tx.objectStore("prescriptions");
    let failure = null;
    const abort = message => { failure = new Error(message); tx.abort(); };
    tx.oncomplete = () => { db.close(); resolve(item); };
    tx.onabort = () => { db.close(); reject(failure || tx.error || new Error("Não foi possível salvar a ficha.")); };
    const req = store.getAll();
    req.onsuccess = () => {
      try {
        const rows = req.result || [], current = rows.find(r => r.id === item.id);
        if (current && (current.studentId !== item.studentId || !previous || current.id !== previous.id || current.updatedAt !== previous.updatedAt || Number(current.version || 1) !== Number(previous.version || 1))) return abort("Ficha alterada por outro contexto. Reabra antes de salvar.");
        if (!current && previous) return abort("A versão anterior não está mais disponível.");
        if (item.active && item.studentId !== "sem_aluno") {
          for (const row of rows) if (row.id !== item.id && row.studentId === item.studentId && row.active) store.put({ ...row, active: false, updatedAt: item.updatedAt });
        }
        if(draftKey){
          const journal=tx.objectStore(EG_PRO_ACTIVE_DRAFT_STORE),id=egProPrescriptionJournalId(draftKey),q=journal.get(id);
          q.onsuccess=()=>{try{if(q.result&&q.result.raw!==expectedDraft)return abort("Rascunho alterado em outra aba. Reabra antes de salvar.");store.put(item);journal.put({id,raw:null});}catch(err){abort(err.message||"Falha no commit da ficha.");}};
        }else store.put(item);
      } catch (err) { abort(err.message || "Erro na transação da ficha."); }
    };
  });
}

/** Salva ciclo sem alterar aluno ou sobrescrever edições concorrentes. */
async function egProSaveCycleAtomic(record, previous=null, dbName=EG_PRO_DB_NAME) {
  if(!record?.id||!record.studentId)throw new Error("Identidade de ciclo inválida.");
  if(dbName===EG_PRO_DB_NAME)await egProRequireActiveStudent(record.studentId);
  const item={...record,updatedAt:new Date().toISOString()};
  if(item.periodPlan)item.periodPlan=egPerfCyclePlan(item.periodPlan,item.weeks);
  const db=await egProOpenDB(dbName);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(["cycles","programs"],"readwrite"), store=tx.objectStore("cycles");
    let reason;const abort=msg=>{reason=new Error(msg);tx.abort();};
    tx.oncomplete=()=>{db.close();resolve(item);};
    tx.onabort=()=>{db.close();reject(reason||tx.error||new Error("Transação de ciclo abortada."));};
    const req=store.get(item.id);
    req.onsuccess=()=>{
      const curr=req.result;
      if(curr && (!previous||curr.studentId!==item.studentId||curr.updatedAt!==previous.updatedAt) || !curr&&previous)return abort("Ciclo alterado em outro contexto; reabra antes de salvar.");
      if(!item.programId || previous?.programId===item.programId){store.put(item);return;}
      const prog=tx.objectStore("programs").get(item.programId);
      prog.onsuccess=()=>{if(!prog.result||prog.result.archived)return abort("Programa não disponível.");store.put(item);};
    };
  });
}

async function egProDelete(storeName, id, dbName = EG_PRO_DB_NAME) {
  if(dbName===EG_PRO_DB_NAME&&EG_PRO_STORES.includes(storeName)&&typeof W6==="function"&&W6().autoBackup&&!egProRestoring)await egProBackupHistorySave(await egProExportBackup(),"preventivo");
  await egProTx(storeName, "readwrite", store => store.delete(id), dbName);
  if(dbName===EG_PRO_DB_NAME&&EG_PRO_STORES.includes(storeName))egR243MarkBackup(storeName);
  return true;
}

/**
 * R125 — Modelos iniciais editáveis da Biblioteca Central de Programas.
 * Aviso permanente: modelos são estruturas editáveis de apoio, não prescrições universais.
 */
const EG_PRO_DEFAULT_PROGRAMS = [
  {
    id: "tpl_full_body",
    name: "Full Body 3x (Modelo Base)",
    split: "Full Body",
    category: "Hipertrofia / Base",
    frequency: 3,
    weeks: 6,
    archived: false,
    isTemplate: true,
    notes: "Estrutura base de corpo inteiro 3x/semana. Individualize cargas, volumes e seleções por aluno.",
    days: [
      {
        id: "d1",
        name: "Treino A · Corpo Inteiro",
        exercises: [
          { id: "ex1", name: "Agachamento livre com barra", block: "principal", muscle: "Quadríceps", equipment: "barbell", unilateral: false, method: "tradicional", sets: [
            { type: "aquecimento", reps: "10", weightKg: 20, rest: 60, cadence: "3-0-1-0", rir: 4, rpe: 6, notes: "" },
            { type: "trabalho", reps: "8-10", weightKg: 60, rest: 120, cadence: "3-1-1-0", rir: 2, rpe: 8, notes: "" },
            { type: "trabalho", reps: "8-10", weightKg: 60, rest: 120, cadence: "3-1-1-0", rir: 2, rpe: 8, notes: "" },
            { type: "trabalho", reps: "8-10", weightKg: 60, rest: 120, cadence: "3-1-1-0", rir: 1, rpe: 9, notes: "" }
          ]},
          { id: "ex2", name: "Supino reto com barra", block: "principal", muscle: "Peitoral", equipment: "barbell", unilateral: false, method: "tradicional", sets: [
            { type: "trabalho", reps: "8-10", weightKg: 50, rest: 90, cadence: "2-1-1-0", rir: 2, rpe: 8, notes: "" },
            { type: "trabalho", reps: "8-10", weightKg: 50, rest: 90, cadence: "2-1-1-0", rir: 2, rpe: 8, notes: "" },
            { type: "trabalho", reps: "8-10", weightKg: 50, rest: 90, cadence: "2-1-1-0", rir: 1, rpe: 9, notes: "" }
          ]},
          { id: "ex3", name: "Remada curvada com barra", block: "principal", muscle: "Costas", equipment: "barbell", unilateral: false, method: "tradicional", sets: [
            { type: "trabalho", reps: "8-12", weightKg: 45, rest: 90, cadence: "2-1-1-1", rir: 2, rpe: 8, notes: "" },
            { type: "trabalho", reps: "8-12", weightKg: 45, rest: 90, cadence: "2-1-1-1", rir: 2, rpe: 8, notes: "" },
            { type: "trabalho", reps: "8-12", weightKg: 45, rest: 90, cadence: "2-1-1-1", rir: 1, rpe: 9, notes: "" }
          ]}
        ]
      }
    ]
  },
  {
    id: "tpl_upper_lower",
    name: "Upper / Lower 4x",
    split: "Upper/Lower",
    category: "Força e Hipertrofia",
    frequency: 4,
    weeks: 8,
    archived: false,
    isTemplate: true,
    notes: "Divisão superiores/inferiores equilibrada para 4 sessões semanais.",
    days: [
      { id: "d1", name: "Upper A", exercises: [
        { id: "ex1", name: "Supino inclinado com halteres", block: "principal", muscle: "Peitoral", equipment: "dumbbell", unilateral: false, method: "tradicional", sets: [
          { type: "trabalho", reps: "8-10", weightKg: 24, rest: 90, cadence: "3-1-1-0", rir: 2, rpe: 8, notes: "" },
          { type: "trabalho", reps: "8-10", weightKg: 24, rest: 90, cadence: "3-1-1-0", rir: 1, rpe: 9, notes: "" }
        ]},
        { id: "ex2", name: "Puxada frontal na polia", block: "principal", muscle: "Costas", equipment: "cable", unilateral: false, method: "tradicional", sets: [
          { type: "trabalho", reps: "10-12", weightKg: 50, rest: 90, cadence: "2-1-1-1", rir: 2, rpe: 8, notes: "" },
          { type: "trabalho", reps: "10-12", weightKg: 50, rest: 90, cadence: "2-1-1-1", rir: 1, rpe: 9, notes: "" }
        ]}
      ]},
      { id: "d2", name: "Lower A", exercises: [
        { id: "ex3", name: "Leg press 45°", block: "principal", muscle: "Quadríceps", equipment: "machine", unilateral: false, method: "tradicional", sets: [
          { type: "trabalho", reps: "10-12", weightKg: 140, rest: 120, cadence: "3-0-1-0", rir: 2, rpe: 8, notes: "" },
          { type: "trabalho", reps: "10-12", weightKg: 140, rest: 120, cadence: "3-0-1-0", rir: 1, rpe: 9, notes: "" }
        ]}
      ]}
    ]
  },
  {
    id: "tpl_upper_lower_arms",
    name: "Upper / Lower / Arms 5x",
    split: "Upper/Lower/Arms",
    category: "Hipertrofia Avançada",
    frequency: 5,
    weeks: 8,
    archived: false,
    isTemplate: true,
    notes: "Ênfase complementar de braços e deltoides no 5º dia.",
    days: [
      { id: "d1", name: "Upper", exercises: [] },
      { id: "d2", name: "Lower", exercises: [] },
      { id: "d3", name: "Arms & Deltoides", exercises: [] }
    ]
  },
  {
    id: "tpl_ppl",
    name: "Push / Pull / Legs (PPL)",
    split: "Push/Pull/Legs",
    category: "Hipertrofia",
    frequency: 6,
    weeks: 8,
    archived: false,
    isTemplate: true,
    notes: "Empurrar, puxar e pernas com alta frequência semanal.",
    days: [
      { id: "d1", name: "Push (Empurrar)", exercises: [] },
      { id: "d2", name: "Pull (Puxar)", exercises: [] },
      { id: "d3", name: "Legs (Pernas)", exercises: [] }
    ]
  },
  {
    id: "tpl_abc",
    name: "Divisão ABC Clássica",
    split: "ABC",
    category: "Geral",
    frequency: 3,
    weeks: 6,
    archived: false,
    isTemplate: true,
    notes: "Três sessões distintas por semana, adaptável a 3x ou 6x.",
    days: [
      { id: "d1", name: "Treino A · Peito e Tríceps", exercises: [] },
      { id: "d2", name: "Treino B · Costas e Bíceps", exercises: [] },
      { id: "d3", name: "Treino C · Pernas e Ombros", exercises: [] }
    ]
  },
  {
    id: "tpl_abcd",
    name: "Divisão ABCD 4x",
    split: "ABCD",
    category: "Hipertrofia",
    frequency: 4,
    weeks: 8,
    archived: false,
    isTemplate: true,
    notes: "Quatro sessões focadas em grupos musculares específicos.",
    days: [
      { id: "d1", name: "Treino A", exercises: [] },
      { id: "d2", name: "Treino B", exercises: [] },
      { id: "d3", name: "Treino C", exercises: [] },
      { id: "d4", name: "Treino D", exercises: [] }
    ]
  },
  {
    id: "tpl_abcde",
    name: "Divisão ABCDE 5x",
    split: "ABCDE",
    category: "Especialização",
    frequency: 5,
    weeks: 8,
    archived: false,
    isTemplate: true,
    notes: "Cinco sessões semanais com alto volume localizado por grupamento.",
    days: [
      { id: "d1", name: "Treino A · Peitoral", exercises: [] },
      { id: "d2", name: "Treino B · Costas", exercises: [] },
      { id: "d3", name: "Treino C · Pernas", exercises: [] },
      { id: "d4", name: "Treino D · Ombros", exercises: [] },
      { id: "d5", name: "Treino E · Braços", exercises: [] }
    ]
  }
];

/**
 * Garante que os 7 modelos iniciais existam na biblioteca sem sobrescrever edições do usuário.
 */
async function egProSeedProgramsIfEmpty(dbName = EG_PRO_DB_NAME) {
  const existing = await egProGetAll("programs", dbName);
  if (existing.length > 0) return existing;
  const now = new Date().toISOString();
  for (const tpl of EG_PRO_DEFAULT_PROGRAMS) {
    await egProPut("programs", { ...tpl, createdAt: now, updatedAt: now }, dbName);
  }
  return egProGetAll("programs", dbName);
}

/* ==========================================================================
   Motores de Cálculo Verificados (R112, R122, R123, R130, R132, R135, R136)
   ========================================================================== */

/**
 * Calcula 1RM estimado conforme fórmula configurada (Epley, Brzycki ou Lombardi).
 * Mantém cálculo canônico em kg.
 */
function egProCalc1RM(weightKg, reps, formula) {
  const w = Number(weightKg);
  const r = Number(reps);
  if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(r) || r <= 0) return 0;
  if (r === 1) return Math.round(w * 100) / 100;
  const f = formula || (typeof W6 === "function" ? W6().oneRmFormula : "epley") || "epley";
  let est = w;
  if (f === "brzycki") {
    est = r >= 37 ? w * (1 + r / 30) : w * (36 / (37 - r));
  } else if (f === "lombardi") {
    est = w * Math.pow(r, 0.1);
  } else {
    est = w * (1 + r / 30);
  }
  return Math.round(est * 100) / 100;
}

/** Sugestões conservadoras de progressão a partir da sessão real, nunca aplicadas automaticamente.
 * Trabalha somente com séries de força comparáveis e sem substituições. */
const EG_PRO_PROGRESSION_MODELS=[["double","Progressão dupla"],["linear","Progressão linear"],["rir","Por RIR"],["greyskull","Greyskull LP"],["training_max","Training max"],["percent_1rm","Percentual de 1RM"]];
function egProProgressionSuggestions(prescription,session,{model="double",incrementKg=2.5,percent=75,formula="epley",byEquipment=false}={}) {
  const out=[];
  if(!prescription||!session||session.status!=="completed"||session.prescriptionId!==prescription.id||
     session.studentId!==prescription.studentId||Number(session.prescriptionVersion)!==Number(prescription.version||1)||
     !EG_PRO_PROGRESSION_MODELS.some(([id])=>id===model)||!Number.isFinite(incrementKg)||incrementKg<=0||incrementKg>25||
     !Number.isFinite(percent)||percent<30||percent>90)return out;
  const day=prescription.days?.[session.dayIdx];if(!day)return out;
  for(const ex of day.exercises){
    const stepKg=byEquipment?egR243EquipmentIncrement(ex.equipment,incrementKg):incrementKg;
    if(!Number.isFinite(stepKg)||stepKg<=0)continue;
    const snap=session.exercises?.find(x=>x.exerciseId===ex.id),sem=egProExerciseSemantics(ex);
    const working=(ex.sets||[]).map((st,index)=>({st,index})).filter(({st})=>!["aquecimento","preparatoria"].includes(st.type)&&!egR244IsTimed(ex,st));
    if(!snap||snap.substituted||sem.assisted||sem.bodyweight||sem.isometric||ex.unilateral||ex.block==="cardiovascular"||ex.mode==="cardio"||egProGroupId(ex)||EG_PRO_INTRA_METHODS.includes(ex.method)||!working.length)continue;
    const pairs=working.map(({st,index})=>({st,index,actual:snap.sets?.find(x=>x.setIndex===index+1&&x.done&&!egR244IsTimed(ex,x))}));
    if(pairs.some(({actual})=>!actual||!Number.isInteger(Number(actual.reps))||Number(actual.reps)<1||!Number.isFinite(Number(actual.weightKg))||Number(actual.weightKg)<=0))continue;
    const ranges=pairs.map(({st})=>String(st.progressionRange||st.reps).split(/[-–]/).map(Number));
    if(ranges.some(r=>r.length>2||r.some(n=>!Number.isInteger(n)||n<1||n>500)||r[0]>r[r.length-1]))continue;
    const effortSafe=(a,target=2,strict=false)=>a.rir!=null&&a.rir!==""&&Number.isFinite(Number(a.rir))?Number(a.rir)>=target:!strict&&a.rpe!=null&&a.rpe!==""&&Number(a.rpe)<=10-target;
    if(!pairs.every(({st,actual})=>effortSafe(actual,model==="rir"?Math.min(10,Math.max(2,Number(st.rir??2)+1)):2,model==="rir")))continue;
    const achieved=pairs.every(({st,actual},i)=>Number(actual.reps)>=(model==="double"?ranges[i][0]:Number(String(st.reps).split(/[-–]/)[0])));
    if(!achieved)continue;
    const allTop=pairs.every(({actual},i)=>Number(actual.reps)>=ranges[i].at(-1));
    const round=n=>Math.round(n*1000)/1000;
    let reference=null,reason="",changes=[];
    if(model==="training_max"||model==="percent_1rm"){
      if(pairs.some(({actual})=>Number(actual.reps)>10))continue;
      reference=Math.max(...pairs.map(({actual})=>egProCalc1RM(actual.weightKg,actual.reps,formula)))*(model==="training_max"?.9:1);
      const load=round(Math.floor(reference*percent/100/stepKg)*stepKg);
      if(load<=0||load>1000)continue;
      reason=`${percent}% de ${model==="training_max"?"training max (90% do 1RM estimado)":"1RM estimado"} de ${round(reference)} kg, arredondado para baixo. Referência, não medição real.`;
      changes=pairs.map(({st,index})=>({index,fromKg:st.weightKg??0,fromReps:st.reps,weightKg:load,reps:String(st.reps)}));
    } else {
      const jump=model==="greyskull"&&Number(pairs.at(-1).actual.reps)>=2*Number(String(pairs.at(-1).st.reps).split(/[-–]/)[0])?2*stepKg:stepKg;
      reason=model==="double"?(allTop?"Todas as séries no topo da faixa com esforço informado; elevar carga e retornar à base.":"Mesma carga, aumentar uma repetição sem ultrapassar a faixa.") :
        model==="rir"?"Reserva informada acima do alvo; incremento conservador.":model==="greyskull"&&jump>stepKg?"Última série atingiu pelo menos o dobro do alvo registrado; sugestão de incremento duplo.":"Alvo de repetições atingido e reserva adequada; incremento informado.";
      changes=pairs.map(({st,actual,index},i)=>{
        const w=Number(actual.weightKg),range=ranges[i],target=model==="double"?(allTop?range[0]:Math.min(range.at(-1),Number(actual.reps)+1)):st.reps;
        return {index,fromKg:st.weightKg??0,fromReps:st.reps,weightKg:round(w+(model==="double"&&!allTop?0:jump)),reps:String(target),...(model==="double"?{progressionRange:range.join("-")}:{})};
      });
    }
    if(changes.some(x=>x.weightKg>1000)||!changes.some(x=>Number(x.fromKg)!==x.weightKg||String(x.fromReps)!==x.reps))continue;
    out.push({exerciseId:ex.id,name:ex.name,model,reason:reason+(byEquipment?" Incremento-base por equipamento: "+stepKg+" kg.":""),referenceKg:reference,dayIdx:session.dayIdx,changes});
  }
  return out;
}

/**
 * Calcula Tempo Sob Tensão (TUT) em segundos para uma cadência (ex: "3-1-2-0") e repetições.
 */
function egProCalcTUT(cadence, reps) {
  if (!cadence) return null;
  const parts = String(cadence).trim().split(/[-:/\s]+/).map(Number);
  if (parts.length < 2 || parts.length > 4 || parts.some(x => !Number.isFinite(x) || x < 0 || x > 30)) return null;
  const perRep = parts.reduce((a, b) => a + b, 0);
  const r = parseFloat(String(reps).split(/[-–]/)[0]);
  if (!Number.isFinite(r) || r <= 0) return null;
  return Math.round(perRep * r);
}

/**
 * Calculadora de anilhas por lado respeitando unidade exibida (kg/lb), peso da barra e anilhas disponíveis.
 */
function egProCalcPlates(targetWeightDisplay, cfg = (typeof W6 === "function" ? W6() : {})) {
  const unit = cfg.weightUnit === "lb" ? "lb" : "kg";
  const eq = cfg.equipment || { bar: 20, plates: [20, 15, 10, 5, 2.5, 1.25] };
  const factor = unit === "lb" ? 2.20462 : 1;
  const display = kg => unit === "lb" ? Math.round(kg * factor * 10) / 10 : Math.round(kg * 100) / 100;
  const bar = Number(eq.bar);
  const barDisplay = display(Number.isFinite(bar) && bar >= 0 ? bar : 0);
  const target = Number(String(targetWeightDisplay).replace(",", "."));
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(bar) || bar < 0 || target / factor > 3000) {
    return { valid:false, reason:"Informe uma carga positiva de até 3.000 kg e uma barra válida.", unit,barDisplay,perSide:[],achieved:barDisplay,diff:0 };
  }
  if (target < barDisplay) return {valid:true,note:"Carga menor que o peso da barra.",unit,barDisplay,perSide:[],achieved:barDisplay,diff:Math.round((barDisplay-target)*100)/100};
  // Resolver combinações inteiras em centésimos de kg. A conversão para lb ocorre somente na apresentação.
  // Objetivo: maior carga que não excede o alvo, com menor número de anilhas por lado em caso de empate.
  // A tolerância inferior a uma meia unidade de exibição evita perder uma composição por arredondamento em lb.
  const plates = [...new Set((Array.isArray(eq.plates) ? eq.plates : []).map(Number).filter(p=>Number.isFinite(p)&&p>0&&p<=3000).map(p=>Math.round(p*100)).filter(p=>p>0))].sort((a,b)=>b-a);
  const barCent=Math.round(bar*100), targetCent=Math.floor((target+(unit==="lb"?0.049999:0.000001))/factor*100+1e-7);
  const limit=Math.max(0,Math.floor((targetCent-barCent)/2));
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  const step=plates.length?plates.reduce(gcd):1;
  const capacity=Math.floor(limit/step);
  const choices=plates.map(p=>p/step);
  const cost=new Int32Array(capacity+1); cost.fill(0x3fffffff);cost[0]=0;
  const prev=new Int32Array(capacity+1);prev.fill(-1);
  for (let n=1;n<=capacity;n++) for (let i=0;i<choices.length;i++) {
    const k=choices[i];if(k<=n && cost[n-k]+1<cost[n]) {cost[n]=cost[n-k]+1;prev[n]=i;}
  }
  let best=capacity;while(best>0&&prev[best]<0)best--;
  const counts=new Int32Array(plates.length);
  for(let n=best;n>0;) {const i=prev[n];counts[i]++;n-=choices[i];}
  const perSide=plates.map((p,i)=>({plate:display(p/100),count:counts[i]})).filter(x=>x.count>0);
  const achieved=display((barCent+2*best*step)/100);
  return {valid:true,unit,barDisplay,perSide,achieved,diff:Math.round((target-achieved)*100)/100};
}

/** Métodos agrupados mantêm IDs locais ao dia; segmentos pertencem a uma única série efetiva. */
const EG_PRO_GROUP_METHODS = ["biset","triset","superset","circuito"];
const EG_PRO_INTRA_METHODS = ["cluster","restpause"];
function egProGroupId(ex) { return String(ex?.groupId||"").trim(); }
function egProMethodGroup(exercises, ex) {
  const id=egProGroupId(ex);if(!id||!EG_PRO_GROUP_METHODS.includes(ex.method))return null;
  const members=exercises.filter(e=>egProGroupId(e)===id),indices=members.map(e=>exercises.indexOf(e));
  const required=ex.method==="triset"?3:ex.method==="circuito"?null:2;
  const valid=/^[\w-]{1,32}$/.test(id) && (required?members.length===required:members.length>=2) &&
    members.every(e=>e.method===ex.method&&e.sets?.length===ex.sets?.length&&e.sets.length>0&&Number.isInteger(Number(e.groupTransitionSec??0))&&Number(e.groupTransitionSec??0)>=0&&Number(e.groupTransitionSec??0)<=900) &&
    indices.every((n,i)=>!i||n===indices[i-1]+1);
  return {id,members,indices,valid,position:members.indexOf(ex)};
}
function egProSegmentPlan(ex,set) {
  if(!EG_PRO_INTRA_METHODS.includes(ex?.method)||["aquecimento","preparatoria"].includes(set?.type)||!String(ex?.segmentPlan||"").trim())return null;
  const text=String(ex.segmentPlan).trim(), reps=text.split("+").map(x=>Number(x.trim())),rest=Number(ex.segmentRestSec);
  const sum=reps.reduce((a,b)=>a+b,0), prescribed=String(set?.reps??"").split(/[-–]/).map(Number);
  const valid=/^\d{1,3}(?:\s*\+\s*\d{1,3}){1,9}$/.test(text)&&reps.every(x=>Number.isInteger(x)&&x>=1&&x<=100)&&sum<=500&&Number.isInteger(rest)&&rest>=1&&rest<=300&&prescribed.every(Number.isFinite)&&sum>=prescribed[0]&&sum<=prescribed[prescribed.length-1]&&ex.block!=="cardiovascular"&&!egProExerciseSemantics(ex).isometric;
  return {reps,rest,sum,valid};
}
function egProMethodPatch(method) { return {method,groupId:"",groupTransitionSec:0,segmentPlan:"",segmentRestSec:""}; }
function egProMethodErrors(exercises) {
  const errors=[];
  for(const ex of exercises){
    if(["piramide_cresc","piramide_decr"].includes(ex.method)){
      const work=(Array.isArray(ex.sets)?ex.sets:[]).filter(st=>!["aquecimento","preparatoria"].includes(st.type));
      if(work.length<2||work.length>10)errors.push(`${ex.name}: pirâmide requer 2 a 10 séries efetivas.`);
      if(work.some(st=>!/^\d{1,3}(?:\s*[-–]\s*\d{1,3})?$/.test(String(st.reps??"").trim())))errors.push(`${ex.name}: informe repetições válidas em cada série da pirâmide.`);
    }
    const g=egProMethodGroup(exercises,ex);
    if(g&&!g.valid)errors.push(`Grupo ${g.id}: exercícios contíguos, mesmo método, tamanho correto e número igual de séries.`);
    for(const st of ex.sets||[]){const plan=egProSegmentPlan(ex,st);if(plan&&!plan.valid)errors.push(`${ex.name}: segmentos devem somar as repetições prescritas, com intervalo de 1–300s.`);}
  }
  return [...new Set(errors)];
}
function egProMethodSetSuffix(ex,st) {
  const segments=Array.isArray(st.segmentReps)?st.segmentReps:null;
  return [st.groupId?`Grupo ${st.groupId} · rodada ${st.groupRound}`:"",segments?.length?`Segmentos ${segments.join("+")} · intervalo ${st.segmentRestSec}s`:""].filter(Boolean).join(" · ");
}
/**
 * R123 — Valida uma ficha de prescrição e gera resumo completo (sem misturar carga com cardio).
 */
function egProAnalyzePrescription(prescription) {
  const errors = [];
  const warnings = [];
  let exerciseCount = 0;
  let totalSets = 0;
  let workingSets = 0;
  let strengthVolumeKg = 0;
  let cardioDistanceKm = 0;
  let cardioDurationSec = 0;
  let estDurationSec = 0;
  const muscles = {};
  const equipmentSet = new Set();

  if (!prescription || !String(prescription.name || "").trim()) {
    errors.push("Nome da ficha é obrigatório.");
  }
  const days = Array.isArray(prescription?.days) ? prescription.days : [];
  if (!days.length) {
    errors.push("Adicione ao menos um dia/sessão à ficha.");
  }

  if(prescription?.startDate&&!egProValidCivilDate(prescription.startDate))errors.push("Data de início inválida.");
  if(prescription?.reviewDate&&!egProValidCivilDate(prescription.reviewDate))errors.push("Data de revisão inválida.");
  if(prescription?.startDate&&prescription?.reviewDate&&prescription.reviewDate<prescription.startDate)errors.push("A revisão não pode ser anterior ao início.");
  const dayIds=new Set(),exIds=new Set();
  for (const day of days) {
    if(dayIds.has(day.id))errors.push("ID de dia duplicado.");
    dayIds.add(day.id);
    if(!String(day.name||"").trim())errors.push("Nome do dia obrigatório.");
    const exs = Array.isArray(day.exercises) ? day.exercises : [];
    if(!exs.length)errors.push(`Adicione exercício em "${day.name||"Dia"}".`);
    errors.push(...egProMethodErrors(exs));
    for (const ex of exs) {
      if(exIds.has(ex.id))errors.push("ID de ocorrência duplicado.");
      exIds.add(ex.id);
      exerciseCount++;
      if (!String(ex.name || "").trim()) errors.push(`Exercício sem nome em "${day.name || "Dia"}".`);
      if (ex.equipment) equipmentSet.add(ex.equipment);
      const isCardio = ex.block === "cardiovascular";
      const sem = egProExerciseSemantics(ex);
      const sets = Array.isArray(ex.sets) ? ex.sets : [];
      if (!sets.length) errors.push(`"${ex.name}" não possui séries prescritas.`);
      for (const s of sets) {
        if(s.trackingMode!==undefined&&!["time","reps"].includes(s.trackingMode))errors.push("Forma de registro inválida em "+ex.name+".");
        if(s.trackingMode==="time"&&!sem.isometric&&!egR244CanMix(ex))errors.push("Série por tempo incompatível com o método em "+ex.name+".");
        totalSets++;
        const isWorking = !["aquecimento", "preparatoria"].includes(s.type);
        if (isWorking) {
          workingSets++;
          if (ex.muscle) muscles[ex.muscle] = (muscles[ex.muscle] || 0) + 1;
        }
        const group=egProMethodGroup(exs,ex),plan=egProSegmentPlan(ex,s);
        const rest = Number(group?.valid&&group.position<group.members.length-1 ? ex.groupTransitionSec??0 : s.rest ?? 60);
        if(plan?.valid)estDurationSec+=(plan.reps.length-1)*plan.rest;
        if (![rest,Number(s.rest??60)].every(n=>Number.isFinite(n)&&n>=0&&n<=900)) errors.push(`Descanso fora do intervalo (0–900s) em "${ex.name}".`);
        for(const [label,val,min,max] of [["RIR",s.rir,0,10],["RPE",s.rpe,1,10]]){
          if(val!==null&&val!==undefined&&val!==""&&(!Number.isFinite(Number(val))||Number(val)<min||Number(val)>max))errors.push(label+" fora do intervalo em "+ex.name+".");
        }
        if (isCardio) {
          const dKm = Number(s.distanceKm || 0);
          const dur = Number(s.durationSec || 0);
          if (!Number.isFinite(dKm)||!Number.isFinite(dur)||dKm < 0 || dur <= 0 || !Number.isFinite(Number(s.speedKmh??0)) || Number(s.speedKmh??0)<0) errors.push(`Valores cardiovasculares negativos em "${ex.name}".`);
          if(dKm>1000||dur>86400||!Number.isInteger(dur)||Number(s.speedKmh??0)>1000)errors.push(`Distância, duração ou velocidade fora do intervalo cardiovascular em "${ex.name}".`);
          cardioDistanceKm += dKm;
          cardioDurationSec += dur;
          estDurationSec += dur + rest;
        } else if (egR244IsTimed(ex,s)) {
          const duration = Number(s.durationSec || 0);
          if (!Number.isInteger(duration) || duration < 1 || duration>86400) errors.push(`Duração isométrica ausente ou inválida em "${ex.name}".`);
          if([s.weightKg,s.weightLeftKg,s.weightRightKg].some(v=>v!=null&&v!==""&&(!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1000)))errors.push(`Carga isométrica fora do intervalo em "${ex.name}".`);
          estDurationSec += Math.max(0, duration || 0) + rest;
        } else {
          const repText=String(s.reps??"").trim(),repParts=repText.split(/[-–]/).map(Number);
          const repsValid=/^\d{1,3}(?:\s*[-–]\s*\d{1,3})?$/.test(repText)&&repParts.every(v=>v>=1&&v<=500)&&(repParts.length!==2||repParts[1]>=repParts[0]);
          if(!repsValid)errors.push("Repetições inválidas em "+ex.name+".");
          const repsNum = repsValid?repParts[0]:0;
          const wKg = ex.unilateral
            ? ((Number(s.weightLeftKg || 0) + Number(s.weightRightKg || 0)) / 2 || Number(s.weightKg || 0))
            : Number(s.weightKg || 0);
          if (!Number.isFinite(wKg)||wKg < 0||[s.weightKg,s.weightLeftKg,s.weightRightKg].some(v=>v!=null&&v!==""&&(!Number.isFinite(Number(v))||Number(v)<0))) errors.push(`Carga negativa em "${ex.name}".`);
          if([s.weightKg,s.weightLeftKg,s.weightRightKg].some(v=>Number(v)>1000))errors.push(`Carga acima do limite de 1000 kg em "${ex.name}".`);
          if (isWorking && !sem.assisted && wKg > 0 && repsNum > 0) {
            strengthVolumeKg += wKg * repsNum * (ex.unilateral ? 2 : 1);
          }
          const calculated=egProCalcTUT(s.cadence,repsNum);
          // Validar a cadência independentemente das repetições; TUT só resulta de entradas válidas.
          if(s.cadence&&egProCalcTUT(s.cadence,1)===null)errors.push("Cadência inválida em "+ex.name+".");
          const tut = calculated ?? (repsNum * 3);
          estDurationSec += tut + rest;
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    exerciseCount,
    totalSets,
    workingSets,
    strengthVolumeKg: Math.round(strengthVolumeKg * 10) / 10,
    cardioDistanceKm: Math.round(cardioDistanceKm * 100) / 100,
    cardioDurationMin: Math.round(cardioDurationSec / 60),
    estDurationMin: Math.max(1, Math.round(estDurationSec / 60)),
    muscles,
    equipment: Array.from(equipmentSet)
  };
}

/**
 * R132 — Calcula aderência sem duplicidades entre agenda e histórico.
 * Critério documentado: faltas justificadas e cancelamentos são excluídos do denominador efetivo
 * (aderência = concluídos / (planejados - cancelados - faltas_justificadas)).
 */
function egProCalcAdherence(agendaItems = [], periodDays = 30, refDateIso = null) {
  const window = egProCalendarWindow(periodDays, (refDateIso && /^\d{4}-\d{2}-\d{2}$/.test(String(refDateIso).trim()) && Number.isFinite(Date.parse(refDateIso))) ? String(refDateIso).trim() : egProLocalDateIso());
  const days = window.periodDays;
  const endIso = window.toDate, startIso = window.fromDate;
  const endMs = Date.parse(endIso + "T23:59:59Z"), startMs = Date.parse(startIso + "T00:00:00Z");
  const seen = new Set();
  const includedItems = [];
  let planned = 0, completed = 0, missed = 0, justified = 0, canceled = 0, pending = 0;
  let excludedFuture = 0, excludedInvalid = 0, excludedOutOfWindow = 0;

  for (const item of (agendaItems || [])) {
    if (!item || typeof item !== "object") { excludedInvalid++; continue; }
    const rawDate = String(item.date || (item.createdAt ? String(item.createdAt).slice(0, 10) : "")).slice(0, 10);
    if (!egProValidCivilDate(rawDate)) { excludedInvalid++; continue; }
    const itemMs = Date.parse(rawDate + "T12:00:00Z");
    if (!Number.isFinite(itemMs)) { excludedInvalid++; continue; }
    if (itemMs > endMs) { excludedFuture++; continue; }
    if (itemMs < startMs) { excludedOutOfWindow++; continue; }
    const dedupKey = `${item.studentId || ""}|${rawDate}|${item.time || ""}|${item.sessionId || item.id || ""}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    planned++;
    const st = String(item.status || "scheduled").toLowerCase();
    if (st === "completed") completed++;
    else if (st === "missed") missed++;
    else if (st === "justified") justified++;
    else if (st === "canceled") canceled++;
    else pending++;
    includedItems.push({ ...item, date: rawDate, status: st });
  }

  // R176 — Critério auditável: cancelados e faltas justificadas são excluídos; pendentes permanecem no denominador
  const effectiveDenominator = Math.max(0, planned - canceled - justified);
  const adherencePct = effectiveDenominator > 0 ? Math.round((completed / effectiveDenominator) * 1000) / 10 : null;
  const weeklyFreq = days > 0 ? Math.round((completed / (days / 7)) * 10) / 10 : 0;

  return {
    periodDays: days,
    fromDate: startIso,
    toDate: endIso,
    planned,
    completed,
    missed,
    justified,
    canceled,
    pending,
    effectiveDenominator,
    adherencePct,
    weeklyFreq,
    excludedFuture,
    excludedInvalid,
    excludedOutOfWindow,
    items: includedItems.sort((a, b) => String(b.date).localeCompare(String(a.date))),
    formula: "concluídos / (planejados - cancelados - faltas justificadas)"
  };
}

/**
 * R138 — Perfis de módulos (Essencial, Professional, Personalizado).
 * Oculta módulos da navegação sem excluir nenhum dado persistido.
 */
const EG_PRO_NAV_MODULES = Object.freeze([
  { id: "home", path: "/home", label: "Dashboard", shortLabel: "Início", core: true, key: "1" },
  { id: "students", path: "/personal-local", label: "Alunos", shortLabel: "Alunos", core: true, key: "2" },
  { id: "prescricao", path: "/prescricao", label: "Prescrição", shortLabel: "Prescrição", core: true, key: "3" },
  { id: "programas", path: "/programas", label: "Programas", shortLabel: "Programas", core: false, key: "4" },
  { id: "treinos", path: "/treinos", label: "Treinamento", shortLabel: "Treinamento", core: true, key: "5" },
  { id: "agenda", path: "/agenda", label: "Agenda", shortLabel: "Agenda", core: false, key: "6" },
  { id: "evolucao", path: "/evolucao", label: "Evolução", shortLabel: "Evolução", core: false, key: "7" },
  { id: "biblioteca", path: "/biblioteca", label: "Exercícios", shortLabel: "Exercícios", core: false, key: "8" },
  { id: "settings", path: "/settings", label: "Configurações", shortLabel: "Ajustes", core: true, key: "9" }
]);

function egProGetModuleProfile() {
  try {
    const raw = localStorage.getItem(EG_PRO_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if(parsed&&["essential","professional","custom"].includes(parsed.mode)){
        const core=EG_PRO_NAV_MODULES.filter(m=>m.core).map(m=>m.id),all=EG_PRO_NAV_MODULES.map(m=>m.id);
        const enabled=parsed.mode==="professional"?all:parsed.mode==="essential"?[...core,"evolucao"]:[...new Set([...core,...(Array.isArray(parsed.enabled)?parsed.enabled.filter(id=>all.includes(id)):[])])];
        return {...parsed,enabled};
      }
    }
  } catch {}
  return {
    mode: "professional",
    enabled: EG_PRO_NAV_MODULES.map(m => m.id)
  };
}

function egProSaveModuleProfile(mode, customEnabled) {
  const coreIds = EG_PRO_NAV_MODULES.filter(m => m.core).map(m => m.id);
  let enabled;
  if (mode === "essential") {
    enabled = [...new Set([...coreIds, "evolucao"])];
  } else if (mode === "custom" && Array.isArray(customEnabled)) {
    enabled = [...new Set([...coreIds, ...customEnabled.filter(id => EG_PRO_NAV_MODULES.some(m => m.id === id))])];
  } else {
    mode = "professional";
    enabled = EG_PRO_NAV_MODULES.map(m => m.id);
  }
  const payload = { mode, enabled, updatedAt: new Date().toISOString() };
  localStorage.setItem(EG_PRO_PROFILE_KEY, JSON.stringify(payload));
  window.dispatchEvent(new CustomEvent("eg-pro-profile-change", { detail: payload }));
  return payload;
}

/**
 * R112 & R138 — Backup e Restauração Atômica com Checksum SHA-256 do EvoluGymProV2.
 */
async function egProSha256(str) {
  if (globalThis.crypto && globalThis.crypto.subtle) {
    const buf = new TextEncoder().encode(str);
    const hash = await globalThis.crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  return "unavailable";
}

/* ==========================================================================
   R142 — Sincronização entre abas, integridade referencial e recuperação
   ========================================================================== */
const EG_PRO_SYNC_CHANNEL_NAME = "evolugym-pro-sync-v2";
let _egProBc = null;
try {
  if (typeof BroadcastChannel === "function") _egProBc = new BroadcastChannel(EG_PRO_SYNC_CHANNEL_NAME);
} catch {}

function egProNotifySync(storeName, action = "write") {
  const payload = { store: storeName, action, at: Date.now() };
  if(EG_PRO_STORES.includes(storeName)||["demo-change","restore"].includes(action))egR243MarkBackup(storeName);
  try { _egProBc?.postMessage(payload); } catch {}
  try { localStorage.setItem("evolugym-pro-sync-ping", JSON.stringify(payload)); } catch {}
}

function egProOnSync(callback) {
  const bcHandler = ev => { if (ev?.data) callback(ev.data); };
  const stHandler = ev => {
    if (ev?.key === "evolugym-pro-sync-ping" && ev.newValue) {
      try { callback(JSON.parse(ev.newValue)); } catch {}
    }
  };
  _egProBc?.addEventListener?.("message", bcHandler);
  window.addEventListener("storage", stHandler);
  return () => {
    _egProBc?.removeEventListener?.("message", bcHandler);
    window.removeEventListener("storage", stHandler);
  };
}

/**
 * Verifica integridade referencial entre banco legado e EvoluGymProV2 (R142).
 * Não usa nomes como chave — apenas IDs imutáveis (suporta alunos homônimos).
 */
async function egProCheckIntegrity(dbName = EG_PRO_DB_NAME) {
  const legacyStudents = typeof n5 === "function" ? await n5().catch(() => []) : [];
  const studentIds = new Set(legacyStudents.map(s => s.id));
  const counts = {};
  const issues = [];
  for (const s of EG_PRO_STORES) {
    const rows = await egProGetAll(s, dbName);
    counts[s] = rows.length;
    const seen = new Set();
    for (const r of rows) {
      if (!r || typeof r.id !== "string" || !r.id.trim()) {
        issues.push({ store: s, severity: "P0", message: "Registro sem ID válido." });
        continue;
      }
      if (seen.has(r.id)) {
        issues.push({ store: s, severity: "P0", id: r.id, message: "ID duplicado na coleção." });
      }
      seen.add(r.id);
      if (r.egSchemaIssues?.length) issues.push({ store: s, severity: "P0", id: r.id, message: "Estrutura incompatível de treino; original preservado." });
      if (r.studentId && studentIds.size > 0 && !studentIds.has(r.studentId)) {
        issues.push({ store: s, severity: "P2", id: r.id, studentId: r.studentId, message: "Referência a aluno ausente/arquivado no cadastro ativo." });
      }
    }
  }
  return {
    ok: issues.filter(i => i.severity === "P0").length === 0,
    legacyStudentCount: legacyStudents.length,
    counts,
    issues
  };
}

/* ==========================================================================
   R143 — Backup integral versionado, prévia, validação estrita, staging e rollback
   ========================================================================== */
const EG_PRO_SESSION_DRAFT_STORAGE = "eg_pro_active_session_v2";
/** R200: rascunho ativo também em IndexedDB. O armazenamento file:// pode perder
 * localStorage ANTES da inicialização do JS. Gravações encadeadas e controle por
 * token impedem que uma aba obsoleta ressuscite um atendimento encerrado. */
/** R200: rascunho de ficha durável por aluno. O IndexedDB é canônico quando
 * localStorage desaparece antes do boot; tombstones evitam reviver descartes.
 * A comparação do valor anterior impede uma fila obsoleta de substituir outra aba. */
let egProPrescriptionDraftChain=Promise.resolve();
const egProPrescriptionJournalId=key=>"prescription:"+key;
function egProQueuePrescriptionDraft(key,raw){
  const prior=localStorage.getItem(key);
  if(raw===null)localStorage.removeItem(key);else localStorage.setItem(key,raw);
  const task=egProPrescriptionDraftChain.catch(()=>{}).then(async()=>{
    const db=await egProOpenDB();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(EG_PRO_ACTIVE_DRAFT_STORE,"readwrite"),st=tx.objectStore(EG_PRO_ACTIVE_DRAFT_STORE),id=egProPrescriptionJournalId(key),req=st.get(id);let reason;
      tx.oncomplete=()=>{db.close();if(prior!==raw)egR243MarkBackup("rascunho");resolve(true);};tx.onabort=()=>{db.close();reject(reason||tx.error||new Error("Rascunho não gravado em IndexedDB."));};
      req.onsuccess=()=>{
        if(req.result&&req.result.raw!==prior){reason=new Error("Rascunho alterado em outro contexto. Reabra antes de editar.");tx.abort();return;}
        st.put({id,raw,updatedAt:new Date().toISOString()});
      };
    });
  });
  egProPrescriptionDraftChain=task;
  return task;
}
async function egProHydratePrescriptionDrafts(){
  await egProPrescriptionDraftChain.catch(()=>{});
  const rows=await egProGetAll(EG_PRO_ACTIVE_DRAFT_STORE,EG_PRO_DB_NAME,true),prefix="prescription:"+EG_PRO_DRAFT_PREFIX,seen=new Set();
  for(const row of rows.filter(x=>x.id.startsWith(prefix))){
    const key=row.id.slice("prescription:".length);seen.add(key);
    // IndexedDB é a fonte durável. Falha de leitura ou gravação bloqueia a
    // inicialização, sem substituir o diário por um estado vazio.
    if(row.raw===null)localStorage.removeItem(key);
    else {
      const draft=egProParseStoredDraft(row.raw,key);
      if(draft.studentId!==key.slice(EG_PRO_DRAFT_PREFIX.length))
        throw new Error("Identidade do rascunho durável divergente; preserve os dados.");
      localStorage.setItem(key,row.raw);
    }
  }
  // Migração não destrutiva dos rascunhos anteriores à existência do diário.
  for(const key of egProDraftKeys().filter(k=>k.startsWith(EG_PRO_DRAFT_PREFIX)&&!seen.has(k))){
    const raw=localStorage.getItem(key);if(raw!==null)await egProTx(EG_PRO_ACTIVE_DRAFT_STORE,"readwrite",st=>st.put({id:egProPrescriptionJournalId(key),raw}));
  }
}
async function egProReplacePrescriptionDraftJournal(){
  await egProPrescriptionDraftChain.catch(()=>{});
  const raw=egProRawDraftSnapshot().filter(([k])=>k.startsWith(EG_PRO_DRAFT_PREFIX)),map=new Map(raw),rows=await egProGetAll(EG_PRO_ACTIVE_DRAFT_STORE,EG_PRO_DB_NAME,true);
  const keys=new Set([...rows.filter(x=>x.id.startsWith("prescription:"+EG_PRO_DRAFT_PREFIX)).map(x=>x.id.slice("prescription:".length)),...map.keys()]);
  await egProTx(EG_PRO_ACTIVE_DRAFT_STORE,"readwrite",st=>{for(const key of keys)st.put({id:egProPrescriptionJournalId(key),raw:map.get(key)??null});});
}
let egProDraftWriteChain=Promise.resolve();
function egProQueueDurableDraft(draft,owner){
  const snapshot=structuredClone(draft);
  const task=egProDraftWriteChain.catch(()=>{}).then(async()=>{
    if(snapshot.studentId&&!["local","sem_aluno"].includes(snapshot.studentId))await egProRequireActiveStudent(snapshot.studentId);
    const db=await egProOpenDB();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction([EG_PRO_ACTIVE_DRAFT_STORE,"sessions"],"readwrite"),store=tx.objectStore(EG_PRO_ACTIVE_DRAFT_STORE);
      let reason=null,changed=false;
      tx.oncomplete=()=>{db.close();if(changed)egR243MarkBackup("serie");resolve(true);};
      tx.onabort=()=>{db.close();reject(reason||tx.error||new Error("Diário de atendimento não gravado."));};
      const q=store.get("active"),closed=store.get("closed:"+snapshot.sessionId),finished=tx.objectStore("sessions").get(snapshot.sessionId);
      finished.onsuccess=()=>{
        const current=q.result;
        if(finished.result||closed.result||current?.closedSessionId===snapshot.sessionId||current?.draft&&current.draft.writeToken!==owner.writeToken){
          reason=new Error("Diário alterado em outro contexto.");tx.abort();return;
        }
        changed=JSON.stringify(current?.draft?.completedSets)!==JSON.stringify(snapshot.completedSets)||JSON.stringify(current?.draft?.setEdits)!==JSON.stringify(snapshot.setEdits);
        store.put({id:"active",draft:snapshot,closedSessionId:current?.closedSessionId||null});
      };
    });
  });
  egProDraftWriteChain=task;return task;
}
/** Uma gravação obsoleta pode ter alterado apenas localStorage de file://;
 * repor a revisão canônica, sem tocar no IndexedDB nem apagar a sessão de outra aba. */
async function egProRepairDraftCache(failedToken){
  const row=await egProTx(EG_PRO_ACTIVE_DRAFT_STORE,"readonly",st=>st.get("active"));
  const local=egProLoadActiveSessionDraft();
  if(local?.writeToken!==failedToken)return;
  if(row?.draft)localStorage.setItem(EG_PRO_SESSION_DRAFT_STORAGE,JSON.stringify(row.draft));
  else if(row?.closedSessionId===local.sessionId)localStorage.removeItem(EG_PRO_SESSION_DRAFT_STORAGE);
}
async function egProReplaceDurableDraft(draft,closedSessionId=null){
  await egProDraftWriteChain.catch(()=>{});
  await egProTx(EG_PRO_ACTIVE_DRAFT_STORE,"readwrite",st=>{if(draft?.sessionId)st.delete("closed:"+draft.sessionId);return st.put({id:"active",draft:draft||null,closedSessionId});});
}
async function egProCloseDurableDraft(owner) {
  await egProDraftWriteChain;
  const db=await egProOpenDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(EG_PRO_ACTIVE_DRAFT_STORE,"readwrite"),st=tx.objectStore(EG_PRO_ACTIVE_DRAFT_STORE),q=st.get("active");let reason=null;
    tx.oncomplete=()=>{db.close();resolve(true);};tx.onabort=()=>{db.close();reject(reason||tx.error||new Error("Cancelamento não gravado."));};
    q.onsuccess=()=>{const r=q.result;if(r?.draft&&(r.draft.sessionId!==owner.sessionId||r.draft.writeToken!==owner.writeToken)){reason=new Error("Diário alterado em outra aba.");tx.abort();return;}st.put({id:"active",draft:null,closedSessionId:owner.sessionId});st.put({id:"closed:"+owner.sessionId,closedAt:new Date().toISOString()});};
  });
}
/** Preferências confirmadas também no diário local: file:// pode perder a cópia
 * localStorage antes do boot. A confirmação na UI só ocorre após o commit. */
let egProPreferencesChain=Promise.resolve();
function egProPersistPreferences(settings){
  const value=structuredClone(settings);
  const task=egProPreferencesChain.catch(()=>{}).then(()=>egProTx(EG_PRO_ACTIVE_DRAFT_STORE,"readwrite",st=>st.put({id:"preferences",settings:value,updatedAt:new Date().toISOString()})));
  egProPreferencesChain=task;return task;
}
async function egProHydratePreferences(){
  if(typeof W6!=="function"||typeof G6!=="function")return;
  const record=await egProTx(EG_PRO_ACTIVE_DRAFT_STORE,"readonly",st=>st.get("preferences"));
  if(record?.settings){
    const saved=G6(record.settings);if(typeof R6==="function")R6(saved.appTheme,saved.accentColor,saved.uiDensity);
  }else{
    // Migração inicial da preferência existente, inclusive a versão com localStorage vazio.
    await egProPersistPreferences(W6());
  }
}
async function egProHydrateDurableDraft(){
  const row=await egProTx(EG_PRO_ACTIVE_DRAFT_STORE,"readonly",st=>st.get("active"));
  let local=null;try{local=JSON.parse(localStorage.getItem(EG_PRO_SESSION_DRAFT_STORAGE)||"null");}catch{}
  if(local?.sessionId && await egProTx("sessions","readonly",st=>st.get(local.sessionId))){
    localStorage.removeItem(EG_PRO_SESSION_DRAFT_STORAGE);local=null;
  }
  if(local?.sessionId && (row?.closedSessionId===local.sessionId||await egProTx(EG_PRO_ACTIVE_DRAFT_STORE,"readonly",st=>st.get("closed:"+local.sessionId)))){localStorage.removeItem(EG_PRO_SESSION_DRAFT_STORAGE);local=null;}
  if(local && !row?.draft){await egProReplaceDurableDraft(local,row?.closedSessionId||null);return;}
  if(!row?.draft)return;
  if(await egProTx("sessions","readonly",st=>st.get(row.draft.sessionId))){
    if(!local||local.sessionId===row.draft.sessionId)localStorage.removeItem(EG_PRO_SESSION_DRAFT_STORAGE);
    await egProReplaceDurableDraft(null,row.draft.sessionId);return;
  }
  // O diário é a revisão confirmada em disco; caso localStorage tenha desaparecido,
  // recuperar essa revisão antes de montar a interface.
  if(!local || local.sessionId===row.draft.sessionId&&local.writeToken!==row.draft.writeToken){
    localStorage.setItem(EG_PRO_SESSION_DRAFT_STORAGE,JSON.stringify(row.draft));
  }else if(local.sessionId!==row.draft.sessionId){
    throw new Error("Dois rascunhos incompatíveis; nenhum foi descartado. Preserve o armazenamento para recuperação.");
  }
}
const EG_PRO_RESTORE_LOCK = "evolugym-pro-integral-restore-v3";
let egProLeaseRelease = null, egProLeasePromise = null, egProLeaseTask = null, egProStartupPromise = null, egProRestoring = false;

/** Guarda uma autorização de uso compartilhada durante a vida da aba. Restauração exige exclusividade. */
async function egProAcquireUiLease() {
  if (!navigator.locks) return false;
  if (egProLeasePromise) return egProLeasePromise;
  egProLeasePromise = new Promise((resolve,reject)=>{
    egProLeaseTask = navigator.locks.request(EG_PRO_RESTORE_LOCK,{mode:"shared"},async ()=>{
      let release;
      const held=new Promise(r=>release=r);
      egProLeaseRelease=release;
      resolve(true);
      await held;
    }).catch(reject);
  });
  return egProLeasePromise;
}
async function egProReleaseUiLease() { const release=egProLeaseRelease, task=egProLeaseTask;egProLeaseRelease=null;egProLeasePromise=null;egProLeaseTask=null;if(release)release();if(task)await task; }
function egProDraftKeys() {
  return Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k && (k===EG_PRO_SESSION_DRAFT_STORAGE||k.startsWith(EG_PRO_DRAFT_PREFIX)));
}
function egProRawDraftSnapshot() {return egProDraftKeys().map(k=>[k,localStorage.getItem(k)]);}
/** Lê rascunhos estritamente: nunca gera uma cópia válida omitindo JSON corrompido. */
function egProParseStoredDraft(raw,key) {
  let draft;
  try { draft=JSON.parse(raw); } catch { throw new Error("Rascunho corrompido ("+key+"). Backup bloqueado; preserve o armazenamento."); }
  if(!draft||typeof draft!=="object"||Array.isArray(draft)||typeof raw!=="string")
    throw new Error("Rascunho inválido ("+key+"). Nenhum dado foi descartado.");
  return draft;
}
function egProReadDraftPayload() {
  const raw=egProRawDraftSnapshot(),active=raw.find(([k])=>k===EG_PRO_SESSION_DRAFT_STORAGE);
  return {active:active?egProParseStoredDraft(active[1],active[0]):null,
    prescriptions:raw.filter(([k])=>k.startsWith(EG_PRO_DRAFT_PREFIX)).map(([k,v])=>({studentId:k.slice(EG_PRO_DRAFT_PREFIX.length),draft:egProParseStoredDraft(v,k)}))};
}
/** Aplica o snapshot sem remover previamente os rascunhos que serão mantidos.
 * Qualquer exceção alcança o rollback; o diário só é limpo após a recuperação. */
function egProRestoreRawDraftSnapshot(raw) {
  const expected=new Map((raw||[]).filter(([,v])=>v!==null));
  for(const [k,v] of expected)if(localStorage.getItem(k)!==v)localStorage.setItem(k,v);
  for(const k of egProDraftKeys())if(!expected.has(k))localStorage.removeItem(k);
  const actual=new Map(egProRawDraftSnapshot());
  if(actual.size!==expected.size||[...expected].some(([k,v])=>actual.get(k)!==v))
    throw new Error("Gravação dos rascunhos incompleta. Restauração bloqueada.");
}
function egProApplyDraftPayload(drafts) {
  const raw=[];
  if(drafts?.active) raw.push([EG_PRO_SESSION_DRAFT_STORAGE,JSON.stringify(drafts.active)]);
  for(const item of drafts?.prescriptions||[])raw.push([EG_PRO_DRAFT_PREFIX+item.studentId,JSON.stringify(item.draft)]);
  egProRestoreRawDraftSnapshot(raw);
}
function egProValidateDraftPayload(drafts,stores,legacy) {
  if(!drafts||typeof drafts!=="object"||Array.isArray(drafts)||!Array.isArray(drafts.prescriptions)||!("active" in drafts))throw new Error("Backup 2.3 sem rascunhos válidos.");
  const students=new Set((legacy?.rows||[]).map(r=>String(r.student.id)));
  const own=id=>String(id||"sem_aluno");
  const known=id=>["sem_aluno","local"].includes(own(id))||students.has(own(id));
  const seen=new Set();
  for(const row of drafts.prescriptions){
    if(!row||typeof row.studentId!=="string"||!known(row.studentId)||seen.has(row.studentId)||own(row.draft?.studentId)!==own(row.studentId))throw new Error("Rascunho de ficha com identidade inválida ou duplicada.");
    seen.add(row.studentId);egProNormalizeTrainingRecord(row.draft,true);
  }
  const d=drafts.active;
  if(d===null)return;
  if(!d||typeof d!=="object"||typeof d.sessionId!=="string"||!d.sessionId||typeof d.writeToken!=="string"||!d.writeToken||!known(d.studentId)||!Number.isFinite(Date.parse(d.startedAt))||!Number.isInteger(d.dayIdx)||!Number.isInteger(d.focusExIdx))throw new Error("Rascunho de sessão com identidade ou data inválida.");
  if(stores.sessions.some(x=>x.id===d.sessionId))throw new Error("Rascunho já concluído: restauração bloqueada para evitar duplicação.");
  if(!d.prescription||d.prescription.id!==d.prescId||own(d.prescription.studentId)!==own(d.studentId)||!stores.prescriptions.some(p=>p.id===d.prescId&&own(p.studentId)===own(d.studentId)))throw new Error("Rascunho vinculado a ficha/aluno incompatível.");
  const p=egProNormalizeTrainingRecord(d.prescription,true), day=p.days[d.dayIdx];
  if(!day||d.focusExIdx<0||d.focusExIdx>=day.exercises.length)throw new Error("Dia ou exercício do rascunho inválido.");
  const validKeys=new Set(day.exercises.flatMap(ex=>ex.sets.map((_,i)=>`${d.dayIdx}::${ex.id}_${i}`)));
  const validEx=new Set(day.exercises.map(ex=>`${d.dayIdx}::${ex.id}`));
  for (const name of ["completedSets","setEdits"])if(!d[name]||typeof d[name]!=="object"||Array.isArray(d[name])||Object.keys(d[name]).some(k=>!validKeys.has(k)))throw new Error("Séries do rascunho inválidas.");
  if(!d.substitutions||typeof d.substitutions!=="object"||Array.isArray(d.substitutions)||Object.keys(d.substitutions).some(k=>!validEx.has(k)))throw new Error("Substituições do rascunho inválidas.");
  if(Object.values(d.completedSets).some(v=>typeof v!=="boolean"))throw new Error("Estado de série inválido.");
  for(const ex of day.exercises) for(let i=0;i<ex.sets.length;i++){const key=`${d.dayIdx}::${ex.id}_${i}`;if(d.completedSets[key])egProExecutionSet(egProExecutionSubstitution(ex,d.substitutions[`${d.dayIdx}::${ex.id}`]),ex.sets[i],d.setEdits[key],true);}
  if(d.appointmentId&&!stores.agenda.some(a=>a.id===d.appointmentId&&own(a.studentId)===own(d.studentId)))throw new Error("Compromisso do rascunho incompatível.");
}
async function egProReadRestoreJournal() {const rows=await egProGetAll(EG_PRO_RESTORE_JOURNAL,EG_PRO_DB_NAME,true);return rows.find(x=>x.id==="pending")||null;}
async function egProClearRestoreJournal(){await egProTx(EG_PRO_RESTORE_JOURNAL,"readwrite",st=>st.delete("pending"));}
async function egProReplaceProStores(stores,dbName=EG_PRO_DB_NAME,normalize=false) {
  const db=await egProOpenDB(dbName);
  await new Promise((resolve,reject)=>{
    const tx=db.transaction(EG_PRO_STORES,"readwrite");
    for(const s of EG_PRO_STORES){const st=tx.objectStore(s);st.clear();for(const row of stores[s])st.put(normalize&&["programs","prescriptions"].includes(s)?egProNormalizeTrainingRecord(row,true):row);}
    tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error||new Error("Falha no commit Pro."));};tx.onabort=()=>{db.close();reject(tx.error||new Error("Commit Pro abortado."));};
  });
}
function egProRestorePrefsRaw(j) {
  for(const [k,v] of [[EG_PRO_CATALOG_FAVS_KEY,j.prevFavoritesRaw],[EG_PRO_PROFILE_KEY,j.prevModuleProfileRaw]]) {
    if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);
  }
  egProRestoreRawDraftSnapshot(j.prevDraftsRaw);
  if(j.prevSettings&&typeof G6==="function"){G6(j.prevSettings);if(typeof R6==="function")R6(j.prevSettings.appTheme,j.prevSettings.accentColor,j.prevSettings.uiDensity);}
}
/** A camada nativa é a fonte canônica do cadastro e do arquivamento.
 * Leitura integral inclui arquivados sem reativar nem reatribuir histórico. */
async function egProListAllStudents() {
  return iCe(e5, ["students"], "readonly", (tx,done,fail)=>{
    const req=tx.objectStore("students").getAll();
    req.onsuccess=()=>done(req.result.sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")||a.id.localeCompare(b.id)));
    req.onerror=()=>fail(req.error);
  });
}
/** Situação operacional local; arquivamento legado é apresentado como inatividade.
 * O metadado bloqueado é preservado mesmo quando a camada nativa usa archivedAt. */
function egProStudentStatus(student,meta={}){
  if(meta?.status==="bloqueado")return "bloqueado";
  if(student?.archivedAt||student?.archived||["inativo","arquivado"].includes(meta?.status))return "inativo";
  return "ativo";
}
const egProStudentStatusLabel=status=>({ativo:"Ativo",inativo:"Inativo",bloqueado:"Bloqueado"})[status]||"Inativo";
async function egProListOperationalStudents(){
  const [students,metas]=await Promise.all([egProListAllStudents(),egProGetAll("student_meta")]);
  const byId=new Map(metas.map(m=>[String(m.studentId||m.id),m]));
  return students.filter(s=>egProStudentStatus(s,byId.get(String(s.id)))==="ativo");
}
async function egProRequireActiveStudent(studentId){
  const [students,meta]=await Promise.all([egProListAllStudents(),egProGetByStudent("student_meta",studentId)]);
  const student=students.find(x=>String(x.id)===String(studentId));
  if(!student)throw new Error("Aluno inexistente.");
  const status=egProStudentStatus(student,meta[0]||{});
  if(status!=="ativo")throw new Error("Aluno "+status+"; reative ou desbloqueie antes de iniciar nova operação.");
  return student;
}
async function egProWriteNativeProfile(student, requireIdle=false) {
  return iCe(e5, ["students","training"], "readwrite", (tx,done,fail)=>{
    const st=tx.objectStore("students"), req=st.get(student.id);
    req.onsuccess=()=>{
      if(!req.result || req.result.createdAt!==student.createdAt)return fail(new Error("Identidade do aluno mudou; operação cancelada."));
      const tr=tx.objectStore("training").get(student.id);
      tr.onsuccess=()=>{
        if(!tr.result || tr.result.id!==student.id)return fail(new Error("Histórico do aluno ausente ou divergente."));
        if(requireIdle && tr.result.state?.active)return fail(new Error("Finalize ou descarte o treino antes de inativar ou bloquear."));
        st.put(student);done(student);
      };
      tr.onerror=()=>fail(tr.error);
    };
    req.onerror=()=>fail(req.error);
  });
}
async function egProRecoverStudentProfile(j) {
  if(!j.previousStudent?.id || (j.previousMeta && j.previousMeta.id!==j.previousStudent.id))throw new Error("Diário de cadastro inválido.");
  await egProWriteNativeProfile(j.previousStudent);
  await egProTx("student_meta","readwrite",st=>j.previousMeta?st.put(j.previousMeta):st.delete(j.previousStudent.id));
  await egProClearRestoreJournal();
  egProNotifySync("student_meta","profile-rollback");
  return true;
}
async function egProSaveStudentProfile(meta) {
  return egProWithRestoreLock(async()=>{
    const previousStudent=(await egProListAllStudents()).find(x=>x.id===meta.studentId);
    if(!previousStudent || meta.id!==previousStudent.id)throw new Error("Aluno não encontrado ou identidade divergente.");
    const previousMeta=await egProTx("student_meta","readonly",st=>st.get(meta.id));
    // Uma edição de perfil não deve apagar avaliações importadas por outro contexto.
    if(previousMeta){
      for(const key of ["externalAssessments","edxHistory","edxUndo"]){if(Object.prototype.hasOwnProperty.call(previousMeta,key))meta={...meta,[key]:previousMeta[key]};else delete meta[key];}
    }
    const anteriorStatus=egProStudentStatus(previousStudent,previousMeta||{});
    const nextStatus=meta.status==="arquivado"?"inativo":meta.status;
    if(!["ativo","inativo","bloqueado"].includes(nextStatus))throw new Error("Situação do aluno inválida.");
    const changed=anteriorStatus!==nextStatus;
    meta={...meta,status:nextStatus,statusChangedAt:changed?new Date().toISOString():(previousMeta?.statusChangedAt||previousStudent.archivedAt||meta.statusChangedAt||""),statusReason:changed?String(meta.statusReason||"").trim().slice(0,300):String(previousMeta?.statusReason||meta.statusReason||"").trim().slice(0,300)};
    const archived=nextStatus!=="ativo";
    const changeArchive=archived!==Boolean(previousStudent.archivedAt);
    const draft=egProReadDraftPayload().active;
    if(archived && changeArchive && draft?.studentId===meta.id)throw new Error("Finalize ou descarte o atendimento em andamento antes de inativar ou bloquear.");
    const nextNative={...previousStudent,name:meta.fullName,goals:meta.primaryGoal,restrictions:meta.restrictions,notes:meta.quickNotes,
      archivedAt:archived?(previousStudent.archivedAt||new Date().toISOString()):null};
    const journal={id:"pending",kind:"student-profile-v1",previousStudent,previousMeta:previousMeta||null};
    await egProPut(EG_PRO_RESTORE_JOURNAL,journal);
    try {
      await egProWriteNativeProfile(nextNative,archived && changeArchive);
      const saved=await egProPut("student_meta",meta);
      await egProClearRestoreJournal();
      egProNotifySync("student_meta","profile-saved");
      return {meta:saved,student:nextNative};
    }catch(err){
      await egProRecoverStudentProfile(journal);
      throw err;
    }
  });
}
async function egProRecoverRestoreJournal() {
  const j=await egProReadRestoreJournal();
  if(!j)return false;
  if(j.kind==="student-profile-v1")return egProRecoverStudentProfile(j);
  if(j.kind!=="restore-v1"||!j.snapshot||!j.prevLegacy||!Array.isArray(j.prevDraftsRaw))throw new Error("Diário de restauração inválido; preserve armazenamento para recuperação.");
  // Idempotente: mesmo após nova interrupção, o snapshot anterior continua disponível no diário.
  await egProReplaceProStores(j.snapshot);
  await egProReplaceLegacySnapshot(j.prevLegacy);vv(j.prevLibrary);
  egProRestorePrefsRaw(j);
  if(j.prevSettings)await egProPersistPreferences(W6());
  await egProReplaceDurableDraft(egProReadDraftPayload().active);
  await egProReplacePrescriptionDraftJournal();
  await egProClearRestoreJournal();
  egProNotifySync("all","rollback-recovered");
  return true;
}
async function egProInitStorage() {
  if(!egProStartupPromise)egProStartupPromise=(async()=>{
    const pending=await egProReadRestoreJournal();
    if(pending){
      if(!navigator.locks)throw new Error("Este navegador não oferece bloqueio seguro para recuperar a restauração. Abra em navegador compatível.");
      await navigator.locks.request(EG_PRO_RESTORE_LOCK,()=>egProRecoverRestoreJournal());
    }
    await egProAcquireUiLease();
    await egProHydrateDurableDraft();
    await egProHydratePrescriptionDrafts();
    await egProHydratePreferences();
    return true;
  })();
  return egProStartupPromise;
}
async function egProWithRestoreLock(fn) {
  if(!navigator.locks) throw new Error("Restauração integral exige navegador com bloqueio entre abas; seus dados permanecem intactos.");
  if(egProRestoring)throw new Error("Já existe restauração em andamento.");
  egProRestoring=true;
  let recoverFailed=false, released=false;
  try {
    await egProInitStorage();
    await egProReleaseUiLease();
    released=true;
    return await navigator.locks.request(EG_PRO_RESTORE_LOCK,{ifAvailable:true},async lock=>{
      if(!lock)throw new Error("Feche as outras abas do EvoluGym antes de restaurar. Nenhum dado alterado.");
      await egProRecoverRestoreJournal();
      return await fn();
    });
  } catch(e){recoverFailed=Boolean(await egProReadRestoreJournal().catch(()=>true));throw e;}
  finally {egProRestoring=false;if(recoverFailed)location.reload();else if(released)await egProAcquireUiLease();}
}

async function egProExportBackup(dbName = EG_PRO_DB_NAME, opts = {}) {
  if(dbName===EG_PRO_DB_NAME){
    await egProPrescriptionDraftChain;
    await egProDraftWriteChain;
    // Não emitir uma cópia integral incompleta quando a camada local divergir
    // da gravação durável já confirmada. Reabrir permite hidratar o diário.
    const rows=await egProGetAll(EG_PRO_ACTIVE_DRAFT_STORE,EG_PRO_DB_NAME,true);
    const prefix="prescription:"+EG_PRO_DRAFT_PREFIX;
    for(const row of rows.filter(x=>x.id.startsWith(prefix))){
      const key=row.id.slice("prescription:".length);
      if(localStorage.getItem(key)!==row.raw)
        throw new Error("Rascunho local divergente do diário. Reabra o aplicativo antes de exportar.");
    }
    const active=rows.find(x=>x.id==="active");
    if(active?.draft&&!localStorage.getItem(EG_PRO_SESSION_DRAFT_STORAGE))
      throw new Error("Atendimento durável ausente da camada local. Reabra antes de exportar.");
  }
  const data = await (async()=>{
    const db=await egProOpenDB(dbName);
    return new Promise((resolve,reject)=>{
      const rows={},tx=db.transaction(EG_PRO_STORES,"readonly");
      for(const name of EG_PRO_STORES){const req=tx.objectStore(name).getAll();req.onsuccess=()=>{rows[name]=req.result;};}
      tx.oncomplete=()=>{db.close();resolve(Object.fromEntries(EG_PRO_STORES.map(name=>[name,rows[name]])));};
      tx.onabort=()=>{db.close();reject(tx.error||new Error("Leitura do backup interrompida."));};
    });
  })();
  const counts=Object.fromEntries(EG_PRO_STORES.map(name=>[name,data[name].length]));
  let legacy = null;
  if (opts.includeLegacy !== false && dbName === EG_PRO_DB_NAME) {
    if (typeof a5 !== "function") throw new Error("Banco de alunos indisponível; backup integral não gerado.");
    try {
      const leg = await a5();
      legacy = {
        rowsCount: Array.isArray(leg?.rows) ? leg.rows.length : 0,
        mediaCount: Array.isArray(leg?.media) ? leg.media.length : 0,
        rows: Array.isArray(leg?.rows) ? leg.rows : [],
        library: typeof gv === "function" ? gv() : null,
        media: Array.isArray(leg?.media) ? leg.media : []
      };
    } catch (err) {
      throw new Error("Não foi possível exportar alunos e mídias: " + (err?.message || err));
    }
  }
  const payload = {
    schema: "evolugym-pro-v2",
    schemaVersion: "2.3",
    drafts: dbName===EG_PRO_DB_NAME ? egProReadDraftPayload() : {active:null,prescriptions:[]},
    catalogFavorites: dbName === EG_PRO_DB_NAME ? Array.from(egProLoadFavSet()).sort() : [],
    revision: typeof k === "string" ? k : "0.1-R200",
    exportedAt: new Date().toISOString(),
    moduleProfile: egProGetModuleProfile(),
    settings: typeof W6 === "function" ? W6() : {},
    counts,
    stores: data,
    legacy
  };
  if (dbName===EG_PRO_DB_NAME)egProValidateDraftPayload(payload.drafts,payload.stores,payload.legacy);
  const body = JSON.stringify(payload);
  const checksum = await egProSha256(body);
  if (!/^[a-f0-9]{64}$/i.test(checksum)) throw new Error("SHA-256 indisponível; backup não gerado.");
  return JSON.stringify({ ...payload, checksum }, null, 2);
}

// R232 — Envelope autenticado: preserva exatamente o backup integral já validado e seu checksum.
// Senha nunca persistida. PBKDF2-SHA256 com salt aleatório e AES-256-GCM, IV novo por exportação.
const EG_PRO_ENCRYPTED_FORMAT="evolugym-pro-encrypted-v1", EG_PRO_KDF_ITERATIONS=310000;
function egProBytesBase64(bytes){let out="";for(let i=0;i<bytes.length;i+=32768)out+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(out);}
function egProBase64Bytes(text){if(typeof text!=="string"||!text||!/^[A-Za-z0-9+/]*={0,2}$/.test(text)||text.length%4)throw new Error("Envelope criptografado inválido.");return Uint8Array.from(atob(text),v=>v.charCodeAt(0));}
async function egProBackupKey(password,salt){
  if(!crypto.subtle)throw new Error("Criptografia indisponível neste navegador.");
  if(typeof password!=="string"||password.length<8||password.length>256)throw new Error("Informe senha de 8 a 256 caracteres.");
  const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:EG_PRO_KDF_ITERATIONS,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function egProEncryptBackup(text,password){
  await egProPreviewBackup(text);
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await egProBackupKey(password,salt);
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(EG_PRO_ENCRYPTED_FORMAT)},key,new TextEncoder().encode(text));
  return JSON.stringify({format:EG_PRO_ENCRYPTED_FORMAT,kdf:"PBKDF2-SHA256",iterations:EG_PRO_KDF_ITERATIONS,algorithm:"AES-256-GCM",salt:egProBytesBase64(salt),iv:egProBytesBase64(iv),ciphertext:egProBytesBase64(new Uint8Array(cipher))});
}
async function egProDecryptBackup(text,password){
  let obj;try{obj=typeof text==="string"?JSON.parse(text):text;}catch{throw new Error("Arquivo JSON inválido.");}
  if(obj?.format!==EG_PRO_ENCRYPTED_FORMAT)return typeof text==="string"?text:JSON.stringify(text);
  if(obj.kdf!=="PBKDF2-SHA256"||obj.iterations!==EG_PRO_KDF_ITERATIONS||obj.algorithm!=="AES-256-GCM")throw new Error("Parâmetros do envelope incompatíveis.");
  const salt=egProBase64Bytes(obj.salt),iv=egProBase64Bytes(obj.iv),cipher=egProBase64Bytes(obj.ciphertext);
  if(salt.length!==16||iv.length!==12||cipher.length<16)throw new Error("Envelope criptografado inválido.");
  try{
    const key=await egProBackupKey(password,salt),raw=await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(EG_PRO_ENCRYPTED_FORMAT)},key,cipher);
    const plain=new TextDecoder("utf-8",{fatal:true}).decode(raw);await egProPreviewBackup(plain);return plain;
  }catch{throw new Error("Senha incorreta ou backup criptografado adulterado. Nenhum dado alterado.");}
}

/**
 * Prévia e validação prévia sem alterar nenhum dado (R143).
 * Coleção ausente NÃO é tratada como coleção vazia; checksum ausente em v2 é rejeitado.
 */
async function egProPreviewBackup(jsonText) {
  let parsed;
  try {
    parsed = typeof jsonText === "string" ? JSON.parse(jsonText) : jsonText;
  } catch {
    throw new Error("Arquivo de backup JSON inválido ou truncado.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Estrutura de backup inválida.");
  }
  // Caminho explícito para backup legado EvoluGym v1 (sem schema evolugym-pro-v2)
  if (parsed.format && parsed.payload && !parsed.schema) {
    return {
      format: "legacy-evolugym-v1",
      compatible: true,
      checksumPresent: Boolean(parsed.sha256),
      exportedAt: parsed.payload.exportedAt || null,
      counts: { legacyStudents: Array.isArray(parsed.payload.rows) ? parsed.payload.rows.length : 0 },
      note: "Backup legado EvoluGym v1 identificado. Use a restauração geral legada ou importe com confirmação."
    };
  }
  if (parsed.schema !== "evolugym-pro-v2" || !parsed.stores || typeof parsed.stores !== "object") {
    throw new Error("Estrutura de backup incompatível com EvoluGym Professional 2.0.");
  }
  if (parsed.schemaVersion && !["2.0","2.1","2.2","2.3"].includes(String(parsed.schemaVersion))) throw new Error("Versão do esquema de backup não suportada.");
  // R143: SHA-256 obrigatório no formato v2 (rejeita checksum ausente ou divergente)
  if (typeof parsed.checksum !== "string" || !/^[a-f0-9]{64}$/i.test(parsed.checksum)) {
    throw new Error("Checksum SHA-256 ausente. Backup v2 exige checksum obrigatório para validação de integridade.");
  }
  if (parsed.checksum !== "unavailable") {
    const copy = { ...parsed };
    delete copy.checksum;
    const expected = await egProSha256(JSON.stringify(copy));
    if (expected !== parsed.checksum) {
      throw new Error("Falha de integridade (SHA-256 divergente). Arquivo adulterado ou corrompido.");
    }
  }
  if (parsed.catalogFavorites !== undefined && (!Array.isArray(parsed.catalogFavorites) ||
      parsed.catalogFavorites.some(id => typeof id !== "string" || !id.trim()) ||
      new Set(parsed.catalogFavorites).size !== parsed.catalogFavorites.length)) {
    throw new Error("Favoritos de catálogo inválidos ou duplicados.");
  }
  if (["2.2","2.3"].includes(parsed.schemaVersion) && !Array.isArray(parsed.catalogFavorites)) throw new Error("Backup 2.2 sem favoritos.");
  // R143: Coleção ausente ≠ coleção vazia — todas as coleções obrigatórias devem existir como arrays
  const missingStores = [];
  const counts = {};
  for (const s of EG_PRO_STORES) {
    if (!Object.prototype.hasOwnProperty.call(parsed.stores, s) || !Array.isArray(parsed.stores[s])) {
      missingStores.push(s);
    } else {
      counts[s] = parsed.stores[s].length;
    }
  }
  if (missingStores.length > 0) {
    throw new Error(`Backup incompleto: coleção(ões) obrigatória(s) ausente(s): ${missingStores.join(", ")}.`);
  }
  // Validação de registros em staging (IDs obrigatórios e ausência de duplicatas)
  for (const s of EG_PRO_STORES) {
    const seen = new Set();
    for (const row of parsed.stores[s]) {
      if (!row || typeof row !== "object" || typeof row.id !== "string" || !row.id.trim()) {
        throw new Error(`Registro inválido ou sem ID na coleção "${s}".`);
      }
      if (seen.has(row.id)) {
        throw new Error(`ID duplicado "${row.id}" encontrado na coleção "${s}".`);
      }
      seen.add(row.id);
      if (["prescriptions", "programs"].includes(s)) egProNormalizeTrainingRecord(row, true);
      if (s==="custom_exercises" && row.media != null) egProValidateCustomMedia(row.media);
      if(s==="student_meta")egProValidateStoredEdx(row);
    }
  }
  // R198: valida as duas camadas antes de alterar qualquer store.
  if (parsed.legacy != null) {
    const leg = parsed.legacy;
    if (!Array.isArray(leg.rows) || !Array.isArray(leg.media) || leg.rowsCount !== leg.rows.length || leg.mediaCount !== leg.media.length || !leg.library) throw new Error("Backup de alunos/mídias incompleto.");
    L8(leg.rows);
    Tr(leg.media, R8(leg.rows, leg.library));
    const students = new Set(leg.rows.map(r => r.student.id));
    for (const st of ["student_meta","prescriptions","sessions","cycles","agenda","feedbacks","checkins"]) {
      for (const row of parsed.stores[st]) if (row.studentId && !["local","sem_aluno"].includes(row.studentId) && !students.has(row.studentId)) throw new Error("Registro vinculado a aluno ausente: " + st);
    }
  }
  egPerfValidateBackup(parsed.stores);
  if (parsed.schemaVersion==="2.3" || parsed.drafts!==undefined)egProValidateDraftPayload(parsed.drafts,parsed.stores,parsed.legacy);
  return {
    format: "evolugym-pro-v2",
    schemaVersion: parsed.schemaVersion || "2.0",
    revision: parsed.revision || "desconhecida",
    exportedAt: parsed.exportedAt || null,
    checksumValid: true,
    counts,
    legacyStudents: parsed.legacy?.rowsCount || 0,
    parsed
  };
}

/** Histórico integral local: três últimas cópias, transação única e validação
 * do mesmo formato exportado. Nunca incluir o histórico recursivamente no backup. */
async function egProBackupHistoryList() {
  const rows=await egProGetAll(EG_PRO_BACKUP_HISTORY,EG_PRO_DB_NAME,true);
  return rows.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id)).map(({text,...meta})=>meta);
}
async function egProBackupHistoryGet(id) {
  return egProTx(EG_PRO_BACKUP_HISTORY,"readonly",st=>st.get(id));
}
async function egProBackupHistorySave(text, kind="manual") {
  const preview=await egProPreviewBackup(text);
  if(preview.format!=="evolugym-pro-v2"||!preview.checksumValid)throw new Error("Cópia integral inválida.");
  const row={id:egProUid("bkp"),kind,createdAt:new Date().toISOString(),localDate:egProLocalDateIso(),
    bytes:new Blob([text]).size,checksum:preview.parsed.checksum,revision:preview.parsed.revision,
    students:preview.legacyStudents,records:Object.values(preview.counts).reduce((a,b)=>a+b,0),text};
  const db=await egProOpenDB();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction(EG_PRO_BACKUP_HISTORY,"readwrite"),store=tx.objectStore(EG_PRO_BACKUP_HISTORY);
    const get=store.getAll();
    get.onsuccess=()=>{
      const all=[...get.result,row].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
      // Inserção e retenção atômicas; uma falha de quota conserva cópias anteriores.
      store.put(row);
      for(const old of all.slice(3))store.delete(old.id);
    };
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onabort=()=>{db.close();reject(tx.error||new Error("Não foi possível guardar a cópia local."));};
  });
  window.dispatchEvent(new Event("eg-pro-backup-history"));
  return row;
}
let egProAutoBackupPending=null;
async function egProMaybeAutoBackup() {
  if(!W6().autoBackup||egProRestoring||!navigator.locks)return false;
  if(egProAutoBackupPending)return egProAutoBackupPending;
  egProAutoBackupPending=navigator.locks.request("eg-pro-backup-history",{ifAvailable:true},async lock=>{
    if(!lock || !W6().autoBackup || egProRestoring)return false;
    const day=egProLocalDateIso();
    const pending=localStorage.getItem(EG_R243_PENDING_BACKUP);
    if(!pending&&localStorage.getItem("eg_pro_auto_backup_day")===day)return false;
    try {
      const text=await egProExportBackup();
      if(egProRestoring || await egProReadRestoreJournal())return false;
      await egProBackupHistorySave(text,"automatico");
      localStorage.setItem("eg_pro_auto_backup_day",day);
      if(pending&&localStorage.getItem(EG_R243_PENDING_BACKUP)===pending)localStorage.removeItem(EG_R243_PENDING_BACKUP);
      localStorage.removeItem("eg_pro_auto_backup_failure");
      window.dispatchEvent(new Event("eg-pro-backup-history"));
      return true;
    }catch(err){
      try { localStorage.setItem("eg_pro_auto_backup_failure","Não foi possível confirmar a cópia automática. Exporte manualmente."); } catch { console.warn("Não foi possível registrar falha da cópia automática.",err); }
      window.dispatchEvent(new Event("eg-pro-backup-history"));
      return false;
    }
  }).finally(()=>{egProAutoBackupPending=null;});
  return egProAutoBackupPending;
}
/** R198 — Substituição validada da camada nativa sem recriar IDs nem revisões. */
async function egProReplaceLegacySnapshot(legacy) {
  if (typeof iCe !== "function" || typeof e5 !== "string") throw new Error("Armazenamento nativo indisponível.");
  L8(legacy.rows); Tr(legacy.media);
  return iCe(e5, ["students","training","media"], "readwrite", (tx, done) => {
    const students = tx.objectStore("students"), training = tx.objectStore("training"), media = tx.objectStore("media");
    students.clear(); training.clear(); media.clear();
    for (const row of legacy.rows) { students.put(row.student); training.put(row.training); }
    for (const item of legacy.media) media.put(item);
    done(true);
  });
}

/**
 * Restauração integral com staging, snapshot prévio, commit controlado e rollback explícito (R143).
 */
async function egProImportBackup(jsonText, dbName = EG_PRO_DB_NAME, opts = {}) {
  if(dbName===EG_PRO_DB_NAME)return egProWithRestoreLock(()=>egProImportBackupUnlocked(jsonText,dbName,opts));
  return egProImportBackupUnlocked(jsonText,dbName,opts);
}
async function egProImportBackupUnlocked(jsonText, dbName, opts) {
  const preview = await egProPreviewBackup(jsonText);
  if (preview.format !== "evolugym-pro-v2") {
    throw new Error("Arquivo é um backup legado v1; utilize o fluxo de restauração legada em Dados e backup.");
  }
  const parsed = preview.parsed;
  if (opts.injectFailureAt === "staging") {
    throw new Error("Falha injetada na etapa de staging (nenhum dado foi alterado).");
  }

  // Snapshot prévio integral para rollback real
  const snapshot = {};
  for (const s of EG_PRO_STORES) {
    snapshot[s] = await egProGetAll(s, dbName, true);
  }
  const live = dbName === EG_PRO_DB_NAME;
  if (live && !parsed.legacy) throw new Error("Backup sem camada de alunos/mídias; restauração integral bloqueada.");
  const prevLegacy = live ? await a5() : null;
  const prevLibrary = live ? gv() : null;
  let legacyChanged = false;
  const prevFavoritesRaw = live ? localStorage.getItem(EG_PRO_CATALOG_FAVS_KEY) : null;
  const prevModuleProfileRaw = live ? localStorage.getItem(EG_PRO_PROFILE_KEY) : null;
  const prevSettings = typeof W6 === "function" ? W6() : null;
  if(live){
    await egProPrescriptionDraftChain;
    await egProDraftWriteChain;
    egProReadDraftPayload();
    const j={id:"pending",kind:"restore-v1",snapshot,prevLegacy,prevLibrary,prevFavoritesRaw,prevModuleProfileRaw,prevSettings,prevDraftsRaw:egProRawDraftSnapshot()};
    await egProTx(EG_PRO_RESTORE_JOURNAL,"readwrite",st=>st.add(j));
  }

  try {
    if (opts.injectFailureAt === "commit") {
      throw new Error("Falha injetada durante commit em IndexedDB.");
    }
    const db = await egProOpenDB(dbName);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(EG_PRO_STORES, "readwrite");
      for (const s of EG_PRO_STORES) {
        const store = tx.objectStore(s);
        store.clear();
        for (const row of parsed.stores[s]) {
          store.put(["prescriptions", "programs"].includes(s) ? egProNormalizeTrainingRecord(row, true) : row);
        }
      }
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Erro ao gravar restauração.")); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error("Restauração abortada.")); };
    });

    if (live && opts.injectFailureAt==="crashAfterPro") {window.__egProCrashStage="after-pro";await new Promise(()=>{});}
    if (live) {
      await egProReplaceLegacySnapshot(parsed.legacy);
      legacyChanged = true;
      vv(R8(parsed.legacy.rows, parsed.legacy.library));
    }
    if (live && opts.injectFailureAt==="crashAfterLegacy") {window.__egProCrashStage="after-legacy";await new Promise(()=>{});}
    if (live && Array.isArray(parsed.catalogFavorites)) {
      // O campo só está presente nos backups 2.2+: preservar compatibilidade com 2.1.
      localStorage.setItem(EG_PRO_CATALOG_FAVS_KEY,JSON.stringify(parsed.catalogFavorites));
    }
    if (opts.injectFailureAt === "settings") {
      throw new Error("Falha injetada na aplicação de preferências.");
    }
    if (live && parsed.moduleProfile) {
      egProSaveModuleProfile(parsed.moduleProfile.mode, parsed.moduleProfile.enabled);
    }
    if (live && parsed.settings && typeof G6 === "function") {
      // R143: Não silenciar erro de configuração — se falhar, aciona rollback completo
      G6(parsed.settings);
      await egProPersistPreferences(W6());
      if (typeof R6 === "function") {
        R6(parsed.settings.appTheme, parsed.settings.accentColor, parsed.settings.uiDensity);
      }
    }
    if (live) {
      // Em versões antigas, a ausência do rascunho é explícita: a restauração integral
      // não carrega rascunhos locais que podem pertencer à base substituída.
      egProApplyDraftPayload(parsed.drafts || {active:null,prescriptions:[]});
      await egProReplaceDurableDraft(egProReadDraftPayload().active);
  await egProReplacePrescriptionDraftJournal();
      await egProClearRestoreJournal();
      egProNotifySync("all", "restore");
    }
    return { ok: true, restoredCounts: preview.counts, revision: preview.revision };
  } catch (err) {
    if(live){
      try{await egProRecoverRestoreJournal();}
      catch(recoverErr){throw new Error(`${err.message}. Diário mantido: recuperação deverá ser concluída ao reabrir.`);}
      throw new Error(`${err?.message || "Erro na restauração."} Rollback concluído com sucesso: dados originais preservados.`);
    }
    // Rollback explícito integral (IndexedDB + moduleProfile + settings)
    let rollbackOk = true;
    try {
      const db = await egProOpenDB(dbName);
      await new Promise((resolve, reject) => {
        const tx = db.transaction(EG_PRO_STORES, "readwrite");
        for (const s of EG_PRO_STORES) {
          const store = tx.objectStore(s);
          store.clear();
          for (const row of snapshot[s]) store.put(row);
        }
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error || new Error("Erro no rollback IndexedDB.")); };
      });
    } catch { rollbackOk = false; }
    try {
      if (legacyChanged) { await egProReplaceLegacySnapshot(prevLegacy); vv(prevLibrary); }
    } catch { rollbackOk = false; }
    try {
      if (live) {
        if (prevFavoritesRaw === null) localStorage.removeItem(EG_PRO_CATALOG_FAVS_KEY);
        else localStorage.setItem(EG_PRO_CATALOG_FAVS_KEY,prevFavoritesRaw);
        if (prevModuleProfileRaw === null) localStorage.removeItem(EG_PRO_PROFILE_KEY);
        else localStorage.setItem(EG_PRO_PROFILE_KEY, prevModuleProfileRaw);
      }
      if (live && prevSettings && typeof G6 === "function") {
        G6(prevSettings);
        await egProPersistPreferences(W6());
        if (typeof R6 === "function") R6(prevSettings.appTheme, prevSettings.accentColor, prevSettings.uiDensity);
      }
    } catch {
      rollbackOk = false;
    }
    const detail = rollbackOk
      ? "Rollback concluído com sucesso: dados originais preservados."
      : "ATENÇÃO: falha parcial no rollback; recarregue e verifique a integridade antes de continuar.";
    throw new Error(`${err?.message || "Erro na restauração."} ${detail}`);
  }
}

/* Exposição controlada para testes automatizados e diagnóstico interno (R150) */
globalThis.__EG_PRO__ = {
  version: typeof k !== "undefined" ? k : "0.1-R185",
  dbName: EG_PRO_DB_NAME,
  stores: EG_PRO_STORES,
  uid: egProUid,
  openDB: egProOpenDB,
  getAll: egProGetAll,
  getByStudent: egProGetByStudent,
  put: egProPut,
  delete: egProDelete,
  seedPrograms: egProSeedProgramsIfEmpty,
  calc1RM: egProCalc1RM,
  calcTUT: egProCalcTUT,
  trainer243: {normalizeProtocols:egR243NormalizeProtocols,applyProtocol:egR243ApplyProtocol,builtinProtocols:egR243BuiltinProtocols,quickSeries:egR243QuickSeries,muscleVolume:egR243MuscleVolume,equipmentIncrement:egR243EquipmentIncrement,progression:egProProgressionSuggestions},
  calcPlates: egProCalcPlates,
  analyzePrescription: egProAnalyzePrescription,
  calcAdherence: egProCalcAdherence,
  getModuleProfile: egProGetModuleProfile,
  saveModuleProfile: egProSaveModuleProfile,
  exportBackup: egProExportBackup,
  previewBackup: egProPreviewBackup,
  importBackup: egProImportBackup,
  checkIntegrity: egProCheckIntegrity,
  notifySync: egProNotifySync,
  onSync: egProOnSync
};




/* ==========================================================================
   R167 — Serviço Canônico de Catálogo de Exercícios (Fonte Única de Verdade)
   Unifica biblioteca validada do motor (532+ exercícios), personalizados
   legados (gv().custom), personalizados Pro (IndexedDB custom_exercises) e
   favoritos em uma única API usada por Biblioteca, Prescrição e Programas.
   ========================================================================== */
function egProMovementLabel(m) {return ({strength:"Força",calisthenics:"Calistenia",isometric:"Isometria",cardio:"Cardiovascular",stretching:"Alongamento",plyometrics:"Pliometria",powerlifting:"Levantamento de potência",weightlifting:"Levantamento de peso"})[m]||m;}
const EG_PRO_CATALOG_FAVS_KEY = "eg_pro_catalog_favs_v1";

// R177 — Sinônimos estritos de grupo muscular (não expandem termos específicos de exercício como "corda", "testa" ou "frances" para grupos inteiros)
const EG_PRO_CATALOG_SYNONYMS = {
  triceps: ["triceps"],
  biceps: ["biceps"],
  peitoral: ["peito", "peitoral"],
  costas: ["costas", "dorsal", "dorsais"],
  ombros: ["ombro", "ombros", "deltoide", "deltoides"],
  pernas: ["perna", "pernas", "coxa", "coxas", "membros inferiores"],
  cardio: ["cardio", "cardiovascular", "aerobio", "aerobico"],
  core: ["core", "abdomen", "abdominal", "abdominais"]
};

/**
 * Normaliza texto para busca insensível a acentos, caixa e espaços extras.
 */
/** R210 — Validação compartilhada do cadastro e diagnóstico, sem gravar nem alterar o nome. */
function egProValidateNewStudentName(value){
  const name=String(value??"").trim();
  return !name?"Informe o nome do aluno.":name.length>100?"O nome do aluno deve ter até 100 caracteres.":/[\p{Cc}\p{Cf}]/u.test(name)||!/[\p{L}]/u.test(name)?"Informe um nome válido.":"";
}
function egProNormText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** R194 — Desambigua homônimos sem modificar o nome ou o identificador cadastral. */
function egProStudentLabel(student, students) {
  const name = String(student?.name || "Aluno");
  const same = (students || []).filter(s => egProNormText(s.name) === egProNormText(name));
  if (same.length < 2) return name;
  const id = String(student.id || "");
  let size = 8;
  while (size < id.length && same.some(s => s.id !== student.id && String(s.id).slice(0, size) === id.slice(0, size))) size++;
  return `${name} · cód. ${id.slice(0, size)}`;
}

function egProLoadFavSet() {
  const out = new Set();
  try {
    const stored = localStorage.getItem(EG_PRO_CATALOG_FAVS_KEY);
    const raw = JSON.parse(stored || "[]");
    if (stored !== null && Array.isArray(raw)) {raw.forEach(id=>out.add(String(id))); return out;}
  } catch {}
  try {
    if (typeof gv === "function") {
      const lib = gv();
      if (lib && Array.isArray(lib.favorites)) lib.favorites.forEach(id => out.add(String(id)));
    }
  } catch {}
  return out;
}

function egProSaveFavSet(set) {
  const arr = Array.from(set);
  try {
    localStorage.setItem(EG_PRO_CATALOG_FAVS_KEY, JSON.stringify(arr));
  } catch {}
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("eg-pro-catalog-change", { detail: { favorites: arr } }));
    }
  } catch {}
}

const egProCatalogService = {
  _proCustomCache: [],

  normalize: egProNormText,

  /**
   * Atualiza o cache em memória de exercícios personalizados Pro (IndexedDB).
   */
  async syncCustomCache() {
    try {
      const list = await egProGetAll("custom_exercises");
      this._proCustomCache = Array.isArray(list) ? list : [];
    } catch {
      this._proCustomCache = [];
    }
    return this._proCustomCache;
  },

  /**
   * Retorna lista canônica deduplicada por ID contendo toda a base validada
   * (532+ exercícios do motor) + personalizados legados + personalizados Pro.
   */
  getAll(proCustoms, expanded = false) {
    const customsPro = Array.isArray(proCustoms) ? proCustoms : this._proCustomCache;
    const favSet = egProLoadFavSet();
    const byId = new Map();

    // 1. Base validada do motor + personalizados legados via Ev("")
    let coreList = [];
    try {
      if (typeof Ev === "function") {
        coreList = Ev("") || [];
      }
    } catch {
      coreList = [];
    }

    for (const e of coreList) {
      if (!e || !e.id) continue;
      const cid = String(e.id);
      if (byId.has(cid)) continue;
      let rawMeta = null;
      try {
        if (typeof Go === "function") rawMeta = Go(e.templateId || e.id) || null;
      } catch {}
      const isCardio = Boolean(
        (typeof as === "function" && rawMeta && as(rawMeta)) ||
        egProNormText(e.group).includes("cardio")
      );
      const nameNorm = egProNormText(e.name);
      const unilateral = Boolean(
        e.unilateral ||
        nameNorm.includes("unilateral") ||
        nameNorm.includes("alternad") ||
        nameNorm.includes("bulgaro")
      );
      byId.set(cid, {
        id: cid,
        name: String(e.name || "").trim(),
        muscle: String(e.group || "Geral").trim(),
        primaryMuscle: String(e.group || "Geral").trim(),
        secondaryMuscles: Array.isArray(e.secondary) ? e.secondary.slice() : [],
        equipment: String(e.equipment || "Outro").trim(),
        movement: isCardio ? "cardio" : String(rawMeta?.cat || "forca"),
        block: isCardio ? "cardiovascular" : "principal",
        unilateral,
        ...egProExerciseSemantics({name:e.name,equipment:e.equipment,movement:rawMeta?.cat}),
        guidance: String(e.guidance || "").trim(),
        aliases: rawMeta?.n ? [String(rawMeta.n)] : [],
        substitution: "",
        isCustom: Boolean(e.custom),
        favorite: favSet.has(cid),
        source: e.custom ? "legacy_custom" : "core"
      });
    }

    // 2. Exercícios personalizados Pro (IndexedDB custom_exercises)
    for (const c of customsPro) {
      if (!c || !c.name || c.archived) continue;
      const cid = String(c.id || egProUid("cex"));
      if (byId.has(cid)) continue;
      const muscle = String(c.primaryMuscle || c.muscle || "Geral").trim();
      const isCardio = egProNormText(muscle).includes("cardio");
      const aliases = String(c.synonyms || "")
        .split(/[,;]+/)
        .map(s => s.trim())
        .filter(Boolean);
      byId.set(cid, {
        id: cid,
        name: String(c.name || "").trim(),
        muscle,
        primaryMuscle: muscle,
        secondaryMuscles: c.secondaryMuscle ? [String(c.secondaryMuscle).trim()] : [],
        equipment: String(c.equipment || "Personalizado").trim(),
        movement: String(c.pattern || (isCardio ? "cardio" : "forca")),
        block: isCardio ? "cardiovascular" : "principal",
        unilateral: Boolean(c.unilateral),
        ...egProExerciseSemantics(c),
        guidance: String(c.cues || "").trim(),
        commonErrors: String(c.commonErrors || "").trim(),
        media: c.media ? egProValidateCustomMedia(c.media) : null,
        aliases,
        substitution: String(c.substitution || "").trim(),
        isCustom: true,
        favorite: favSet.has(cid),
        source: "pro_custom"
      });
    }

    // R233 — suplemento selecionável; mantém 532 canônicos e quaisquer IDs históricos.
    if(expanded){
      if(!this._trainerCache)this._trainerCache=EG_PRO_TRAINER_CATALOG_ROWS.map(([id,name,muscle,equipment,movement,secondaryMuscles,alias])=>({
        id,name,muscle,primaryMuscle:muscle,equipment,movement,secondaryMuscles,block:movement==="cardio"?"cardiovascular":"principal",
        unilateral:/unilateral|alternad|um braco|uma perna/.test(egProNormText(name)),...egProExerciseSemantics({name,equipment,movement,assisted:equipment==="Máquina assistida"}),
        guidance:"",aliases:alias?[alias]:[],substitution:"",isCustom:false,source:"trainer_r100"
      }));
      for(const e of this._trainerCache)if(!byId.has(e.id))byId.set(e.id,{...e,favorite:favSet.has(e.id)});
    }
    return Array.from(byId.values());
  },

  /**
   * Busca canônica sem acento com sinônimos e ranqueamento (exato/primário antes de secundário).
   */
  search(query = "", opts = {}) {
    const {
      group = "",
      equipment = "",
      movement = "",
      favoritesOnly = false,
      customOnly = false,
      proCustoms = undefined, expanded = false
    } = opts || {};

    const all = this.getAll(proCustoms,expanded);
    const groupsSet = new Set();
    const equipSet = new Set(), moveSet = new Set();
    for (const item of all) {
      if (item.muscle) groupsSet.add(item.muscle);
      if (item.equipment) equipSet.add(item.equipment);
      if (item.movement) moveSet.add(item.movement);
    }
    const groups = Array.from(groupsSet).sort((a, b) => a.localeCompare(b, "pt-BR"));
    const equipmentList = Array.from(equipSet).sort((a, b) => a.localeCompare(b, "pt-BR"));

    const qNorm = egProNormText(query);
    const tokens = qNorm ? qNorm.split(" ").filter(Boolean) : [];
    const groupNorm = egProNormText(group);
    const equipNorm = egProNormText(equipment);
    const movNorm = egProNormText(movement);

    // Expande sinônimos quando a consulta é um termo-chave conhecido
    const synonymTargets = [];
    if (qNorm) {
      for (const [canon, syns] of Object.entries(EG_PRO_CATALOG_SYNONYMS)) {
        if (syns.includes(qNorm) || canon === qNorm) {
          synonymTargets.push(canon);
        }
      }
    }

    const scored = [];
    for (const item of all) {
      if (groupNorm && egProNormText(item.muscle) !== groupNorm) continue;
      if (equipNorm && egProNormText(item.equipment) !== equipNorm) continue;
      if (movNorm && egProNormText(item.movement) !== movNorm) continue;
      if (favoritesOnly && !item.favorite) continue;
      if (customOnly && !item.isCustom) continue;

      if (!tokens.length) {
        scored.push({ item, score: (item.favorite ? 10 : 0) + (item.isCustom ? 5 : 0) });
        continue;
      }

      const nameN = egProNormText(item.name);
      const muscleN = egProNormText(item.muscle);
      const equipN = egProNormText(item.equipment);
      const secN = egProNormText((item.secondaryMuscles || []).join(" "));
      const aliasN = egProNormText((item.aliases || []).join(" "));
      const primaryBag = `${nameN} ${muscleN} ${equipN} ${aliasN}`;
      const fullBag = `${primaryBag} ${secN}`;

      const allInPrimary = tokens.every(t => primaryBag.includes(t));
      const allInFull = allInPrimary || tokens.every(t => fullBag.includes(t));
      const synonymHit = !allInFull && synonymTargets.some(st => muscleN.includes(st) || nameN.includes(st));

      if (!allInFull && !synonymHit) continue;

      let score = 0;
      if (nameN === qNorm) score += 1000;
      else if (nameN.startsWith(qNorm)) score += 600;
      if (muscleN === qNorm) score += 450;
      else if (tokens.every(t => muscleN.includes(t))) score += 380;
      if (tokens.every(t => nameN.includes(t))) score += 300;
      else if (allInPrimary) score += 180;
      else if (synonymHit) score += 120;
      else score += 40; // apenas músculo secundário -> sempre após primário e nome

      if (item.favorite) score += 20;
      scored.push({ item, score });
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.name.localeCompare(b.item.name, "pt-BR");
    });

    return {
      items: scored.map(x => x.item),
      total: scored.length,
      catalogTotal: all.length,
      groups,
      equipmentList, movementList:Array.from(moveSet).sort((a,b)=>a.localeCompare(b,"pt-BR"))
    };
  },

  /**
   * Alterna favorito por ID canônico, sincronizando com localStorage.
   */
  toggleFavorite(id) {
    const cid = String(id || "");
    if (!cid) return false;
    const set = egProLoadFavSet();
    let active;
    if (set.has(cid)) {
      set.delete(cid);
      active = false;
    } else {
      set.add(cid);
      active = true;
    }
    egProSaveFavSet(set);
    return active;
  },

  /**
   * Estatísticas auditáveis do catálogo canônico (usadas pelo Diagnóstico e QA).
   */
  getStats(proCustoms) {
    const all = this.getAll(proCustoms);
    const byGroup = {};
    const tricepsPrimaryIds = [];
    const tricepsSecondaryIds = [];
    let coreCount = 0;
    let legacyCustomCount = 0;
    let proCustomCount = 0;

    for (const ex of all) {
      byGroup[ex.muscle] = (byGroup[ex.muscle] || 0) + 1;
      if (ex.source === "core") coreCount++;
      else if (ex.source === "legacy_custom") legacyCustomCount++;
      else if (ex.source === "pro_custom") proCustomCount++;

      if (egProNormText(ex.muscle) === "triceps") {
        tricepsPrimaryIds.push(ex.id);
      } else if ((ex.secondaryMuscles || []).some(m => egProNormText(m) === "triceps")) {
        tricepsSecondaryIds.push(ex.id);
      }
    }

    return {
      total: all.length,
      coreCount,
      legacyCustomCount,
      proCustomCount,
      byGroup,
      tricepsPrimaryIds,
      tricepsSecondaryIds
    };
  }
};

if (typeof window !== "undefined") {
  window.egProCatalogService = egProCatalogService;
}


/**
 * R179 — Aplicação atômica de Programa a Aluno em transação única readwrite no IndexedDB.
 * Valida aluno, programa não vazio e datas, gera novos IDs de ficha/dias/exercícios,
 * desativa fichas anteriores do mesmo studentId e persiste a nova cópia independente.
 * Qualquer erro aborta a transação preservando integralmente a ficha anterior.
 */
async function egProApplyProgramAtomic(program, student, opts = {}, dbName = EG_PRO_DB_NAME) {
  const rows=await egProApplyProgramBatchAtomic(program,[student],opts,dbName);return rows[0];
}
async function egProApplyProgramBatchAtomic(program, students, opts={}, dbName=EG_PRO_DB_NAME){
  const targets=Array.isArray(students)?[...new Map(students.filter(Boolean).map(st=>[String(st.id||""),st])).values()]:[];
  if (!targets.length || targets.some(st=>!st.id)) {
    throw new Error("Selecione um aluno válido antes de aplicar o programa.");
  }
  if (!program || !program.id || !Array.isArray(program.days) || program.days.length === 0) {
    throw new Error("O programa selecionado não possui dias configurados.");
  }
  program = egProNormalizeTrainingRecord(program, true);
  const totalExercises = program.days.reduce((acc, d) => acc + ((d && Array.isArray(d.exercises)) ? d.exercises.length : 0), 0);
  if (totalExercises === 0) {
    throw new Error("Adicione pelo menos um exercício ao programa antes de aplicá-lo ao aluno.");
  }
  const startDate = String(opts.startDate || egProLocalDateIso()).slice(0, 10);
  const reviewDate = String(opts.reviewDate || "").slice(0, 10);
  if (!egProValidCivilDate(startDate)) {
    throw new Error("Data de início inválida.");
  }
  if (reviewDate && !egProValidCivilDate(reviewDate)) {
    throw new Error("Data de revisão inválida.");
  }
  if (reviewDate && reviewDate < startDate) {
    throw new Error("A data de revisão não pode ser anterior à data de início.");
  }

  if(dbName===EG_PRO_DB_NAME)for(const student of targets){
    const verified=(await egProListAllStudents()).find(x=>x.id===student.id);
    if(!verified)throw new Error("Aluno inexistente.");
    await egProRequireActiveStudent(student.id);
    if(program.demoDataset===EG_DEMO_TAG&&!egProIsDemoStudent(student.id,(await egProGetByStudent("student_meta",student.id))[0]))throw new Error("Programa demonstrativo não pode ser associado a aluno real.");
  }
  if(program.archived)throw new Error("Restaure o programa antes de aplicar.");
  const nowIso = new Date().toISOString();
  const copies=targets.map(student=>{
  const newPrescId = egProUid("presc");
  const clonedDays = program.days.map((d, dIdx) => ({
    id: egProUid("day"),
    name: d.name || d.label || `Treino ${String.fromCharCode(65 + (dIdx % 26))}`,
    exercises: (d.exercises || []).map(ex => ({
      ...JSON.parse(JSON.stringify(ex)),
      id: egProUid("ex"),
      catalogId: ex.catalogId || null,
      block: ex.block || (egProNormText(ex.muscle || "").includes("cardio") ? "cardiovascular" : "principal"),
      equipment: ex.equipment || "",
      unilateral: Boolean(ex.unilateral),
      method: ex.method || "tradicional",
      sets: (ex.sets || []).map(s => ({
        ...s,
        rest: s.rest ?? ex.restSec ?? 90,
        cadence: s.cadence ?? ex.cadence ?? "3-1-1-0"
      }))
    }))
  }));

  const newPresc = {
    id: newPrescId,
    studentId: String(student.id),
    studentNameSnapshot: String(student.name || ""),
    name: `${program.name} — ${student.name || "Aluno"}`,
    sourceProgramId: String(program.id),
    sourceProgramName: String(program.name || ""),
    sourceProgramVersion: Number(program.version) || 1,
    appliedAt: nowIso,
    startDate,
    reviewDate,
    active: true,
    version: 1,
    versions: [],
    days: clonedDays,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const check=egProAnalyzePrescription(newPresc);
  if(!check.valid)throw new Error("Corrija o programa antes de aplicar: "+check.errors.join(" "));
  return newPresc;});
  const db = await egProOpenDB(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["prescriptions"], "readwrite");
    const store = tx.objectStore("prescriptions");
    let aborted = false;

    tx.oncomplete = () => {
      db.close();
      if (!aborted) {
        if (dbName === EG_PRO_DB_NAME && typeof egProNotifySync === "function") {
          egProNotifySync("prescriptions");
        }
        resolve(copies);
      }
    };
    tx.onerror = () => reject(tx.error || new Error("Falha ao gravar ficha aplicada no IndexedDB."));
    tx.onabort = () => {db.close();reject(tx.error || new Error("Transação abortada (rollback concluído; ficha anterior preservada)."));};

    const getAllReq = store.getAll();
    getAllReq.onsuccess = () => {
      try {
        const all = getAllReq.result || [];
        const targetIds=new Set(copies.map(p=>p.studentId));
        if(!opts.allowCopy&&all.some(p=>targetIds.has(String(p.studentId))&&p.sourceProgramId===String(program.id)&&Number(p.sourceProgramVersion||1)===Number(program.version||1)&&!p.archived)){
          aborted=true;const err=new Error("Este programa e versão já foram associados. Confirme a criação de uma nova cópia.");err.code="EG_DUPLICATE_PROGRAM";reject(err);tx.abort();return;
        }
        const prevForStudent = all.filter(p => p && targetIds.has(String(p.studentId)) && p.active);
        for (const old of prevForStudent) {
          store.put({ ...old, active: false, updatedAt: nowIso });
        }
        if (opts.injectFailureAt === "before_insert") {
          aborted = true;
          tx.abort();
          return;
        }
        for(const copy of copies)store.put(copy);
        if (opts.injectFailureAt === "after_insert") {
          aborted = true;
          tx.abort();
          return;
        }
      } catch (err) {
        aborted = true;
        try { tx.abort(); } catch {}
        reject(err);
      }
    };
    getAllReq.onerror = () => {
      aborted = true;
      try { tx.abort(); } catch {}
      reject(getAllReq.error || new Error("Erro ao ler fichas existentes."));
    };
  });
}

// R234: compare-and-save do programa; snapshots completos anteriores (sem recursão).
async function egProSaveProgramVersion(record, expectedUpdatedAt, dbName=EG_PRO_DB_NAME){
  const item=egProNormalizeTrainingRecord(record,true),db=await egProOpenDB(dbName);
  return new Promise((resolve,reject)=>{
    let failure=null,saved=null;const tx=db.transaction("programs","readwrite"),store=tx.objectStore("programs"),q=store.get(item.id);
    q.onsuccess=()=>{try{
      const old=q.result;if(!old||old.updatedAt!==expectedUpdatedAt)throw new Error("Programa alterado por outro contexto. Reabra o editor.");
      const {versions,...snapshot}=old;
      saved={...item,version:Number(old.version||1)+1,versions:[...(versions||[]),{version:Number(old.version||1),savedAt:old.updatedAt||new Date().toISOString(),snapshot:structuredClone(snapshot)}],updatedAt:new Date().toISOString()};
      store.put(saved);
    }catch(err){failure=err;tx.abort();}};
    tx.oncomplete=()=>{db.close();resolve(saved);};tx.onabort=()=>{db.close();reject(failure||tx.error||new Error("Programa não salvo."));};
  });
}
/**
 * R179 — Alterna a ficha vigente de um aluno de forma atômica em transação única.
 */
async function egProSetActivePrescriptionAtomic(studentId, prescriptionId, dbName = EG_PRO_DB_NAME) {
  if (!studentId || !prescriptionId) throw new Error("Aluno e ficha são obrigatórios.");
  if(dbName===EG_PRO_DB_NAME&&!["local","sem_aluno"].includes(studentId))await egProRequireActiveStudent(studentId);
  const nowIso = new Date().toISOString();
  const db = await egProOpenDB(dbName);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["prescriptions"], "readwrite");
    const store = tx.objectStore("prescriptions");
    let targetFound = null;
    tx.oncomplete = () => {
      if (dbName === EG_PRO_DB_NAME && typeof egProNotifySync === "function") egProNotifySync("prescriptions");
      resolve(targetFound);
    };
    tx.onerror = () => reject(tx.error || new Error("Falha ao atualizar ficha vigente."));
    tx.onabort = () => reject(tx.error || new Error("Atualização de ficha vigente abortada."));
    const req = store.getAll();
    req.onsuccess = () => {
      const list = (req.result || []).filter(p => p && String(p.studentId) === String(studentId));
      targetFound = list.find(p => p.id === prescriptionId);
      if (!targetFound) { tx.abort(); return; }
      for (const p of list) {
        const nextActive = p.id === prescriptionId;
        if (Boolean(p.active) !== nextActive) {
          store.put({ ...p, active: nextActive, updatedAt: nowIso });
        }
      }
    };
  });
}


/** R218 — Escopo de consulta profissional. A classificação exige UUID reservado
 * e marca canônica no cadastro; nomes jamais classificam pessoas. Backups e
 * transações continuam integrais. O escopo começa sempre em dados reais. */
let egProDataScope="real";
const EG_PRO_SCOPE_LABELS={real:"Alunos reais",demo:"Alunos demonstrativos",all:"Todos os alunos"};
function egProScopedStudentIds(students,metas,scope="real",explicitId=null){
  const byId=new Map((Array.isArray(metas)?metas:Object.values(metas||{})).map(m=>[String(m.studentId||m.id),m]));
  return new Set((students||[]).filter(s=>{
    if(explicitId)return String(s.id)===String(explicitId);
    const meta=byId.get(String(s.id));
    if(!meta&&EG_DEMO_PROFILES.some(p=>p.id===s.id))return false; // aguarde classificação de ID reservado
    const demo=egProIsDemoStudent(s.id,meta);
    return scope==="all"||(scope==="demo"?demo:!demo);
  }).map(s=>String(s.id)));
}
function egProScopeRows(records,ids,{unassigned=false}={}){
  return (records||[]).filter(r=>ids.has(String(r.studentId))||(unassigned&&["local","sem_aluno"].includes(r.studentId)));
}
async function egProScopeContext(scope="real",explicitId=null){
  const [students,metas]=await Promise.all([egProListAllStudents(),egProGetAll("student_meta")]);
  const ids=egProScopedStudentIds(students,metas,scope,explicitId);
  const metaMap=new Map(metas.map(m=>[String(m.studentId||m.id),m]));
  const all=students.filter(s=>ids.has(String(s.id)));
  return {ids,all,active:all.filter(s=>egProStudentStatus(s,metaMap.get(String(s.id)))==="ativo"),metaMap};
}
function egProUseScope(){
  const [scope,setScope]=X9.useState(()=>egProDataScope);
  X9.useEffect(()=>{const read=()=>setScope(egProDataScope);window.addEventListener("eg-pro-scope",read);return()=>window.removeEventListener("eg-pro-scope",read);},[]);
  return scope;
}
function EgProScopePicker(){
  const scope=egProUseScope(),[count,setCount]=X9.useState(0),[message,setMessage]=X9.useState("");
  X9.useEffect(()=>{let live=true;const read=()=>egProScopeContext("demo").then(x=>{if(live){setCount(x.all.length);if(!x.all.length&&egProDataScope!=="real"){egProDataScope="real";window.dispatchEvent(new Event("eg-pro-scope"));}}}).catch(()=>{});read();const off=egProOnSync(read);return()=>{live=false;off();};},[]);
  if(!count)return null;
  const change=e=>{if(egProLoadActiveSessionDraft()?.startedAt){setMessage("Conclua ou cancele o atendimento ativo antes de trocar o escopo.");return;}egProDataScope=e.target.value;setMessage("");window.dispatchEvent(new Event("eg-pro-scope"));};
  return Z9.jsxs("div",{className:"eg-scope-bar",children:[
    Z9.jsxs("label",{children:["Dados exibidos",Z9.jsx("select",{className:"eg-select","aria-label":"Escopo dos dados",value:scope,onChange:change,children:Object.entries(EG_PRO_SCOPE_LABELS).map(([v,l])=>Z9.jsx("option",{value:v,children:l},v))})]}),
    scope!=="real"&&Z9.jsx("span",{role:"status",className:"eg-badge eg-badge-warn",children:scope==="demo"?"Modo demonstração":"Inclui dados demonstrativos"}),
    Z9.jsx(hr,{to:"/settings?section=demo",className:"eg-btn eg-btn-sm",children:"Gerenciar exemplos"}),
    message&&Z9.jsx("span",{role:"alert",children:message})
  ]});
}

/** R219 — apresentação PT-BR, independente das chaves persistidas. */
const egProNumberBr=(value,digits=1)=>value==null||value===""||!Number.isFinite(Number(value))?"—":new Intl.NumberFormat("pt-BR",{maximumFractionDigits:digits}).format(Number(value));
const egProPctBr=value=>value==null?"Sem dados":egProNumberBr(value)+"%";
const egProMethodLabel=value=>EG_PRO_METHODS.find(([key])=>key===(value||"tradicional"))?.[1]||"Método não identificado";
const egProReportScopeLabel=payload=>(EG_PRO_SCOPE_LABELS[payload.scope]||"Consolidado")+(Number.isInteger(payload.studentCount)?" · "+payload.studentCount+" aluno(s)":"")+(payload.scope==="all"?" · Inclui dados demonstrativos":payload.scope==="demo"?" · Dados fictícios":"");

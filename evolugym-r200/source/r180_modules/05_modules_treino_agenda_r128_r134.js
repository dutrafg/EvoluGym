/* ==========================================================================
   EvoluGym Professional 2.0 — Módulos R128–R130 / R145 (Treinamento,
   Professional Focus Multidia com Persistência e Snapshot Imutável,
   Timers por Timestamp, Anilhas) e R131–R134 (Agenda, Aderência, Feedbacks)
   ========================================================================== */

const EG_PRO_ACTIVE_SESSION_KEY = "eg_pro_active_session_v2";

/** R199 — atualização só após encerrar rascunhos nas duas camadas; falha fechada. */
async function egProUpdateBlocked() {
  try {
    if (localStorage.getItem("eg_active_session_v1") || localStorage.getItem("eg_pro_active_session") || localStorage.getItem(EG_PRO_ACTIVE_SESSION_KEY)) return true;
    if (typeof a5 !== "function") return true;
    const native = await a5();
    return !Array.isArray(native?.rows) || native.rows.some(row => Boolean(row.training?.state?.active));
  } catch { return true; }
}
if (typeof window !== "undefined") window.egProUpdateBlocked = egProUpdateBlocked;

function egProLoadActiveSessionDraft() {
  try {
    const raw = localStorage.getItem(EG_PRO_ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function egProSaveActiveSessionDraft(draft, owner = null) {
  try {
    const current = egProLoadActiveSessionDraft();
    const target = draft || owner;
    if (current?.startedAt && target && (String(current.studentId || "") !== String(target.studentId || "") || String(current.prescId) !== String(target.prescId) || Number(current.dayIdx) !== Number(target.dayIdx))) return false;
    if (owner && ((current?.writeToken ?? null) !== (owner.writeToken ?? null) || (current?.sessionId && owner.sessionId && current.sessionId !== owner.sessionId))) return false;
    if (!draft) {
      localStorage.removeItem(EG_PRO_ACTIVE_SESSION_KEY);
    } else {
      localStorage.setItem(EG_PRO_ACTIVE_SESSION_KEY, JSON.stringify(draft));
    }
    return true;
  } catch { return false; }
}

/** R199 — Contrato único de execução: valores reais, lados independentes e cardio separado. */
function egProExecutionSet(ex, prescribed = {}, edit = {}, done = false) {
  const cardio = ex.block === "cardiovascular" || ex.mode === "cardio";
  const sem = egProExerciseSemantics(ex);
  const validNum = (raw, min, max, label, integer = false, optional = false) => {
    if (raw == null || String(raw).trim() === "") {
      if (optional || !done) return null;
      throw new Error(label + " é obrigatório para concluir a série.");
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
      if (!done) return null;
      throw new Error(label + " fora dos limites (" + min + "–" + max + ").");
    }
    return n;
  };
  const common = {
    type: prescribed.type || "trabalho",
    done: Boolean(done),
    rir: validNum(edit.rir, 0, 10, "RIR", false, true),
    rpe: validNum(edit.rpe, 1, 10, "RPE", false, true),
    rest: Number(prescribed.rest ?? 90),
    cadence: prescribed.cadence || "",
    ...(prescribed.trackingMode?{trackingMode:prescribed.trackingMode}:{})
  };
  if (cardio) {
    const durationSec=validNum(edit.durationSec ?? prescribed.durationSec,1,86400,"Duração (s)",true);
    const distanceKm=validNum(edit.distanceKm ?? prescribed.distanceKm ?? 0,0,1000,"Distância");
    return {...common,weightKg:0,reps:"",durationSec,distanceKm,speedKmh:egProCardioSpeed(distanceKm,durationSec),volumeKg:0};
  }
  if (egR244IsTimed(ex,prescribed)) {
    const durationSec = validNum(edit.durationSec ?? prescribed.durationSec, 1, 86400, "Duração isométrica (s)", true);
    if(ex.unilateral){const left=validNum(edit.weightLeftKg??prescribed.weightLeftKg??prescribed.weightKg??0,0,1000,"Carga esquerda"),right=validNum(edit.weightRightKg??prescribed.weightRightKg??prescribed.weightKg??0,0,1000,"Carga direita");return {...common,reps:"",weightLeftKg:left,weightRightKg:right,weightKg:(left+right)/2,durationSec,volumeKg:0};}
    const weightKg = validNum(edit.weightKg ?? prescribed.weightKg ?? 0, 0, 1000, "Carga adicional");
    return {...common, reps:"", weightKg:weightKg ?? 0, durationSec, volumeKg:0};
  }
  const plan=egProSegmentPlan(ex,prescribed),segments=Array.isArray(edit.segmentReps)?edit.segmentReps:[];
  if(done&&plan&&(!plan.valid||segments.length!==plan.reps.length||segments.some(n=>!Number.isInteger(n)||n<1||n>100)))throw new Error("Conclua todos os segmentos configurados antes de marcar a série.");
  if(plan?.valid&&segments.length){common.segmentReps=[...segments];common.segmentRestSec=plan.rest;common.plannedSegmentReps=[...plan.reps];}
  const reps = validNum(plan?.valid&&segments.length?segments.reduce((a,b)=>a+b,0):edit.reps ?? prescribed.reps, 1, 1000, "Repetições", true);
  if (ex.unilateral) {
    const left = validNum(edit.weightLeftKg ?? prescribed.weightLeftKg ?? prescribed.weightKg ?? (sem.bodyweight?0:null), 0, 1000, "Carga esquerda");
    const right = validNum(edit.weightRightKg ?? prescribed.weightRightKg ?? prescribed.weightKg ?? (sem.bodyweight?0:null), 0, 1000, "Carga direita");
    return { ...common, reps: reps == null ? "" : String(reps), weightLeftKg: left, weightRightKg: right, weightKg: left == null || right == null ? null : (left + right) / 2, volumeKg: done && !sem.assisted ? (left + right) * reps : 0 };
  }
  const weight = validNum(edit.weightKg ?? prescribed.weightKg ?? (sem.bodyweight?0:null), 0, 1000, "Carga");
  return { ...common, reps: reps == null ? "" : String(reps), weightKg: weight, volumeKg: done && !sem.assisted ? weight * reps : 0 };
}
function egProExecutionSubstitution(ex, substitution) {
  if (!substitution) return ex;
  if (typeof substitution === "string") return { ...ex, name: substitution, ...egProExerciseSemantics({name:substitution}) };
  return { ...ex, name: substitution.name, catalogId: substitution.id, muscle: substitution.muscle || ex.muscle,secondaryMuscles:substitution.secondaryMuscles,equipment: substitution.equipment || ex.equipment, movement:substitution.movement || "", ...egProExerciseSemantics(substitution) };
}

/**
 * R128–R130 & R145 — Workspace Professional Focus Multidia (A/B/C/D...),
 * Persistência de Sessão Ativa entre Recarregamentos, Conclusão com Snapshot
 * Imutável (protegida contra duplo clique), Timers por Timestamp e Anilhas.
 */
function EgProTrainingPage({ studentMode = false, lockedStudentId = null, lockedStudent = null, appointmentId = null, initialPrescId = null, initialDayIdx = null, onActiveChange = null } = {}) {
  const scope=egProUseScope();
  const cfg = typeof W6 === "function" ? W6() : { weightUnit: "kg", rest: 90, equipment: { bar: 20, plates: [20, 15, 10, 5, 2.5, 1.25] } };
  const wUnit = cfg.weightUnit === "lb" ? "lb" : "kg";
  const dUnit = cfg.distanceUnit === "mi" ? "mi" : "km";
  const savedDraft = X9.useMemo(() => {
    const d = egProLoadActiveSessionDraft();
    if (studentMode && lockedStudentId && d && d.studentId && String(d.studentId) !== String(lockedStudentId)) return null;
    return d;
  }, [studentMode, lockedStudentId]);

  // Identidade de sessão estável e revisão de rascunho: segunda aba não sobrescreve uma revisão nova.
  const sessionRef = X9.useRef({ sessionId: savedDraft?.sessionId || egProUid("sess"), writeToken: savedDraft?.writeToken ?? null, prescription: savedDraft?.prescription || null, appointmentId: savedDraft?.appointmentId ?? null });

  // R129 — Temporizador de descanso baseado em timestamps (evita deriva em segundo plano)
  const [restDuration, setRestDuration] = X9.useState(cfg.rest ?? 90);
  const [restEndMs, setRestEndMs] = X9.useState(() => (savedDraft?.restEndMs && (savedDraft.restPaused || savedDraft.restEndMs > Date.now()) ? savedDraft.restEndMs : null));
  const [restRemaining, setRestRemaining] = X9.useState(() => (savedDraft?.restPaused ? Number(savedDraft.restRemaining) || 0 : savedDraft?.restEndMs && savedDraft.restEndMs > Date.now() ? Math.ceil((savedDraft.restEndMs - Date.now()) / 1000) : (cfg.rest ?? 90)));
  const [restPaused, setRestPaused] = X9.useState(Boolean(savedDraft?.restPaused));
  const [restFinished,setRestFinished]=X9.useState(false);

  // Cronômetro de execução baseado em timestamps
  const [execStartMs, setExecStartMs] = X9.useState(() => savedDraft?.execStartMs || null);
  const [execElapsed, setExecElapsed] = X9.useState(() => {
    if (savedDraft?.execStartMs) return Math.max(0, Math.floor((Date.now() - savedDraft.execStartMs) / 1000));
    return Number(savedDraft?.execElapsed) || 0;
  });

  // R130 — Calculadora de anilhas
  const [plateTarget, setPlateTarget] = X9.useState(wUnit === "lb" ? "135" : "60");
  const plateResult = egProCalcPlates(plateTarget, cfg);

  // R128 & R145 — Professional Focus Multidia com rascunho persistido
  const [prescriptions, setPrescriptions] = X9.useState([]);
  const [trainingReady,setTrainingReady]=X9.useState(false);
  const [recentSessions, setRecentSessions] = X9.useState([]);
  const [focusPrescId, setFocusPrescId] = X9.useState(() => savedDraft?.prescId || "");
  const [focusDayIdx, setFocusDayIdx] = X9.useState(() => savedDraft?.dayIdx != null ? Number(savedDraft.dayIdx) : (initialDayIdx != null ? Number(initialDayIdx) : 0));
  const [sessionPaused, setSessionPaused] = X9.useState(Boolean(savedDraft?.sessionPaused));
  const [confirmCancel, setConfirmCancel] = X9.useState(false);
  const [unilateralEdits, setUnilateralEdits] = X9.useState(() => savedDraft?.unilateralEdits || {});
  const [lastSummary, setLastSummary] = X9.useState(null);
  const [progressionSession,setProgressionSession]=X9.useState(null);
  const [progressionModel,setProgressionModel]=X9.useState(cfg.progressionModel||"double");
  const [progressionIncrement,setProgressionIncrement]=X9.useState(String(cfg.loadIncrement||2.5));
  const [progressionByEquipment,setProgressionByEquipment]=X9.useState(false);
  const [progressionPercent,setProgressionPercent]=X9.useState("75");
  const [progressionSelected,setProgressionSelected]=X9.useState([]);
  const [progressionBusy,setProgressionBusy]=X9.useState(false);
  const progressionBusyRef=X9.useRef(false);
  const [focusMode, setFocusMode] = X9.useState("single");
  const [focusExIdx, setFocusExIdx] = X9.useState(() => Number(savedDraft?.focusExIdx) || 0);
  const [completedSets, setCompletedSets] = X9.useState(() => savedDraft?.completedSets || {});
  const [setEdits, setSetEdits] = X9.useState(() => savedDraft?.setEdits || {});
  const [substitutions, setSubstitutions] = X9.useState(() => savedDraft?.substitutions || {});
  const [sessionStartedAt, setSessionStartedAt] = X9.useState(() => savedDraft?.startedAt || null);
  const [undoStack, setUndoStack] = X9.useState([]);
  const [autoAdvance, setAutoAdvance] = X9.useState(true);
  const [subCatalog, setSubCatalog] = X9.useState([]);
  const [showSubBox, setShowSubBox] = X9.useState(false);
  const [finishing, setFinishing] = X9.useState(false);
  const finishingRef = X9.useRef(false);
  const renderSessionId = sessionRef.current.sessionId;
  const isCurrentSession = () => !finishingRef.current && sessionRef.current.sessionId === renderSessionId;
  const [sessionMsg, setSessionMsg] = X9.useState("");
  const [draftPending,setDraftPending]=X9.useState(false);
  const [draftFailed,setDraftFailed]=X9.useState(false);
  const draftPendingToken=X9.useRef(null);

  const trainingReadGeneration = X9.useRef(0);
  async function loadTrainingData() {
    const generation = ++trainingReadGeneration.current;
    const explicit=lockedStudentId||new URLSearchParams(location.hash.split("?")[1]||"").get("student")||null;
    const [list, sess, initialScope] = await Promise.all([
      egProGetAll("prescriptions").catch(() => []),
      egProGetAll("sessions").catch(() => []), egProScopeContext(scope,explicit)
    ]);
    // No treinamento administrativo, o atalho escolhe a ficha inicial, mas
    // mantém fichas dos demais alunos da mesma coorte disponíveis. Modo
    // Aluno permanece estritamente bloqueado a seu UUID. Sem ficha inicial
    // nunca escolher silenciosamente a ficha de outra pessoa.
    let scoped=initialScope;
    if(!studentMode&&explicit&&initialScope.active.some(s=>String(s.id)===String(explicit))&&list.some(p=>String(p.studentId)===String(explicit)&&p.active&&!p.archived)){
      const demo=egProIsDemoStudent(explicit,initialScope.metaMap.get(String(explicit)));
      scoped=await egProScopeContext(scope==="all"?"all":demo?"demo":"real");
    }
    if (generation !== trainingReadGeneration.current) return;
    const students=scoped.active;
    // Outra aba pode ter concluído o mesmo ID de sessão. Nunca restaurar uma cópia local já confirmada.
    if (!finishingRef.current && sess.some(row => row.id === sessionRef.current.sessionId)) {
      const previousOwner = sessionOwner();
      egProSaveActiveSessionDraft(null, previousOwner);
      sessionRef.current = { sessionId: egProUid("sess"), writeToken: null, prescription: null, appointmentId: null };
      setCompletedSets({}); setSetEdits({}); setSubstitutions({}); setUnilateralEdits({});
      setSessionStartedAt(null); setSessionPaused(false); setExecStartMs(null); setExecElapsed(0);
      setRestEndMs(null); setRestPaused(false); setRestRemaining(cfg.rest ?? 90); setUndoStack([]); setFocusExIdx(0);
      if (typeof onActiveChange === "function") onActiveChange(false);
      setSessionMsg("Esta sessão já foi concluída em outra aba. O histórico permanece salvo.");
    }
    // Em Modo Aluno, isolar estritamente pelas fichas do aluno bloqueado (nunca arquivadas ou de outro aluno)
    const eligibleList=list.filter(p=>(!explicit&&scope!=="demo"&&["local","sem_aluno"].includes(p.studentId))||students.some(s=>s.id===p.studentId&&!s.archivedAt));
    const filteredList = (studentMode && lockedStudentId) ? eligibleList.filter(p => String(p.studentId) === String(lockedStudentId) && p.active && !p.archived) : eligibleList.filter(p => p.active && !p.archived);
    const frozen = sessionRef.current.prescription;
    const withFrozen = frozen && !filteredList.some(p => p.id === frozen.id) && (!studentMode || frozen.studentId === lockedStudentId) ? [...filteredList, frozen] : filteredList;
    const sorted = [...withFrozen].sort((a, b) => Number(Boolean(b.active)) - Number(Boolean(a.active)) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    setPrescriptions(sorted);setTrainingReady(true);
    setRecentSessions(egProScopeRows(sess,scoped.ids,{unassigned:!explicit&&scope!=="demo"}).sort((a, b) => String(b.finishedAt || b.date || "").localeCompare(String(a.finishedAt || a.date || ""))));
    // R179 — Respeitar ?prescriptionId= e ?student= quando vindos do Perfil do Aluno sem sobrescrever sessão em andamento
    let urlPrescId = "";
    let urlStudentId = "";
    try {
      const qIdx = location.hash.indexOf("?");
      const sp = new URLSearchParams(qIdx >= 0 ? location.hash.slice(qIdx + 1) : "");
      urlPrescId = sp.get("prescriptionId") || "";
      urlStudentId = sp.get("student") || "";
    } catch {}
    setFocusPrescId(prev => {
      const curDraft = egProLoadActiveSessionDraft();
      const hasDraftProgress = Boolean(curDraft?.startedAt && (!studentMode || !lockedStudentId || String(curDraft.studentId) === String(lockedStudentId)));
      if (hasDraftProgress && curDraft.prescId) return curDraft.prescId;
      if (!hasDraftProgress && initialPrescId && sorted.some(p => p.id === initialPrescId)) return initialPrescId;
      if (!hasDraftProgress && urlPrescId && sorted.some(p => p.id === urlPrescId)) return urlPrescId;
      if (!hasDraftProgress && urlStudentId) {
        const stuMatch = sorted.find(p => String(p.studentId) === String(urlStudentId) && p.active) || sorted.find(p => String(p.studentId) === String(urlStudentId));
        if (stuMatch) return stuMatch.id;
      }
      if (prev && sorted.some(p => p.id === prev)) return prev;
      return sorted[0]?.id || "";
    });
  }

  X9.useEffect(() => {
    loadTrainingData();
    const unsub = typeof egProOnSync === "function" ? egProOnSync(() => loadTrainingData()) : () => {};
    return () => { trainingReadGeneration.current++; unsub(); };
  }, [scope,lockedStudentId]);

  // R200 — Persistir antes da pintura: o estado exibido como concluído deve sobreviver ao reload imediato.
  X9.useLayoutEffect(() => {
    if (!isCurrentSession()) return;
    const hasProgress = Boolean(
      sessionStartedAt ||
      Object.values(completedSets).some(Boolean) ||
      Object.keys(setEdits).length > 0 ||
      Object.keys(substitutions).length > 0 ||
      execStartMs ||
      execElapsed > 0
    );
    if (!focusPrescId || !hasProgress) return;
    if (!activePresc || activePresc.id !== focusPrescId) { setSessionMsg("Ficha do rascunho indisponível. Não será usada ficha de outro aluno."); return; }
    if (!sessionRef.current.prescription) { sessionRef.current.prescription = JSON.parse(JSON.stringify(activePresc)); sessionRef.current.appointmentId = appointmentId || null; }
    const owner = sessionOwner();
    const writeToken = egProUid("draft");
    const durableDraft = {
      sessionId: owner.sessionId, writeToken, prescription: sessionRef.current.prescription, appointmentId: sessionRef.current.appointmentId,
      studentId: lockedStudentId || activePresc?.studentId || null,
      prescId: focusPrescId,
      unilateralEdits,
      dayIdx: focusDayIdx,
      focusExIdx,
      completedSets,
      setEdits,
      substitutions,
      startedAt: sessionStartedAt || new Date().toISOString(),
      restEndMs, restPaused, restRemaining, sessionPaused,
      execStartMs,
      execElapsed,
      updatedAt: new Date().toISOString()
    };
    const saved=egProSaveActiveSessionDraft(durableDraft,owner);
    if (saved) {
      sessionRef.current.writeToken=writeToken;draftPendingToken.current=writeToken;setDraftPending(true);
      egProQueueDurableDraft(durableDraft,owner).then(()=>{
        if(draftPendingToken.current===writeToken){setDraftPending(false);setDraftFailed(false);if(typeof onActiveChange==="function")onActiveChange(true);}
      }).catch(async err=>{
        if(draftPendingToken.current!==writeToken)return;
        setDraftPending(false);setDraftFailed(true);
        if(err.message==="Diário alterado em outro contexto."){
          await egProRepairDraftCache(writeToken).catch(()=>{});
          setSessionMsg("Outra aba alterou ou concluiu a sessão. Reabra para recuperar o estado atual.");
        }else setSessionMsg("Diário em disco não confirmado. "+err.message+" Não encerre o aplicativo antes de recuperar o estado.");
      });
    }
    else setSessionMsg("Sessão não gravada: outra aba ou atendimento alterou o rascunho. Reabra a sessão para recuperar o estado salvo.");
  }, [focusPrescId, focusDayIdx, focusExIdx, completedSets, setEdits, substitutions, sessionStartedAt, restEndMs, restPaused, sessionPaused, execStartMs, unilateralEdits, sessionPaused ? execElapsed : 0]);

  X9.useEffect(() => {
    if (!restEndMs || restPaused) return;
    const id = setInterval(() => {
      if (!isCurrentSession()) return;
      const rem = Math.max(0, Math.ceil((restEndMs - Date.now()) / 1000));
      setRestRemaining(rem);
      if (rem === 0) {
        setRestEndMs(null);setRestFinished(true);
        if (typeof egPlayAlert === "function") egPlayAlert(cfg);
      }
    }, 250);
    return () => clearInterval(id);
  }, [restEndMs, restPaused]);

  X9.useEffect(() => {
    if (!execStartMs) return;
    const id = setInterval(() => {
      if (!isCurrentSession()) return;
      setExecElapsed(Math.floor((Date.now() - execStartMs) / 1000));
    }, 250);
    return () => clearInterval(id);
  }, [execStartMs]);

  function startRest(sec = restDuration) {
    setRestFinished(false);setRestPaused(false);
    setRestRemaining(sec);
    setRestEndMs(sec>0?Date.now() + sec * 1000:null);
  }

  function adjustRest(delta) {
    if (restEndMs && !restPaused) {
      const nextEnd = Math.max(Date.now(), restEndMs + delta * 1000);
      setRestEndMs(nextEnd);
      setRestRemaining(Math.max(0, Math.ceil((nextEnd - Date.now()) / 1000)));
    } else {
      const next = Math.max(0, restRemaining + delta);
      setRestRemaining(next);
      setRestDuration(next);
    }
  }

  const activePresc = (sessionRef.current.prescription?.id === focusPrescId ? sessionRef.current.prescription : null) || prescriptions.find(p => p.id === focusPrescId) || (!focusPrescId ? prescriptions[0] : null) || null;
  const availableDays = Array.isArray(activePresc?.days) ? activePresc.days : [];
  const safeDayIdx = availableDays.length ? Math.min(focusDayIdx, availableDays.length - 1) : 0;
  const activeDay = availableDays[safeDayIdx] || null;
  const focusExercises = Array.isArray(activeDay?.exercises) ? activeDay.exercises : [];
  const safeExIdx = focusExercises.length ? Math.min(focusExIdx, focusExercises.length - 1) : 0;
  const currentEx = focusExercises[safeExIdx] || null;
  const currentActual = currentEx && egProExecutionSubstitution(currentEx, substitutions[`${safeDayIdx}::${currentEx.id}`]);
  // Prioriza a ocorrência do exercício; fallback somente para o mesmo catálogo e modalidade no mesmo aluno.
  const lastExercise = currentActual && recentSessions
    .filter(s => String(s.studentId) === String(lockedStudentId || activePresc?.studentId || "local"))
    .map(s => {
      const compatible=(s.exercises||[]).filter(e=>(currentActual.catalogId?(e.executedCatalogId||e.catalogId)===currentActual.catalogId:e.exerciseId===currentEx.id&&!e.substituted)&&
        Boolean(e.unilateral)===Boolean(currentActual.unilateral)&&
        Boolean(e.block==="cardiovascular"||e.mode==="cardio")===Boolean(currentActual.block==="cardiovascular"||currentActual.mode==="cardio")&&
        ["assisted","bodyweight","isometric"].every(k=>egProExerciseSemantics(e)[k]===egProExerciseSemantics(currentActual)[k])&&
        (e.sets||[]).some(st=>st.done));
      return {date:s.date,exercise:compatible.find(e=>e.exerciseId===currentEx.id)||compatible[0]};
    }).find(x=>x.exercise);


  const latestProgressionSession=recentSessions.find(x=>x.studentId===activePresc?.studentId&&x.prescriptionId===activePresc?.id&&x.dayIdx===safeDayIdx&&Number(x.prescriptionVersion)===Number(activePresc?.version||1));
  const progressionOptions={model:progressionModel,incrementKg:Number(progressionIncrement)/(wUnit==="lb"?2.20462:1),percent:Number(progressionPercent),formula:cfg.oneRmFormula,byEquipment:progressionByEquipment};
  const progressionSuggestions=progressionSession?egProProgressionSuggestions(activePresc,progressionSession,progressionOptions):[];
  function openProgression(){
    if(!latestProgressionSession||egProLoadActiveSessionDraft()?.startedAt)return;
    setProgressionSession(latestProgressionSession);setProgressionSelected([]);
  }
  async function approveProgression(){
    if(progressionBusyRef.current||!progressionSession||!activePresc||egProLoadActiveSessionDraft()?.startedAt)return;
    const chosen=progressionSuggestions.filter(x=>progressionSelected.includes(x.exerciseId));
    if(!chosen.length)return;
    progressionBusyRef.current=true;setProgressionBusy(true);
    try{
      const previous=activePresc;
      if(!previous.active||previous.archived||previous.progressionHistory?.some(x=>x.sessionId===progressionSession.id))throw new Error("Ficha ou sessão já alterada.");
      await egProRequireActiveStudent(previous.studentId);
      const next=JSON.parse(JSON.stringify(previous));
      for(const item of chosen){
        const ex=next.days[item.dayIdx].exercises.find(x=>x.id===item.exerciseId);
        for(const change of item.changes){const st=ex.sets[change.index];st.weightKg=change.weightKg;st.reps=change.reps;if(change.progressionRange)st.progressionRange=change.progressionRange;}
      }
      next.version=(Number(previous.version)||1)+1;
      next.versions=[...(previous.versions||[]),{version:previous.version||1,savedAt:previous.updatedAt||new Date().toISOString(),name:previous.name,days:previous.days}];
      next.progressionHistory=[...(previous.progressionHistory||[]),{sessionId:progressionSession.id,model:progressionModel,approvedAt:new Date().toISOString(),fromVersion:previous.version||1,changes:chosen}];
      const analysis=egProAnalyzePrescription(next);if(!analysis.valid)throw new Error(analysis.errors.join(" "));
      await egProSavePrescriptionAtomic(next,previous);setProgressionSession(null);setProgressionSelected([]);
      egProNotifySync("prescriptions");await loadTrainingData();setSessionMsg("Sugestões aprovadas: nova versão da ficha salva. Sessão e ficha modelo não foram alteradas.");
    }catch(err){setSessionMsg("Progressão não aplicada: "+err.message);}
    finally{progressionBusyRef.current=false;setProgressionBusy(false);}
  }

  // Chave única por dia + exercício + série evita colisão entre dias diferentes da mesma ficha
  const setKeyOf = (exId, sIdx) => `${safeDayIdx}::${exId}_${sIdx}`;

  function sessionOwner() { return { studentId: lockedStudentId || activePresc?.studentId || null, prescId: focusPrescId, dayIdx: safeDayIdx, sessionId: sessionRef.current.sessionId, writeToken: sessionRef.current.writeToken }; }
  function mayChangeSession() {
    if (!isCurrentSession()) return false;
    if(draftFailed){setSessionMsg("Outra aba alterou ou concluiu a sessão. Reabra para recuperar o estado atual.");return false;}
    const existing = egProLoadActiveSessionDraft(), owner = sessionOwner();
    if (existing?.startedAt && (String(existing.studentId || "") !== String(owner.studentId || "") || existing.prescId !== owner.prescId || Number(existing.dayIdx) !== Number(owner.dayIdx))) {
      setSessionMsg("Há outro atendimento ativo. Retome a sessão anterior antes de registrar ou concluir.");
      return false;
    }
    if ((existing?.writeToken ?? null) !== owner.writeToken || (existing?.sessionId && existing.sessionId !== owner.sessionId)) {
      setSessionMsg("Outra aba alterou ou concluiu a sessão. Reabra para recuperar o estado atual."); return false;
    }
    return true;
  }
  function changeDay(next) {
    if (!isCurrentSession()) return;
    if ((sessionStartedAt || execStartMs || execElapsed || egProLoadActiveSessionDraft()?.startedAt) && next !== safeDayIdx) { setSessionMsg("Conclua ou cancele a sessão antes de trocar o dia."); return; }
    setFocusDayIdx(next); setFocusExIdx(0);
  }
  function changePrescription(next) {
    if (!isCurrentSession()) return;
    if ((sessionStartedAt || execStartMs || execElapsed || egProLoadActiveSessionDraft()?.startedAt) && next !== focusPrescId) { setSessionMsg("Conclua ou cancele a sessão antes de trocar a ficha."); return; }
    setFocusPrescId(next); setFocusDayIdx(0); setFocusExIdx(0);
  }

  /** Pausa e retomada em um único evento: não executar setters dentro de updater React.
   * Captura o tempo real e mantém a revisão de sessão/aba antes de expor a alteração. */
  function pauseExecutionClock() {
    if (execStartMs !== null) {
      setExecElapsed(Math.max(0,Math.floor((Date.now()-execStartMs)/1000)));
      setExecStartMs(null);
    }
  }
  function toggleSessionPause() {
    if (!sessionStartedAt || !mayChangeSession()) return;
    if (sessionPaused) {
      setExecStartMs(Date.now()-execElapsed*1000);
      setSessionPaused(false);
    } else {
      pauseExecutionClock();
      setSessionPaused(true);
    }
  }

  function ensureSessionStarted() {
    if (!sessionRef.current.prescription && activePresc) { sessionRef.current.prescription = JSON.parse(JSON.stringify(activePresc)); sessionRef.current.appointmentId = appointmentId || null; }
    if (!sessionStartedAt) setSessionStartedAt(new Date().toISOString());
    if (!execStartMs && execElapsed === 0) setExecStartMs(Date.now());
  }

  // Um grupo é percorrido por rodadas; séries não configuradas conservam o fluxo tradicional.
  function pendingGroupStep(g,marks=completedSets) {
    for(let si=0;si<g.members[0].sets.length;si++)for(const member of g.members)if(!marks[setKeyOf(member.id,si)])return {member,si};
    return null;
  }
  function rememberSet(key,wasDone,priorEdit) {
    setUndoStack(st=>[...st.slice(-19),{key,prevDone:wasDone,prevExIdx:safeExIdx,prevEdit:priorEdit,restEndMs,restRemaining,restPaused}]);
  }
  function toggleSetDone(exId, sIdx, nextEdit=null) {
    if (!mayChangeSession() || sessionPaused) return;
    const key = setKeyOf(exId, sIdx),wasDone=Boolean(completedSets[key]),ex=focusExercises.find(e=>e.id===exId);
    if(!ex)return;
    const g=egProMethodGroup(focusExercises,ex),plan=egProSegmentPlan(ex,ex.sets[sIdx]),edit=nextEdit||setEdits[key];
    if(g&&!g.valid){setSessionMsg("Grupo de método inválido. Revise a ficha antes de executar.");return;}
    if(g?.valid){
      const pending=pendingGroupStep(g);
      if(!wasDone&&(pending?.member.id!==exId||pending.si!==sIdx)){setSessionMsg("Siga a ordem do grupo por rodada; conclua primeiro a série pendente.");return;}
      if(wasDone){
        const sequence=g.members[0].sets.flatMap((_,si)=>g.members.map(m=>({id:m.id,si})));
        const last=sequence.filter(x=>completedSets[setKeyOf(x.id,x.si)]).at(-1);
        if(last?.id!==exId||last.si!==sIdx){setSessionMsg("Desfaça a última série do grupo primeiro.");return;}
      }
    }
    if (!wasDone) {
      try { egProExecutionSet(egProExecutionSubstitution(ex,substitutions[`${safeDayIdx}::${ex.id}`]), ex.sets[sIdx], edit, true); }
      catch (err) { setSessionMsg(err.message); return; }
    }
    ensureSessionStarted();rememberSet(key,wasDone,setEdits[key]||null);
    if(nextEdit)setSetEdits(prev=>({...prev,[key]:nextEdit}));
    if(wasDone&&plan?.valid)setSetEdits(prev=>({...prev,[key]:{...prev[key],segmentReps:[],segmentRepsInput:""}}));
    const marks={...completedSets,[key]:!wasDone};setCompletedSets(marks);
    if (!wasDone) {
      const internal=g?.valid&&g.position<g.members.length-1;
      const sRest=Number(internal?ex.groupTransitionSec??0:ex.sets[sIdx]?.rest??restDuration);
      startRest(sRest);
      if(g?.valid){
        const pending=pendingGroupStep(g,marks);
        if(pending)setFocusExIdx(focusExercises.indexOf(pending.member));
        else if(g.indices.at(-1)<focusExercises.length-1)setFocusExIdx(g.indices.at(-1)+1);
      }else if(autoAdvance && currentEx && exId===currentEx.id && sIdx===currentEx.sets.length-1 && safeExIdx<focusExercises.length-1)setFocusExIdx(safeExIdx+1);
    }
  }
  function recordSegment(ex,sIdx) {
    if(!mayChangeSession()||sessionPaused)return;
    const key=setKeyOf(ex.id,sIdx),prev=setEdits[key]||{},plan=egProSegmentPlan(ex,ex.sets[sIdx]);
    if(!plan?.valid||completedSets[key])return;
    const recorded=prev.segmentReps||[],raw=prev.segmentRepsInput??plan.reps[recorded.length],n=Number(raw);
    if(recorded.length>=plan.reps.length||String(raw).trim()===""||!Number.isInteger(n)||n<1||n>100){setSessionMsg("Informe repetições reais do segmento (1–100).");return;}
    const next={...prev,segmentReps:[...recorded,n],segmentRepsInput:undefined};
    if(next.segmentReps.length===plan.reps.length){next.reps=String(next.segmentReps.reduce((a,b)=>a+b,0));toggleSetDone(ex.id,sIdx,next);return;}
    ensureSessionStarted();rememberSet(key,false,prev);setSetEdits(all=>({...all,[key]:next}));startRest(plan.rest);
  }
  function clearPartial(ex,sIdx) {
    if(!mayChangeSession()||sessionPaused)return;
    const key=setKeyOf(ex.id,sIdx),prior=setEdits[key]||{};
    rememberSet(key,false,prior);setSetEdits(all=>({...all,[key]:{...prior,segmentReps:[],segmentRepsInput:undefined}}));startRest(0);
  }
  function undoLastAction() {
    if (!undoStack.length || !mayChangeSession() || sessionPaused) return;
    const last = undoStack[undoStack.length-1];
    setUndoStack(st=>st.slice(0,-1));setCompletedSets(prev=>({...prev,[last.key]:last.prevDone}));
    setSetEdits(prev=>{const next={...prev};if(last.prevEdit)next[last.key]=last.prevEdit;else delete next[last.key];return next;});
    setFocusExIdx(last.prevExIdx);setRestEndMs(last.restEndMs??null);setRestRemaining(last.restRemaining??restDuration);setRestPaused(!!last.restPaused);
  }

  /** Preenche dados de execução, nunca a ficha, apenas com solicitação explícita. */
  function historicalSetPatch(ex,set,si) {
    const old=lastExercise?.exercise?.sets?.find((st,i)=>st.done&&Number(st.setIndex??i+1)===si+1&&(st.type||"trabalho")===(set.type||"trabalho")&&egR244IsTimed(ex,st)===egR244IsTimed(ex,set));
    if(!old)return null;
    const n=(v,min,max,integer=false)=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max&&(!integer||Number.isInteger(Number(v)));
    const sem=egProExerciseSemantics(ex),patch={};
    if(ex.block==="cardiovascular"||ex.mode==="cardio"){
      if(!n(old.durationSec,1,86400,true)||!n(old.distanceKm,0,1000))return null;
      patch.durationSec=Number(old.durationSec);patch.distanceKm=Number(old.distanceKm);
    }else if(egR244IsTimed(ex,set)){
      if(!n(old.durationSec,1,86400,true)||!n(old.weightKg,0,1000))return null;
      patch.durationSec=Number(old.durationSec);patch.weightKg=Number(old.weightKg);if(ex.unilateral){if(!n(old.weightLeftKg,0,1000)||!n(old.weightRightKg,0,1000))return null;patch.weightLeftKg=Number(old.weightLeftKg);patch.weightRightKg=Number(old.weightRightKg);}
    }else{
      if(ex.unilateral){
        if(!n(old.weightLeftKg,0,1000)||!n(old.weightRightKg,0,1000))return null;
        patch.weightLeftKg=Number(old.weightLeftKg);patch.weightRightKg=Number(old.weightRightKg);
      }else{
        if(!n(old.weightKg,0,1000))return null;patch.weightKg=Number(old.weightKg);
      }
      if(!egProSegmentPlan(ex,set)?.valid){if(!n(old.reps,1,1000,true))return null;patch.reps=String(old.reps);}
    }
    return patch;
  }
  function applyHistoricalSet(ex,set,si,patch) {
    const key=setKeyOf(ex.id,si);
    if(!patch||!mayChangeSession()||sessionPaused||completedSets[key]||setEdits[key])return;
    ensureSessionStarted();rememberSet(key,false,null);setSetEdits(prev=>({...prev,[key]:patch}));
    setSessionMsg("Última execução preenchida; ajuste os valores conforme necessário. A ficha original foi preservada.");
  }
  function updateSetEdit(exId, sIdx, field, rawVal) {
    if (!mayChangeSession() || sessionPaused) return;
    ensureSessionStarted();
    const key = setKeyOf(exId, sIdx);
    setSetEdits(prev => {
      const cur = prev[key] || {};
      const fieldMap = { weightDisplay: "weightKg", leftDisplay: "weightLeftKg", rightDisplay: "weightRightKg" };
      const nextVal = fieldMap[field]
        ? { [fieldMap[field]]: rawVal === "" ? "" : Number(rawVal) / (wUnit === "lb" ? 2.20462 : 1) }
        : field === "distanceDisplay" ? { distanceKm: rawVal === "" ? "" : Number(rawVal) / (dUnit === "mi" ? 0.621371 : 1) }
        : { [field]: rawVal };
      return { ...prev, [key]: { ...cur, ...nextVal } };
    });
  }

  function applySubstitution(item) {
    if (!currentEx || !item?.id || !mayChangeSession() || sessionPaused) return;
    const alreadyLogged = currentEx.sets.some((_, idx) => completedSets[setKeyOf(currentEx.id, idx)] || setEdits[setKeyOf(currentEx.id, idx)]);
    if (alreadyLogged) { setSessionMsg("Substitua antes de registrar séries deste exercício. Os registros feitos serão preservados."); return; }
    const cardioCurrent = currentEx.block === "cardiovascular" || currentEx.mode === "cardio";
    const cardioNew = item.block === "cardiovascular" || item.muscle === "Cardiovascular";
    if (cardioCurrent !== cardioNew || Boolean(currentEx.unilateral) !== Boolean(item.unilateral)) {
      setSessionMsg("Escolha um exercício com a mesma modalidade e lateralidade."); return;
    }
    const oldSem = egProExerciseSemantics(currentEx), newSem = egProExerciseSemantics(item);
    if (["assisted","bodyweight","isometric"].some(k=>oldSem[k]!==newSem[k])) {
      setSessionMsg("Escolha uma alternativa com a mesma forma de registrar carga, assistência ou tempo. Para mudar a modalidade, revise a ficha."); return;
    }
    ensureSessionStarted();
    setSubstitutions(prev => ({ ...prev, [`${safeDayIdx}::${currentEx.id}`]: { id: item.id, name: item.name, muscle: item.muscle,secondaryMuscles:item.secondaryMuscles,equipment: item.equipment, movement:item.movement, ...newSem } }));
    setShowSubBox(false);
    setSessionMsg("Substituição temporária aplicada apenas a esta sessão (a ficha original permanece intacta).");
  }

  async function discardActiveSession() {
    if (!mayChangeSession()||finishingRef.current)return;
    const owner=sessionOwner();finishingRef.current=true;setFinishing(true);
    try{await egProCloseDurableDraft(owner);if(!egProSaveActiveSessionDraft(null,owner))throw new Error("Rascunho alterado em outra aba.");}
    catch(err){finishingRef.current=false;setFinishing(false);setSessionMsg("Cancelamento não confirmado: "+err.message);return;}
    finally{finishingRef.current=false;setFinishing(false);}

    sessionRef.current = { sessionId: egProUid("sess"), writeToken: null, prescription: null, appointmentId: null };
    setConfirmCancel(false);
    setSessionPaused(false);
    setUnilateralEdits({});
    if (typeof onActiveChange === "function") onActiveChange(false);
    setCompletedSets({});
    setSetEdits({});
    setSubstitutions({});
    setSessionStartedAt(null);
    setUndoStack([]);
    setExecStartMs(null);
    setExecElapsed(0);
    setRestEndMs(null);
    setRestPaused(false);
    setRestRemaining(cfg.rest ?? 90);
    setFocusExIdx(0);
    setSessionMsg("Rascunho de sessão descartado.");
  }

  // R145 — Concluir sessão com proteção contra duplo clique e snapshot imutável
  async function finishSession() {
    if (finishingRef.current || !activePresc || !activeDay || !mayChangeSession()) return;
    if(focusExercises.some(ex=>ex.sets.some((_,si)=>setEdits[setKeyOf(ex.id,si)]?.segmentReps?.length&&!completedSets[setKeyOf(ex.id,si)]))){setSessionMsg("Há segmentos parciais. Conclua ou descarte explicitamente antes de finalizar.");return;}
    if (activePresc.egSchemaIssues?.length || !focusExercises.length || !focusExercises.some(ex => ex.sets.length)) { setSessionMsg("Ficha inválida ou sem séries. Corrija a prescrição antes de concluir."); return; }
    finishingRef.current = true;
    setFinishing(true);
    try {
      const finishedAt = new Date().toISOString();
      const todayIso = egProLocalDateIso(finishedAt);
      let totalSetsDone = 0;
      let totalVolumeKg = 0;

      let totalVolumeAllKg = 0, totalCardioDurationSec = 0, totalCardioDistanceKm = 0, totalWorkingSets = 0;
      const exerciseSnapshots = focusExercises.map(ex => {
        const substitution = substitutions[`${safeDayIdx}::${ex.id}`] || null;
        const actual = egProExecutionSubstitution(ex, substitution);
        const setsSnap = (ex.sets || []).map((s, si) => {
          const key = setKeyOf(ex.id, si);
          const done = Boolean(completedSets[key]);
          const set = egProExecutionSet(actual, s, setEdits[key], done);
          if (done) {
            totalSetsDone += 1;
            totalVolumeAllKg += set.volumeKg;
            if (!["aquecimento", "preparatoria"].includes(set.type)) {
              totalWorkingSets += 1; totalVolumeKg += set.volumeKg;
            }
            if (actual.block === "cardiovascular" || actual.mode === "cardio") {
              totalCardioDurationSec += set.durationSec || 0;
              totalCardioDistanceKm += set.distanceKm || 0;
            }
          }
          const g=egProMethodGroup(focusExercises,ex);
          return { ...set,prescribed:structuredClone(s),setIndex:si+1,...(g?.valid?{groupId:g.id,groupRound:si+1,rest:g.position<g.members.length-1?Number(ex.groupTransitionSec??0):set.rest}:{}) };
        });
        return {
          exerciseId: ex.id, catalogId: actual.catalogId || null, originalCatalogId: ex.catalogId || null,
          executedCatalogId: actual.catalogId || null,
          block: actual.block || "principal", equipment: actual.equipment || "",
          unilateral: Boolean(actual.unilateral), ...egProExerciseSemantics(actual), movement:actual.movement || "",
          originalName: ex.name, executedName: actual.name || ex.name, substituted: Boolean(substitution),
          muscle: actual.muscle || "",...(Array.isArray(actual.secondaryMuscles)?{secondaryMuscles:[...actual.secondaryMuscles]}:{}),method: actual.method || "tradicional", ...(egProGroupId(ex)?{groupId:egProGroupId(ex),groupTransitionSec:Number(ex.groupTransitionSec??0)}:{}), sets: setsSnap
        };
      });

      // R196: não contabilizar uma sessão (ou agenda) sem qualquer série executada.
      if (totalSetsDone === 0) { setSessionMsg("Registre ao menos uma série antes de concluir a sessão."); return; }
      const sessionRecord = {
        id: sessionRef.current.sessionId,
        studentId: lockedStudentId || activePresc.studentId || "local",
        prescriptionId: activePresc.id,
        prescriptionVersion: activePresc.version || 1,
        prescriptionName: activePresc.name,
        appointmentId: sessionRef.current.appointmentId || null,
        studentMode: Boolean(studentMode),
        dayIdx: safeDayIdx,
        dayLabel: activeDay.label || activeDay.name || `Dia ${safeDayIdx + 1}`,
        status: "completed",
        completion:totalSetsDone<totalSetsCurrentDay?"partial":"full",plannedSets:totalSetsCurrentDay,
        date: todayIso,
        startedAt: sessionStartedAt || finishedAt,
        finishedAt,
        durationSec: execStartMs ? Math.max(1, Math.floor((Date.now() - execStartMs) / 1000)) : execElapsed,
        unit: wUnit,
        totalSetsDone,
        totalVolumeKg: Math.round(totalVolumeKg * 100) / 100, totalVolumeAllKg: Math.round(totalVolumeAllKg * 100) / 100,
        totalWorkingSets, totalCardioDurationSec, totalCardioDistanceKm: Math.round(totalCardioDistanceKm * 1000) / 1000,
        exercises: exerciseSnapshots,
        plannedStrengthVolumeKg:egProAnalyzePrescription({name:activePresc.name,days:[activeDay]}).strengthVolumeKg,
        immutableSnapshot: true
      };

      // R196: sessão e compromisso devem ser confirmados na mesma transação.
      await egProCompleteSessionAtomic(sessionRecord,EG_PRO_DB_NAME,sessionRef.current.writeToken);

      egProSaveActiveSessionDraft(null, sessionOwner());
      sessionRef.current = { sessionId: egProUid("sess"), writeToken: null, prescription: null, appointmentId: null };
      setSessionPaused(false); setUnilateralEdits({});
      setCompletedSets({});
      setSetEdits({});
      setSubstitutions({});
      setSessionStartedAt(null);
      setUndoStack([]);
      setExecStartMs(null);
      setExecElapsed(0);
      setRestEndMs(null);
      setRestPaused(false);
      setRestRemaining(cfg.rest ?? 90);
      setFocusExIdx(0);
      setLastSummary({ session:sessionRecord, dayLabel: sessionRecord.dayLabel, durationSec: sessionRecord.durationSec, totalSetsDone, totalVolumeKg: sessionRecord.totalVolumeKg, unit: wUnit, unfinishedCount: focusExercises.filter(ex => !(ex.sets || []).every((_, si) => completedSets[setKeyOf(ex.id, si)])).length });
      if (typeof onActiveChange === "function") onActiveChange(false);
      setSessionMsg(`Sessão "${sessionRecord.dayLabel}" concluída e salva como snapshot imutável (${totalSetsDone} séries · ${egFmtWeight(sessionRecord.totalVolumeKg, wUnit)}).`);
      await loadTrainingData();
    } catch (err) {
      setSessionMsg(`Erro ao concluir sessão: ${err?.message || err}`);
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  }

  const fmtMMSS = sec => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  const doneCountCurrentDay = focusExercises.reduce((acc, ex) => acc + (ex.sets || []).filter((_, si) => completedSets[setKeyOf(ex.id, si)]).length, 0);
  const totalSetsCurrentDay = focusExercises.reduce((acc, ex) => acc + (ex.sets || []).length, 0);

  return Z9.jsxs("div", {
    id: studentMode ? undefined : "eg-main-content",
    className: studentMode ? "eg-student-mode-engine" : "eg-pro-page",
    children: [
      !studentMode && Z9.jsxs("div", {
        className: "eg-pro-header",
        children: [
          Z9.jsxs("div", {
            children: [
              Z9.jsx("h1", { children: "Treinamento e Execução" }),
              Z9.jsx("p", { children: "Registre as séries, acompanhe o treino e controle os intervalos." })
            ]
          })
        ]
      }),
      !studentMode&&trainingReady&&!prescriptions.length&&Z9.jsxs("section",{className:"eg-card eg-empty",children:[
        Z9.jsx("h2",{children:"Nenhuma ficha de treino disponível."}),
        Z9.jsx("p",{children:"Crie uma ficha ou associe um programa para iniciar o atendimento."}),
        Z9.jsxs("div",{className:"eg-pro-actions",children:[
          Z9.jsx(hr,{className:"eg-btn eg-btn-primary",to:"/prescricao"+(new URLSearchParams(location.hash.split("?")[1]||"").get("student")?"?student="+encodeURIComponent(new URLSearchParams(location.hash.split("?")[1]||"").get("student")):""),children:"Criar ficha"}),
          Z9.jsx(hr,{className:"eg-btn",to:"/programas",children:"Associar programa existente"})
        ]})
      ]}),
      // R128 & R145 — Painel Professional Focus Multidia com Persistência e Snapshot Imutável
      prescriptions.length > 0 && Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 18 },
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsxs("div", {
                children: [
                  Z9.jsx("h2", { children: "Execução do treino" }),
                  Z9.jsx("a", { href: "#eg-training-tools", onClick: e => { e.preventDefault(); document.getElementById("eg-training-tools")?.scrollIntoView({block:"start"}); }, className: "eg-btn eg-btn-sm", children: "Descanso "+fmtMMSS(restRemaining)+" · Ferramentas" }),
                  Z9.jsx("span", { style: { fontSize: "0.78rem", color: "var(--label-2)" }, children: `${doneCountCurrentDay}/${totalSetsCurrentDay} séries concluídas no dia selecionado${sessionStartedAt ? " · Sessão salva localmente" : ""}` })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-pro-actions eg-focus-toolbar",
                children: [
                  Z9.jsx("select", {
                    className: "eg-select",
                    "aria-label": "Selecionar ficha de prescrição",
                    style: { minHeight: 34, width: "auto" },
                    value: activePresc?.id || "",
                    onChange: e => changePrescription(e.target.value),
                    children: prescriptions.map(p => Z9.jsx("option", { value: p.id, children: `${p.name}${p.active ? " (Ativa)" : ""}` }, p.id))
                  }),
                  availableDays.length > 0 && Z9.jsx("select", {
                    className: "eg-select",
                    "aria-label": "Selecionar dia do treino",
                    style: { minHeight: 34, width: "auto" },
                    value: safeDayIdx,
                    onChange: e => changeDay(Number(e.target.value)),
                    children: availableDays.map((d, di) => Z9.jsx("option", { value: di, children: d.label || d.name || `Dia ${di + 1}` }, di))
                  }),
                  !studentMode && activePresc?.studentId && Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/aluno/${encodeURIComponent(activePresc.studentId)}?prescriptionId=${encodeURIComponent(activePresc.id)}`, children: "Iniciar atendimento" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setFocusMode(m => m === "single" ? "list" : "single"), children: focusMode === "single" ? "Ver lista" : "Foco único" }),
                  Z9.jsxs("label", { style: { display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.8rem" }, children: [Z9.jsx("input", { type: "checkbox", checked: autoAdvance, onChange: e => setAutoAdvance(e.target.checked) }), "Avanço auto"] })
                ]
              })
            ]
          }),

          sessionMsg && Z9.jsx("div", { role: "status", className: "eg-alert eg-alert-ok", children: sessionMsg }),
          !sessionStartedAt&&activePresc?.studentId&&!["local","sem_aluno"].includes(activePresc.studentId)&&Z9.jsx(EgPerfReadinessForm,{key:activePresc.studentId,studentId:activePresc.studentId}),
          lastSummary && Z9.jsxs("div", {
            className: "eg-card",
            style: { marginBottom: 12, borderLeft: "4px solid var(--ok, #16a34a)", padding: "10px 14px" },
            children: [
              Z9.jsx("strong", { children: `Resumo da sessão concluída (${lastSummary.dayLabel})` }),
              Z9.jsx("p", { style: { margin: "4px 0 0", fontSize: "0.84rem", color: "var(--label-2)" }, children: `Duração: ${fmtMMSS(lastSummary.durationSec)} · Séries: ${lastSummary.totalSetsDone} · Volume: ${egFmtWeight(lastSummary.totalVolumeKg, lastSummary.unit)}${lastSummary.unfinishedCount ? ` · ${lastSummary.unfinishedCount} exercício(s) com séries pendentes` : ""}` }),
              lastSummary.session&&Z9.jsx(EgPerfPseForm,{key:lastSummary.session.id,studentId:lastSummary.session.studentId,session:lastSummary.session})
            ]
          }),

          !studentMode&&!sessionStartedAt&&latestProgressionSession&&!progressionSession&&Z9.jsx("button",{type:"button",className:"eg-btn",onClick:openProgression,children:"Revisar progressão"}),
          !studentMode&&progressionSession&&Z9.jsxs("section",{className:"eg-card","aria-label":"Revisão de progressão",children:[
            Z9.jsx("h3",{children:"Sugestões de progressão da última sessão"}),
            Z9.jsx("p",{className:"eg-muted",children:"Somente séries completas, comparáveis e com esforço informado. Revise e selecione as sugestões; nenhuma mudança sem sua aprovação."}),
            Z9.jsxs("div",{className:"eg-grid-3",children:[
              Z9.jsxs("label",{className:"eg-field",children:["Modelo de progressão",Z9.jsx("select",{className:"eg-select",value:progressionModel,onChange:e=>{setProgressionModel(e.target.value);setProgressionSelected([]);},children:EG_PRO_PROGRESSION_MODELS.map(([id,label])=>Z9.jsx("option",{value:id,children:label},id))})]}),
              Z9.jsxs("label",{className:"eg-field",children:[`Incremento (${wUnit})`,Z9.jsx("input",{className:"eg-input",type:"number",min:.1,max:25,step:.25,value:progressionIncrement,onChange:e=>{setProgressionIncrement(e.target.value);setProgressionSelected([]);}})]}),
              ["training_max","percent_1rm"].includes(progressionModel)&&Z9.jsxs("label",{className:"eg-field",children:["Percentual da referência",Z9.jsx("input",{className:"eg-input",type:"number",min:30,max:90,value:progressionPercent,onChange:e=>{setProgressionPercent(e.target.value);setProgressionSelected([]);}})]})
            ]}),
            Z9.jsxs("label",{className:"eg-field",children:[Z9.jsx("input",{type:"checkbox",checked:progressionByEquipment,onChange:e=>{setProgressionByEquipment(e.target.checked);setProgressionSelected([]);}})," Sugerir incrementos por equipamento (revisar disponibilidade real)"]}),
            progressionSuggestions.length?progressionSuggestions.map(item=>Z9.jsxs("article",{className:"eg-card","data-progression-exercise":item.exerciseId,children:[
              Z9.jsxs("label",{children:[Z9.jsx("input",{type:"checkbox",checked:progressionSelected.includes(item.exerciseId),onChange:e=>setProgressionSelected(v=>e.target.checked?[...v,item.exerciseId]:v.filter(x=>x!==item.exerciseId))})," "+item.name]}),
              Z9.jsx("p",{children:item.reason}),
              Z9.jsx("ul",{children:item.changes.map(ch=>Z9.jsx("li",{children:`Série ${ch.index+1}: ${egFmtWeight(ch.fromKg,wUnit)} × ${ch.fromReps} → ${egFmtWeight(ch.weightKg,wUnit)} × ${ch.reps}`},ch.index))})
            ]},item.exerciseId)):Z9.jsx("p",{children:"Dados insuficientes ou nenhuma alteração indicada no modelo escolhido."}),
            Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-primary",disabled:progressionBusy||!progressionSelected.length,onClick:approveProgression,children:"Aprovar e atualizar ficha"}),
            Z9.jsx("button",{type:"button",className:"eg-btn",disabled:progressionBusy,onClick:()=>{setProgressionSession(null);setProgressionSelected([]);},children:"Recusar sugestões"})
          ]}),
          focusExercises.length === 0
            ? Z9.jsx("p", { style: { color: "var(--label-2)", fontSize: "0.86rem" }, children: "Nenhum exercício neste dia da ficha." })
            : (focusMode === "single" && currentEx
                ? Z9.jsxs("div", {
                    children: [
                      Z9.jsxs("div", {
                        style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 },
                        children: [
                          Z9.jsxs("div", {
                            children: [
                              Z9.jsx("strong", { children: `Exercício ${safeExIdx + 1}/${focusExercises.length}: ${egProExecutionSubstitution(currentEx, substitutions[`${safeDayIdx}::${currentEx.id}`]).name}` }),
                              substitutions[`${safeDayIdx}::${currentEx.id}`] && Z9.jsx("span", { className: "eg-badge eg-badge-warn", style: { marginLeft: 8 }, children: `Substituto de: ${currentEx.name}` }),
                              Z9.jsx("div", { style: { fontSize: "0.78rem", color: "var(--label-2)" }, children: `${currentEx.muscle || "Geral"} · Método: ${egProMethodLabel(currentEx.method)}${egProGroupId(currentEx)?" · Grupo "+egProGroupId(currentEx):""}${(EG_PRO_GROUP_METHODS.includes(currentEx.method)&&!egProGroupId(currentEx)||EG_PRO_INTRA_METHODS.includes(currentEx.method)&&!currentEx.segmentPlan)?" · Sem configuração; séries comuns":""}` })
                            ]
                          }),
                          Z9.jsxs("div", {
                            className: "eg-pro-actions",
                            children: [
                              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => { setShowSubBox(v => !v); egProGetAll("custom_exercises").then(setSubCatalog).catch(() => setSubCatalog([])); }, children: "Substituir" }),
                              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: undoStack.length === 0, onClick: undoLastAction, children: "Desfazer" }),
                              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: safeExIdx === 0, onClick: () => setFocusExIdx(i => Math.max(0, i - 1)), children: "← Anterior" }),
                              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: safeExIdx >= focusExercises.length - 1, onClick: () => setFocusExIdx(i => Math.min(focusExercises.length - 1, i + 1)), children: "Próximo →" })
                            ]
                          })
                        ]
                      }),

                      Z9.jsx(EgR242Media,{item:typeof substitutions[`${safeDayIdx}::${currentEx.id}`]==="string"?null:currentActual},currentActual.catalogId||currentEx.id),
                      lastExercise && Z9.jsx("p", { className: "eg-muted", "data-eg-exercise-history": true, children: `Última execução (${egProFmtDateBr(lastExercise.date)}): ${lastExercise.exercise.sets.filter(st => st.done).map(st => egProHistorySetText(lastExercise.exercise,st,wUnit,dUnit)).join(" · ")}` }),
                      showSubBox && Z9.jsxs("div", {
                        style: { marginBottom: 10, padding: 10, borderRadius: 10, background: "var(--bg-el)", border: "1px solid var(--sep-op)" },
                        children: [
                          Z9.jsx(EgProCatalogPicker, { context: "treinamento", customExs: subCatalog, multiSelect: false, onAddExercises: items => applySubstitution(items[0]) }),
                          Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setShowSubBox(false), children: "Fechar" })
                        ]
                      }),

                      Z9.jsx("div", {
                        className: "eg-grid-4",
                        children: (currentEx.sets || []).map((s, si) => {
                          const key = setKeyOf(currentEx.id, si);
                          const done = Boolean(completedSets[key]);
                          const edit = setEdits[key] || {};
                          const displayWeight = kg => kg == null || kg === "" ? "" : wUnit === "lb" ? Math.round(Number(kg || 0) * 2.20462 * 100) / 100 : (kg ?? 0);
                          const displayDistance = km => km === "" ? "" : dUnit === "mi" ? Math.round(Number(km || 0) * 0.621371 * 1000) / 1000 : (km ?? 0);
                          const plan=egProSegmentPlan(currentEx,s),segments=edit.segmentReps||[];
                          const weightDisp = displayWeight(edit.weightKg ?? s.weightKg ?? (egProExerciseSemantics(currentActual).bodyweight?0:null));
                          const repsVal = edit.reps ?? s.reps ?? "";
                          const cardio = currentActual.block === "cardiovascular" || currentActual.mode === "cardio";
                          const sem = egProExerciseSemantics(currentActual);
                          const historyPatch=historicalSetPatch(currentActual,s,si);
                          const speed=cardio?egProCardioSpeed(edit.distanceKm??s.distanceKm,edit.durationSec??s.durationSec):null;

                          const input = (label, field, value, config = {}) => Z9.jsxs("label", {
                            style: { fontSize: "0.72rem", color: "var(--label-2)" },
                            children: [label, Z9.jsx("input", { className: "eg-input", style: { minHeight: 32, padding: "4px 6px", fontSize: "0.82rem" }, value, disabled:done||sessionPaused||(segments.length>0&&["leftDisplay","rightDisplay","weightDisplay"].includes(field)), ...config, onChange: e => updateSetEdit(currentEx.id, si, field, e.target.value) })]
                          });
                          return Z9.jsxs("div", {
                            className: `eg-focus-set-card ${done ? "is-done" : ""}`,
                            children: [
                              Z9.jsxs("div", {
                                style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
                                children: [
                                  Z9.jsx("strong", { style: { fontSize: "0.82rem" }, children: `Série ${si + 1} (${EG_PRO_SET_TYPES.find(([key])=>key===s.type)?.[1]||"Trabalho"})` }),
                                  Z9.jsx("span", { className: `eg-badge ${done ? "eg-badge-ok" : "eg-badge-neutral"}`, children: done ? "✓ Feita" : "Pendente" })
                                ]
                              }),
                              Z9.jsx(EgR243SeriesPlan,{set:s}),
                              Z9.jsxs("div", {
                                style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 8 },
                                children: [
                                  ...(cardio ? [
                                      input("Duração (s)", "durationSec", edit.durationSec ?? s.durationSec ?? "", { type: "number", min: 1, max: 86400 }),
                                      input(`Distância (${dUnit})`, "distanceDisplay", displayDistance(edit.distanceKm ?? s.distanceKm ?? 0), { type: "number", min: 0, step: "0.01" }),
                                      Z9.jsx("small",{className:"eg-muted","data-eg-cardio-speed":speed??"",children:"Velocidade média: "+egProFmtSpeed(speed,dUnit)})
                                    ] : egR244IsTimed(currentActual,s) ? [
                                      input(sem.isometric?"Duração isométrica (s)":"Duração da série (s)", "durationSec", edit.durationSec ?? (s.durationSec || ""), {type:"number",min:1,max:86400}),
                                      ...(currentActual.unilateral?[input(`Carga esquerda (${wUnit})`,"leftDisplay",displayWeight(edit.weightLeftKg??s.weightLeftKg??s.weightKg??0),{type:"number",min:0,step:"0.5"}),input(`Carga direita (${wUnit})`,"rightDisplay",displayWeight(edit.weightRightKg??s.weightRightKg??s.weightKg??0),{type:"number",min:0,step:"0.5"})]:[input(`Carga adicional (${wUnit})`, "weightDisplay", weightDisp, {type:"number",min:0,step:"0.5"})])
                                    ] : [
                                      ...(currentActual.unilateral ? [
                                        input(`Carga esquerda (${wUnit})`, "leftDisplay", displayWeight(edit.weightLeftKg ?? s.weightLeftKg ?? s.weightKg ?? (sem.bodyweight?0:null)), { type: "number", min: 0, step: "0.5" }),
                                        input(`Carga direita (${wUnit})`, "rightDisplay", displayWeight(edit.weightRightKg ?? s.weightRightKg ?? s.weightKg ?? (sem.bodyweight?0:null)), { type: "number", min: 0, step: "0.5" })
                                      ] : [input(sem.assisted ? `Assistência (${wUnit})` : sem.bodyweight ? `Carga adicional (${wUnit})` : `Carga (${wUnit})`, "weightDisplay", weightDisp, { type: "number", min: 0, step: "0.5" })]),
                                      ...(plan?.valid?[Z9.jsx("small",{children:`Segmentos previstos: ${plan.reps.join("+")}`})]:[input("Reps", "reps", repsVal, { inputMode: "numeric" })])
                                    ]),
                                  input("RIR", "rir", edit.rir ?? "", { type: "number", min: 0, max: 10, step: "0.5" }),
                                  input("RPE", "rpe", edit.rpe ?? "", { type: "number", min: 1, max: 10, step: "0.5" })
                                ]
                              }),
                              cfg.prefillLastLoad!==false&&historyPatch&&!done&&!setEdits[key]&&Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:sessionPaused,onClick:()=>applyHistoricalSet(currentActual,s,si,historyPatch),children:"Usar última execução"}),
                                                            plan?.valid&&!done&&Z9.jsxs("div",{className:"eg-field",children:[
                                Z9.jsx("strong",{children:`Segmentos registrados: ${segments.length}/${plan.reps.length}`}),
                                input("Reps do segmento","segmentRepsInput",edit.segmentRepsInput??plan.reps[segments.length]??"",{type:"number",min:1,max:100}),
                                Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm eg-btn-primary",disabled:sessionPaused,onClick:()=>recordSegment(currentEx,si),children:"Registrar segmento"}),
                                segments.length>0&&Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:sessionPaused,onClick:()=>clearPartial(currentEx,si),children:"Descartar segmentos"})]}),
                              (!plan?.valid||done)&&Z9.jsx("button", {
                                type: "button",
                                className: `eg-btn eg-btn-sm ${done ? "eg-btn-primary" : ""}`,
                                style: { width: "100%" },
                                onClick: () => toggleSetDone(currentEx.id, si),
                                disabled:draftPending, children: done ? (draftFailed ? "Série não confirmada" : draftPending ? "Salvando série…" : "✓ Concluída (desmarcar)") : "Concluir série"
                              })
                            ]
                          }, si);
                        })
                      })
                    ]
                  })
                : Z9.jsx("div", {
                    className: "eg-grid-2",
                    children: focusExercises.map((ex, i) => {
                      const doneEx = (ex.sets || []).filter((_, si) => completedSets[setKeyOf(ex.id, si)]).length;
                      return Z9.jsxs("div", {
                        style: { padding: 10, borderRadius: 10, border: "1px solid var(--sep-op)", background: "var(--bg-el)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 },
                        children: [
                          Z9.jsxs("div", {
                            children: [
                              Z9.jsx("strong", { children: `${i + 1}. ${egProExecutionSubstitution(ex, substitutions[`${safeDayIdx}::${ex.id}`]).name}` }),
                              Z9.jsx("div", { style: { fontSize: "0.8rem", color: "var(--label-2)" }, children: `${doneEx}/${(ex.sets || []).length} séries · ${ex.muscle || ""}` })
                            ]
                          }),
                          Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => { setFocusExIdx(i); setFocusMode("single"); }, children: "Focar" })
                        ]
                      }, ex.id);
                    })
                  })),

          // Barra de conclusão da sessão (proteção contra duplo clique)
          Z9.jsxs("div", {
            className: "eg-session-banner",
            children: [
              Z9.jsxs("span", { style: { fontSize: "0.82rem", color: "var(--label-2)" }, children: [`Dia ativo: `, Z9.jsx("strong", { children: activeDay?.label || activeDay?.name || "—" }), ` · ${doneCountCurrentDay}/${totalSetsCurrentDay} séries`] }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  sessionStartedAt && Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled:draftPending, onClick: toggleSessionPause, children: draftPending ? "Salvando atendimento…" : sessionPaused ? "Retomar sessão" : "Pausar sessão" }),
                  sessionStartedAt && !confirmCancel && Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setConfirmCancel(true), children: "Cancelar sessão" }),
                  confirmCancel && Z9.jsxs("span", { style: { display: "inline-flex", gap: 6, alignItems: "center" }, children: [
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", style: { borderColor: "var(--err, #dc2626)", color: "var(--err, #dc2626)" }, onClick: discardActiveSession, children: "Confirmar cancelamento" }),
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setConfirmCancel(false), children: "Manter" })
                  ] }),
                  Z9.jsx("button", {
                    type: "button",
                    className: "eg-btn eg-btn-primary",
                    disabled: finishing || !activeDay || Boolean(activePresc?.egSchemaIssues?.length) || totalSetsCurrentDay === 0,
                    onClick: finishSession,
                    "aria-label": "Concluir sessão", children: finishing ? "Salvando sessão…" : doneCountCurrentDay>0&&doneCountCurrentDay<totalSetsCurrentDay ? `Concluir sessão parcial (${doneCountCurrentDay}/${totalSetsCurrentDay})` : "Concluir sessão"
                  })
                ]
              })
            ]
          }),

          recentSessions.length > 0 && Z9.jsxs("div", {
            style: { marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--sep-op)" },
            children: [
              Z9.jsx("strong", { style: { fontSize: "0.84rem", display: "block", marginBottom: 6 }, children: `Sessões concluídas recentes (${recentSessions.length})` }),
              Z9.jsx("div", {
                className: "eg-grid-2",
                children: recentSessions.slice(0, 4).map(s => Z9.jsxs("div", {
                  style: { padding: 8, borderRadius: 8, border: "1px solid var(--sep-op)", background: "var(--bg-el)", fontSize: "0.8rem" },
                  children: [
                    Z9.jsx("strong", { children: `${egProFmtDateBr(s.date)} · ${s.prescriptionName} (${s.dayLabel})` }),
                    Z9.jsx("div", { style: { color: "var(--label-2)" }, children: `${s.totalSetsDone} séries · ${egFmtWeight(s.totalVolumeKg || 0, wUnit)} · ${fmtMMSS(s.durationSec || 0)}` })
                  ]
                }, s.id))
              })
            ]
          })
        ]
      }),

      !prescriptions.length&&!studentMode&&Z9.jsx("h2",{children:"Ferramentas avulsas"}),
      Z9.jsxs("div", {
        id: "eg-training-tools",
        className: "eg-grid-3 eg-training-tools",
        style: { marginBottom: 18 },
        children: [
          // Temporizador de descanso (timestamps)
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsxs("div", {
                className: "eg-card-head",
                children: [
                  Z9.jsx("h2", { children: "Descanso" }),
                  Z9.jsx("span", { className: `eg-badge ${restEndMs && !restPaused ? "eg-badge-ok" : "eg-badge-neutral"}`, children: restEndMs && !restPaused ? "● Ativo" : "○ Parado" })
                ]
              }),
              Z9.jsx("div", { style: { fontSize: "2rem", fontWeight: 800, fontVariantNumeric: "tabular-nums", marginBottom: 10 }, children: fmtMMSS(restRemaining) }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: () => startRest(restRemaining || restDuration), children: "Iniciar" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => { if (restEndMs) { setRestPaused(p => !p); if (restPaused) setRestEndMs(Date.now() + restRemaining * 1000); } }, children: restPaused ? "Retomar" : "Pausar" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => adjustRest(-15), children: "-15s" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => adjustRest(15), children: "+15s" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => { setRestEndMs(null); setRestPaused(false); setRestFinished(false);setRestRemaining(cfg.rest ?? 90); }, children: "Reiniciar" })
                ]
              }),
              cfg.timerAlerts&&restFinished&&Z9.jsx("p",{role:"status",className:"eg-alert eg-alert-ok",children:"Descanso concluído."}),
              Z9.jsx("p", { style: { fontSize: "0.74rem", color: "var(--label-2)", margin: "8px 0 0" }, children: "Usa relógio do sistema; em abas suspensas da PWA o alerta sonoro depende do navegador." })
            ]
          }),

          // Cronômetro de execução
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsx("div", { className: "eg-card-head", children: Z9.jsx("h2", { children: "Cronômetro de Execução" }) }),
              Z9.jsx("div", { style: { fontSize: "2rem", fontWeight: 800, fontVariantNumeric: "tabular-nums", marginBottom: 10 }, children: fmtMMSS(execElapsed) }),
              Z9.jsx("p",{className:"eg-muted",children:"Referência de execução: "+fmtMMSS(Number(cfg.executionTimerDefault??60))+" (não interrompe automaticamente)."}),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: () => setExecStartMs(Date.now() - execElapsed * 1000), children: execStartMs ? "Rodando" : "Iniciar" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: pauseExecutionClock, children: "Pausar" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => { setExecStartMs(null); setExecElapsed(0); }, children: "Zerar" })
                ]
              })
            ]
          }),

          // Calculadora de Anilhas (R130)
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsx("div", { className: "eg-card-head", children: Z9.jsx("h2", { children: `Calculadora de Anilhas (${wUnit})` }) }),
              Z9.jsxs("div", {
                style: { display: "flex", gap: 8, alignItems: "center", marginBottom: 8 },
                children: [
                  Z9.jsx("input", { type: "number", step: "0.5", className: "eg-input", value: plateTarget, onChange: e => setPlateTarget(e.target.value), "aria-label": `Carga alvo em ${wUnit}` }),
                  Z9.jsx("span", { style: { fontSize: "0.82rem", color: "var(--label-2)", whiteSpace: "nowrap" }, children: `Barra: ${plateResult.barDisplay} ${wUnit}` })
                ]
              }),
              plateResult.valid
                ? Z9.jsxs("div", {
                    style: { fontSize: "0.84rem" },
                    children: [
                      Z9.jsx("strong", { children: "Por lado: " }),
                      plateResult.perSide.length ? plateResult.perSide.map(x => `${x.count}× ${x.plate}${wUnit}`).join(" + ") : (plateResult.note || "Apenas barra"),
                      Z9.jsx("div", { style: { fontSize: "0.76rem", color: "var(--label-2)", marginTop: 4 }, children: `Total montado: ${plateResult.achieved} ${wUnit}${plateResult.diff ? ` (dif. ${plateResult.diff} ${wUnit})` : ""}` })
                    ]
                  })
                : Z9.jsx("p", { style: { fontSize: "0.82rem", color: "var(--eg-warn)" }, children: plateResult.reason })
            ]
          })
        ]
      }),

      /* R169 — Removida renderização duplicada da tela legada YTe */
    ]
  });
}

/**
 * R131–R134 — Agenda (Dia/Semana/Mês/Lista, Recorrência), Aderência,
 * Feedback Pós-Treino e Check-ins Periódicos.
 */
function EgAgendaModule() {
  const scope=egProUseScope();
  const [tab, setTab] = X9.useState("agenda");
  const [viewMode, setViewMode] = X9.useState("list");
  const [anchorDate,setAnchorDate]=X9.useState(egProLocalDateIso);
  const [editAgenda,setEditAgenda]=X9.useState(null);
  const [agendaBusy,setAgendaBusy]=X9.useState(false);
  const agendaBusyRef=X9.useRef(false);
  const [students, setStudents] = X9.useState([]);
  const [agenda, setAgenda] = X9.useState([]);
  const [feedbacks, setFeedbacks] = X9.useState([]);
  const [checkins, setCheckins] = X9.useState([]);
  const [filterStudent, setFilterStudent] = X9.useState("");
  const [periodDays, setPeriodDays] = X9.useState(30);
  const [msg, setMsg] = X9.useState("");

  const todayIso = egProLocalDateIso();
  // O perfil de um aluno pode informar um ID explícito; Agenda geral nunca presume o primeiro.
  const originStudent= X9.useMemo(()=>new URLSearchParams(location.hash.split("?")[1]||"").get("student")||"",[]);
  const originApplied=X9.useRef(false);
  const [agForm, setAgForm] = X9.useState({ studentId: "", date: todayIso, time: "08:00", title: "Treino Presencial", repeatWeeks: 1 });
  const [fbForm, setFbForm] = X9.useState({ studentId: "", date: todayIso, effort: 7, disposition: 8, difficulty: 6, satisfaction: 9, discomfort: false, discomfortLocation: "", discomfortIntensity: 0, notes: "" });
  const [ckForm, setCkForm] = X9.useState({ studentId: "", date: todayIso, disposition: 8, recovery: 8, adherence: 9, difficulties: "", preferences: "", notes: "" });

  async function reload() {
    const [scoped, ag, fb, ck] = await Promise.all([
      egProScopeContext(scope,originStudent||null),
      egProGetAll("agenda").catch(() => []),
      egProGetAll("feedbacks").catch(() => []),
      egProGetAll("checkins").catch(() => [])
    ]);
    const stus=scoped.active;
    setStudents(stus);
    setFilterStudent(v=>scoped.ids.has(String(v))?v:"");
    setEditAgenda(v=>v&&scoped.ids.has(String(v.studentId))?v:null);
    setAgForm(f=>editAgenda?.studentId===f.studentId||stus.some(s=>s.id===f.studentId)?f:{...f,studentId:""});
    setFbForm(f=>stus.some(s=>s.id===f.studentId)?f:{...f,studentId:""});
    setCkForm(f=>stus.some(s=>s.id===f.studentId)?f:{...f,studentId:""});
    setAgenda(egProScopeRows(ag,scoped.ids).sort((a, b) => `${a.date} ${a.time || ""}`.localeCompare(`${b.date} ${b.time || ""}`)));
    setFeedbacks(egProScopeRows(fb,scoped.ids).filter(f=>f.kind!==EG_PERF_PSE).sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))));
    setCheckins(egProScopeRows(ck,scoped.ids).filter(c=>![EG_PERF_READY,EG_PERF_REST].includes(c.kind)).sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))));
    if (!originApplied.current) {
      originApplied.current=true;
      if(originStudent&&stus.some(s=>s.id===originStudent&&!s.archivedAt)){
        setAgForm(f=>({...f,studentId:originStudent}));
        setFbForm(f=>({...f,studentId:originStudent}));
        setCkForm(f=>({...f,studentId:originStudent}));
      }
    }
  }

  X9.useEffect(() => {
    reload();
    const unsub = typeof egProOnSync === "function" ? egProOnSync(() => reload()) : () => {};
    return () => unsub();
  }, [scope]);

  async function withAgendaSave(work) {
    if(agendaBusyRef.current)return;
    agendaBusyRef.current=true;setAgendaBusy(true);
    try{await work();await reload();}
    catch(err){setMsg("Falha na agenda: "+(err.message||"alteração não gravada."));}
    finally{agendaBusyRef.current=false;setAgendaBusy(false);}
  }
  async function addAgenda(e) {
    e.preventDefault();
    if(!agForm.studentId||(!editAgenda&&!students.some(s=>s.id===agForm.studentId))){setMsg("Selecione um aluno.");document.querySelector('[aria-label="Aluno do compromisso"]')?.focus();return;}
    await withAgendaSave(async()=>{
      const saved=await egProSaveAgendaAtomic(agForm,editAgenda);
      setMsg(editAgenda?"Compromisso atualizado e histórico preservado.":`${saved.length} agendamento(s) salvo(s) na agenda.`);
      setEditAgenda(null);setAgForm(f=>({...f,studentId:originStudent&&students.some(s=>s.id===originStudent)?originStudent:"",repeatWeeks:1}));
    });
  }
  function openAgendaEdit(item) {
    setEditAgenda(item);setAgForm({studentId:item.studentId,date:item.date,time:item.time||"08:00",title:item.title||"Sessão",repeatWeeks:1});
  }
  function cancelAgendaEdit() {
    setEditAgenda(null);setAgForm(f=>({...f,studentId:originStudent&&students.some(s=>s.id===originStudent)?originStudent:"",date:todayIso,time:"08:00",title:"Treino Presencial",repeatWeeks:1}));setMsg("Edição cancelada; compromisso preservado.");
  }
  async function setAgendaStatus(item,status) {
    await withAgendaSave(async()=>{await egProSaveAgendaAtomic(item,item,status);setMsg("Situação atualizada.");});
  }
  function moveAgendaDate(delta) {
    if(viewMode==="month"){
      const date=new Date(anchorDate.slice(0,7)+"-01T00:00:00Z");
      date.setUTCMonth(date.getUTCMonth()+delta);setAnchorDate(date.toISOString().slice(0,10));
    }else setAnchorDate(egProShiftCivilDate(anchorDate,delta*(viewMode==="week"?7:1)));
  }
  async function saveFeedback(e) {
    e.preventDefault();
    if (!fbForm.studentId||!students.some(s=>s.id===fbForm.studentId)){setMsg("Selecione um aluno.");document.querySelector('[aria-label="Aluno do feedback"]')?.focus();return;}
    const stu = students.find(s => s.id === fbForm.studentId);
    await egProPut("feedbacks", {
      id: egProUid("fb"),
      ...fbForm,
      studentName: stu ? stu.name : fbForm.studentId,
      effort: Number(fbForm.effort),
      disposition: Number(fbForm.disposition),
      difficulty: Number(fbForm.difficulty),
      satisfaction: Number(fbForm.satisfaction),
      discomfortIntensity: fbForm.discomfort ? Number(fbForm.discomfortIntensity) : 0,
      editHistory: []
    });
    setMsg("Feedback pós-treino registrado. Nenhuma alteração automática foi aplicada à prescrição.");
    reload();
  }

  async function saveCheckin(e) {
    e.preventDefault();
    if (!ckForm.studentId||!students.some(s=>s.id===ckForm.studentId)){setMsg("Selecione um aluno.");document.querySelector('[aria-label="Aluno do check-in"]')?.focus();return;}
    const stu = students.find(s => s.id === ckForm.studentId);
    await egProPut("checkins", {
      id: egProUid("ck"),
      ...ckForm,
      studentName: stu ? stu.name : ckForm.studentId,
      disposition: Number(ckForm.disposition),
      recovery: Number(ckForm.recovery),
      adherence: Number(ckForm.adherence)
    });
    setMsg("Check-in periódico registrado para revisão profissional.");
    reload();
  }

  const filteredAgenda = agenda.filter(a => !filterStudent || a.studentId === filterStudent);
  const adherence = egProCalcAdherence(filteredAgenda, periodDays);
  const monday=egProShiftCivilDate(anchorDate,-((new Date(anchorDate+"T00:00:00Z").getUTCDay()+6)%7));
  const sunday=egProShiftCivilDate(monday,6);
  const monthStart=anchorDate.slice(0,7)+"-01";
  const monthEnd=egProShiftCivilDate(new Date(Date.UTC(Number(anchorDate.slice(0,4)),Number(anchorDate.slice(5,7)),1)).toISOString().slice(0,10),-1);
  const windowStart=viewMode==="day"?anchorDate:viewMode==="week"?monday:monthStart;
  const windowEnd=viewMode==="day"?anchorDate:viewMode==="week"?sunday:monthEnd;
  const shownAgenda=filteredAgenda.filter(a=>viewMode==="list"||(a.date>=windowStart&&a.date<=windowEnd));
  const activeAgendaIds=new Set(students.map(s=>s.id));

  const statusMeta = {
    scheduled: { cls: "eg-badge-info", label: "● Agendado" },
    completed: { cls: "eg-badge-ok", label: "✓ Concluído" },
    missed: { cls: "eg-badge-danger", label: "✕ Falta" },
    justified: { cls: "eg-badge-warn", label: "◐ Falta justificada" },
    canceled: { cls: "eg-badge-neutral", label: "○ Cancelado" }
  };

  return Z9.jsxs("main", {
    id: "eg-main-content",
    className: "eg-pro-page",
    children: [
      Z9.jsxs("div", {
        className: "eg-pro-header",
        children: [
          Z9.jsxs("div", {
            children: [
              Z9.jsx("h1", { children: "Agenda, Aderência e Feedbacks" }),
              Z9.jsx("p", { children: "Programação presencial com recorrência, cálculo transparente de aderência, feedback pós-treino e check-ins periódicos." })
            ]
          }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsxs("select", { className: "eg-select", style: { width: "auto" }, "aria-label": "Filtrar aluno da agenda", value: filterStudent, onChange: e => setFilterStudent(e.target.value), children: [Z9.jsx("option", { value: "", children: "Todos os alunos" }), students.map(s => Z9.jsx("option", { value: s.id, children: egProStudentLabel(s, students) }, s.id))] }),
              Z9.jsxs("select", { className: "eg-select", style: { width: "auto" }, "aria-label": "Período de aderência", value: periodDays, onChange: e => setPeriodDays(Number(e.target.value)), children: [[7, "7 dias"], [30, "30 dias"], [90, "90 dias"], [365, "365 dias"]].map(([d, l]) => Z9.jsx("option", { value: d, children: l }, d)) })
            ]
          })
        ]
      }),

      msg && Z9.jsx("div", { role: "status", className: "eg-alert eg-alert-ok", children: msg }),

      // KPIs de Aderência (R132)
      Z9.jsxs("section", {
        className: "eg-kpi-grid",
        children: [
          Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: `Aderência (${periodDays}d)` }), Z9.jsx("strong", { className: "eg-kpi-value", children: adherence.adherencePct != null ? `${egProPctBr(adherence.adherencePct)}` : "Sem dados" }), Z9.jsx("span", { className: "eg-kpi-sub", children: adherence.formula })] }),
          Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Concluídos / Efetivos" }), Z9.jsx("strong", { className: "eg-kpi-value", children: `${adherence.completed} / ${adherence.effectiveDenominator}` }), Z9.jsx("span", { className: "eg-kpi-sub", children: `Frequência: ${egProNumberBr(adherence.weeklyFreq)}x/sem` })] }),
          Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Faltas / Justificadas" }), Z9.jsx("strong", { className: "eg-kpi-value", children: `${adherence.missed} / ${adherence.justified}` }), Z9.jsx("span", { className: "eg-kpi-sub", children: `Cancelados: ${adherence.canceled}` })] }),
          Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Feedbacks e Check-ins" }), Z9.jsx("strong", { className: "eg-kpi-value", children: String(feedbacks.length + checkins.length) }), Z9.jsx("span", { className: "eg-kpi-sub", children: `${feedbacks.length} pós-treino · ${checkins.length} check-ins` })] })
        ]
      }),

      Z9.jsxs("div", {
        className: "eg-tablist",
        children: [
          Z9.jsx("button", { type: "button", className: "eg-tab-btn", "aria-pressed": tab === "agenda", onClick: () => setTab("agenda"), children: "Agenda e Aderência" }),
          Z9.jsx("button", { type: "button", className: "eg-tab-btn", "aria-pressed": tab === "feedback", onClick: () => setTab("feedback"), children: `Feedback pós-treino (${feedbacks.length})` }),
          Z9.jsx("button", { type: "button", className: "eg-tab-btn", "aria-pressed": tab === "checkin", onClick: () => setTab("checkin"), children: `Check-in periódico (${checkins.length})` })
        ]
      }),

      tab === "agenda" && Z9.jsxs("div", {
        className: "eg-grid-2",
        children: [
          Z9.jsxs("form", {
            className: "eg-card",
            onSubmit: addAgenda,
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: editAgenda?"Editar compromisso":"Agendar sessão" }),
              Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 10 }, children: [Z9.jsx("label", { children: "Aluno" }), Z9.jsxs("select", { className: "eg-select", "aria-label": "Aluno do compromisso", value: agForm.studentId, disabled:!!editAgenda||agendaBusy,onChange: e => setAgForm({ ...agForm, studentId: e.target.value }), children: [Z9.jsx("option", { value: "", children: "Selecione um aluno." }), students.map(s => Z9.jsx("option", { value: s.id, children: egProStudentLabel(s, students) }, s.id))] })] }),
              Z9.jsxs("div", { className: "eg-grid-3", style: { marginBottom: 10 }, children: [
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Data" }), Z9.jsx("input", { type: "date", className: "eg-input", "aria-label": "Data do compromisso", value: agForm.date, onChange: e => setAgForm({ ...agForm, date: e.target.value }) })] }),
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Horário" }), Z9.jsx("input", { type: "time", className: "eg-input", "aria-label": "Horário do compromisso", value: agForm.time, onChange: e => setAgForm({ ...agForm, time: e.target.value }) })] }),
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Recorrência (sem.)" }), Z9.jsx("input", { type: "number", min: 1, max: 12, className: "eg-input", "aria-label": "Recorrência em semanas", value: agForm.repeatWeeks,disabled:!!editAgenda||agendaBusy,onChange: e => setAgForm({ ...agForm, repeatWeeks: e.target.value }) })] })
              ] }),
              Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 12 }, children: [Z9.jsx("label", { children: "Descrição" }), Z9.jsx("input", { className: "eg-input", "aria-label": "Descrição do compromisso", value: agForm.title, onChange: e => setAgForm({ ...agForm, title: e.target.value }) })] }),
              Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-primary",disabled:agendaBusy, children: editAgenda?"Salvar alterações do compromisso":"Salvar na agenda" }),
              editAgenda&&Z9.jsx("button",{type:"button",className:"eg-btn",disabled:agendaBusy,onClick:cancelAgendaEdit,children:"Cancelar edição do compromisso"})
            ]
          }),

          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsxs("div", {
                className: "eg-card-head",
                children: [
                  Z9.jsx("h2", { children: "Compromissos" }),
                  Z9.jsxs("div", {
                    className: "eg-pro-actions",
                    children: [
                      ["day", "Dia"], ["week", "Semana"], ["month", "Mês"], ["list", "Lista"]
                    ].map(([vm, vl]) => Z9.jsx("button", { type: "button", className: `eg-btn eg-btn-sm ${viewMode === vm ? "eg-btn-primary" : ""}`, onClick: () => setViewMode(vm), children: vl }, vm))
                  })
                ]
              }),
              viewMode!=="list"&&Z9.jsxs("div",{className:"eg-pro-actions",children:[
                Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>moveAgendaDate(-1),children:"Anterior"}),
                Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>setAnchorDate(todayIso),children:"Hoje"}),
                Z9.jsx("input",{type:"date","aria-label":"Data de referência",className:"eg-input",value:anchorDate,onChange:e=>egProValidCivilDate(e.target.value)&&setAnchorDate(e.target.value)}),
                Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>moveAgendaDate(1),children:"Próximo"}),
                Z9.jsx("span",{className:"eg-muted",children:`${egProFmtDateBr(windowStart)} – ${egProFmtDateBr(windowEnd)}`})]}),
              shownAgenda.length === 0
                ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum compromisso agendado para o filtro atual." })
                : Z9.jsx("div", {
                    tabIndex:0,role:"region","aria-label":"Lista de compromissos", style: { display: "flex", flexDirection: "column", gap: 8, maxHeight: 420, overflowY: "auto" },
                    children: shownAgenda.map(a => {
                        const sm = statusMeta[a.status] || statusMeta.scheduled;
                        return Z9.jsxs("article", {
                          style: { padding: 10, borderRadius: 10, border: "1px solid var(--sep-op)", background: "var(--bg-el)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" },
                          children: [
                            Z9.jsxs("div", {
                              children: [
                                Z9.jsx("strong", { children: `${a.date.split("-").reverse().join("/")} ${a.time || ""} · ${a.studentName || a.studentId}` }),
                                Z9.jsx("div", { style: { fontSize: "0.78rem", color: "var(--label-2)" }, children: a.title })
                              ]
                            }),
                            Z9.jsxs("div", {
                              className: "eg-pro-actions",
                              children: [
                                Z9.jsx("span", { className: `eg-badge ${sm.cls}`, children: a.completion==="partial"?sm.label+" · parcial":sm.label }),
                                a.status==="scheduled"&&activeAgendaIds.has(a.studentId)&&Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/aluno/${encodeURIComponent(a.studentId)}?appt=${encodeURIComponent(a.id)}`, children: "Iniciar atendimento" }),
                                !a.sessionId&&activeAgendaIds.has(a.studentId)&&Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:agendaBusy,onClick:()=>openAgendaEdit(a),children:a.status==="scheduled"?"Editar compromisso":"Reagendar"}),
                                a.editHistory?.length>0&&Z9.jsx("small",{className:"eg-muted",children:`${a.editHistory.length} alteração(ões) registrada(s)`}),
                                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled:agendaBusy||!!a.sessionId||!activeAgendaIds.has(a.studentId),onClick: () => setAgendaStatus(a, "completed"), children: "✓" }),
                                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled:agendaBusy||!!a.sessionId,onClick: () => setAgendaStatus(a, "missed"), children: "Falta" }),
                                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled:agendaBusy||!!a.sessionId,onClick: () => setAgendaStatus(a, "justified"), children: "Justif." }),
                                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled:agendaBusy||!!a.sessionId,onClick: () => setAgendaStatus(a, "canceled"), children: "Cancelar" })
                              ]
                            })
                          ]
                        }, a.id);
                      })
                  })
            ]
          })
        ]
      }),

      tab === "feedback" && Z9.jsxs("div", {
        className: "eg-grid-2",
        children: [
          Z9.jsxs("form", {
            className: "eg-card",
            onSubmit: saveFeedback,
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: "Registrar feedback pós-treino (opcional)" }),
              Z9.jsx("p", { style: { fontSize: "0.8rem", color: "var(--label-2)", marginTop: 0 }, children: "Registro descritivo para acompanhamento profissional. Não realiza diagnóstico médico nem alterações automáticas." }),
              Z9.jsxs("div", { className: "eg-grid-2", style: { marginBottom: 10 }, children: [
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Aluno" }), Z9.jsxs("select", { className: "eg-select", "aria-label":"Aluno do feedback",value: fbForm.studentId, onChange: e => setFbForm({ ...fbForm, studentId: e.target.value }), children: [Z9.jsx("option", { value: "", children: "Selecione um aluno." }), students.map(s => Z9.jsx("option", { value: s.id, children: egProStudentLabel(s, students) }, s.id))] })] }),
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Data" }), Z9.jsx("input", { type: "date", className: "eg-input", value: fbForm.date, onChange: e => setFbForm({ ...fbForm, date: e.target.value }) })] })
              ] }),
              Z9.jsxs("div", { className: "eg-grid-4", style: { marginBottom: 10 }, children: [
                [["effort", "Esforço (0–10)"], ["disposition", "Disposição (0–10)"], ["difficulty", "Dificuldade (0–10)"], ["satisfaction", "Satisfação (0–10)"]].map(([k2, l]) => Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: l }), Z9.jsx("input", { type: "number", min: 0, max: 10, className: "eg-input", value: fbForm[k2], onChange: e => setFbForm({ ...fbForm, [k2]: e.target.value }) })] }, k2))
              ] }),
              Z9.jsxs("label", { style: { display: "flex", alignItems: "center", gap: 6, marginBottom: 8, fontSize: "0.86rem" }, children: [Z9.jsx("input", { type: "checkbox", checked: fbForm.discomfort, onChange: e => setFbForm({ ...fbForm, discomfort: e.target.checked }) }), "Aluno informou algum desconforto?"] }),
              fbForm.discomfort && Z9.jsxs("div", { className: "eg-grid-2", style: { marginBottom: 10 }, children: [
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Local informado" }), Z9.jsx("input", { className: "eg-input", value: fbForm.discomfortLocation, onChange: e => setFbForm({ ...fbForm, discomfortLocation: e.target.value }), placeholder: "Ex.: ombro direito" })] }),
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Intensidade (0–10)" }), Z9.jsx("input", { type: "number", min: 0, max: 10, className: "eg-input", value: fbForm.discomfortIntensity, onChange: e => setFbForm({ ...fbForm, discomfortIntensity: e.target.value }) })] })
              ] }),
              Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 12 }, children: [Z9.jsx("label", { children: "Observações" }), Z9.jsx("textarea", { className: "eg-textarea", value: fbForm.notes, onChange: e => setFbForm({ ...fbForm, notes: e.target.value }) })] }),
              Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-primary", children: "Salvar feedback" })
            ]
          }),
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: "Histórico de feedbacks" }),
              feedbacks.length === 0
                ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum feedback registrado." })
                : feedbacks.map(f => Z9.jsxs("article", {
                    style: { padding: 10, borderRadius: 10, border: "1px solid var(--sep-op)", background: "var(--bg-el)", marginBottom: 8 },
                    children: [
                      Z9.jsx("strong", { children: `${egProFmtDateBr(f.date)} · ${f.studentName || f.studentId}` }),
                      Z9.jsx("div", { style: { fontSize: "0.82rem", color: "var(--label-2)" }, children: `Esforço ${f.effort}/10 · Disposição ${f.disposition}/10 · Satisfação ${f.satisfaction}/10` }),
                      f.discomfort && Z9.jsx("div", { style: { fontSize: "0.8rem", color: "var(--eg-warn)" }, children: `Desconforto: ${f.discomfortLocation || "geral"} (${f.discomfortIntensity}/10)` }),
                      f.notes && Z9.jsx("p", { style: { fontSize: "0.82rem", margin: "4px 0 0" }, children: f.notes })
                    ]
                  }, f.id))
            ]
          })
        ]
      }),

      tab === "checkin" && Z9.jsxs("div", {
        className: "eg-grid-2",
        children: [
          Z9.jsxs("form", {
            className: "eg-card",
            onSubmit: saveCheckin,
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: "Novo check-in periódico" }),
              Z9.jsxs("div", { className: "eg-grid-2", style: { marginBottom: 10 }, children: [
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Aluno" }), Z9.jsxs("select", { className: "eg-select", "aria-label":"Aluno do check-in",value: ckForm.studentId, onChange: e => setCkForm({ ...ckForm, studentId: e.target.value }), children: [Z9.jsx("option", { value: "", children: "Selecione um aluno." }), students.map(s => Z9.jsx("option", { value: s.id, children: egProStudentLabel(s, students) }, s.id))] })] }),
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Data" }), Z9.jsx("input", { type: "date", className: "eg-input", value: ckForm.date, onChange: e => setCkForm({ ...ckForm, date: e.target.value }) })] })
              ] }),
              Z9.jsxs("div", { className: "eg-grid-3", style: { marginBottom: 10 }, children: [
                [["disposition", "Disposição (0–10)"], ["recovery", "Recuperação percebida (0–10)"], ["adherence", "Aderência percebida (0–10)"]].map(([k2, l]) => Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: l }), Z9.jsx("input", { type: "number", min: 0, max: 10, className: "eg-input", value: ckForm[k2], onChange: e => setCkForm({ ...ckForm, [k2]: e.target.value }) })] }, k2))
              ] }),
              Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 10 }, children: [Z9.jsx("label", { children: "Dificuldades da semana" }), Z9.jsx("input", { className: "eg-input", value: ckForm.difficulties, onChange: e => setCkForm({ ...ckForm, difficulties: e.target.value }) })] }),
              Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 12 }, children: [Z9.jsx("label", { children: "Observações e preferências" }), Z9.jsx("textarea", { className: "eg-textarea", value: ckForm.notes, onChange: e => setCkForm({ ...ckForm, notes: e.target.value }) })] }),
              Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-primary", children: "Registrar check-in" })
            ]
          }),
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: "Tendências de check-ins" }),
              checkins.length === 0
                ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum check-in registrado." })
                : checkins.map(c => Z9.jsxs("article", {
                    style: { padding: 10, borderRadius: 10, border: "1px solid var(--sep-op)", background: "var(--bg-el)", marginBottom: 8 },
                    children: [
                      Z9.jsx("strong", { children: `${egProFmtDateBr(c.date)} · ${c.studentName || c.studentId}` }),
                      Z9.jsx("div", { style: { fontSize: "0.82rem", color: "var(--label-2)" }, children: `Disposição ${c.disposition}/10 · Recuperação ${c.recovery}/10 · Aderência ${c.adherence}/10` }),
                      c.difficulties && Z9.jsx("div", { style: { fontSize: "0.8rem" }, children: `Dificuldades: ${c.difficulties}` })
                    ]
                  }, c.id))
            ]
          })
        ]
      })
    ]
  });
}



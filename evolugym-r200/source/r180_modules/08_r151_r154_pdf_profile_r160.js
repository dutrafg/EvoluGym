/* ==========================================================================
   EvoluGym Professional 2.0 — Módulo R151–R160
   • R151/R152: Motor de PDF de Evolução Profissional (2–4 páginas A4, SVG)
   • R152: Gerador do aluno sintético obrigatório (Gabriel — Aluno Teste)
   • R153/R154: Cadastro Profissional de Alunos, Histórico de Peso e Perfil Unificado
   ========================================================================== */

const EG_PRO_GOAL_OPTIONS = Object.freeze([
  "Hipertrofia",
  "Emagrecimento",
  "Ganho de força",
  "Condicionamento físico",
  "Saúde e qualidade de vida",
  "Desempenho esportivo",
  "Outro"
]);

const EG_PRO_LEVEL_OPTIONS = Object.freeze([
  { id: "iniciante", label: "Iniciante" },
  { id: "intermediario", label: "Intermediário" },
  { id: "avancado", label: "Avançado" }
]);

const EG_PRO_STATUS_OPTIONS = Object.freeze([
  { id: "ativo", label: "Ativo" },
  { id: "inativo", label: "Inativo" },
  { id: "bloqueado", label: "Bloqueado" }
]);

/**
 * R153 — Calcula a idade em anos completos a partir de uma data ISO (YYYY-MM-DD).
 * Retorna null se a data for ausente, inválida ou futura.
 */
function egProValidCivilDate(value) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||"")))return false;
  const d=new Date(value+"T00:00:00Z");
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
function egProCalcAge(birthDateIso, refDateIso) {
  if (!egProValidCivilDate(birthDateIso)) return null;
  const refStr = refDateIso || egProLocalDateIso();
  if (!egProValidCivilDate(refStr)||birthDateIso > refStr) return null;
  const [by, bm, bd] = birthDateIso.split("-").map(Number);
  const [ry, rm, rd] = refStr.split("-").map(Number);
  if (!by || bm < 1 || bm > 12 || bd < 1 || bd > 31) return null;
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  if (age < 0 || age > 120) return null;
  return age;
}

/**
 * R153 — Normaliza e migra com segurança os metadados de alunos antigos (R111–R150)
 * para o esquema completo R153 sem perder nenhum dado existente.
 */
function egProNormalizeStudentMeta(raw = {}, student = null) {
  const today = egProLocalDateIso();
  const weightHistory = Array.isArray(raw.weightHistory)
    ? raw.weightHistory
        .filter(e => e && /^\d{4}-\d{2}-\d{2}$/.test(String(e.date || "")) && Number.isFinite(Number(e.weightKg)) && Number(e.weightKg) > 0)
        .map(e => ({ date: String(e.date), weightKg: Math.round(Number(e.weightKg) * 10) / 10, note: String(e.note || "").trim().slice(0, 120) }))
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const latestWeight = weightHistory.length ? weightHistory[weightHistory.length - 1].weightKg : (Number.isFinite(Number(raw.bodyweightKg)) && Number(raw.bodyweightKg) > 0 ? Math.round(Number(raw.bodyweightKg) * 10) / 10 : null);
  return {
    id: raw.id || raw.studentId || student?.id || "",
    studentId: raw.studentId || raw.id || student?.id || "",
    fullName: String(raw.fullName || student?.name || "").trim(),
    preferredName: String(raw.preferredName || "").trim(),
    birthDate: String(raw.birthDate || "").trim(),
    sex: String(raw.sex || "").trim(),
    phone: String(raw.phone || "").trim(),
    email: String(raw.email || "").trim(),
    startDate: String(raw.startDate || "").trim(),
    status: raw.status==="bloqueado"?"bloqueado":raw.status==="arquivado"?"inativo":["ativo","inativo"].includes(raw.status)?raw.status:(student?.archivedAt||student?.archived?"inativo":"ativo"),
    demoDataset:raw.demoDataset==="evolugym-r216-demo-v1"?raw.demoDataset:"",
    statusReason:String(raw.statusReason||"").trim().slice(0,300),
    statusChangedAt:Number.isFinite(Date.parse(raw.statusChangedAt||student?.archivedAt||""))?String(raw.statusChangedAt||student?.archivedAt):"",
    bodyweightKg: latestWeight,
    heightCm: Number.isFinite(Number(raw.heightCm)) && Number(raw.heightCm) > 0 ? Math.round(Number(raw.heightCm) * 10) / 10 : null,
    weightHistory,
    primaryGoal: String(raw.primaryGoal || raw.goal || student?.goals || "").trim(),
    secondaryGoals: String(raw.secondaryGoals || "").trim(),
    experience: ["iniciante", "intermediario", "avancado"].includes(raw.experience) ? raw.experience : "iniciante",
    frequencyTarget: Number.isFinite(Number(raw.frequencyTarget)) && Number(raw.frequencyTarget) >= 1 && Number(raw.frequencyTarget) <= 7 ? Math.round(Number(raw.frequencyTarget)) : 3,
    sessionMinutes: Number.isFinite(Number(raw.sessionMinutes)) && Number(raw.sessionMinutes) >= 15 && Number(raw.sessionMinutes) <= 240 ? Math.round(Number(raw.sessionMinutes)) : 60,
    availableEquipment: String(raw.availableEquipment || "").trim(),
    trainingPreferences: String(raw.trainingPreferences || "").trim(),
    restrictions: String(raw.restrictions || student?.restrictions || "").trim(),
    quickNotes: String(raw.quickNotes || student?.notes || "").trim(),
    reportNote:String(raw.reportNote||"").trim().slice(0,1200),
    ...(Array.isArray(raw.externalAssessments)?{externalAssessments:structuredClone(raw.externalAssessments)}:{}),
    ...(Array.isArray(raw.edxHistory)?{edxHistory:structuredClone(raw.edxHistory)}:{}),
    ...(raw.edxUndo?{edxUndo:structuredClone(raw.edxUndo)}:{}),
    reviewDate: String(raw.reviewDate || "").trim(),
    updatedAt: raw.updatedAt || today
  };
}

/**
 * R153 — Valida os campos do cadastro profissional (somente nome é obrigatório).
 * Impede datas futuras inválidas em nascimento, início e peso corporal.
 */
function egProValidateStudentMeta(meta, refDateIso) {
  const today = refDateIso || egProLocalDateIso();
  const errors = [];
  if (meta.birthDate) {
    if (!egProValidCivilDate(meta.birthDate)) errors.push("Data de nascimento inválida.");
    else if (meta.birthDate > today) errors.push("Data de nascimento não pode ser futura.");
    else if (egProCalcAge(meta.birthDate, today) == null) errors.push("Data de nascimento fora da faixa válida.");
  }
  if (meta.startDate) {
    if (!egProValidCivilDate(meta.startDate)) errors.push("Data de início inválida.");
    else if (meta.startDate > today) errors.push("Data de início do acompanhamento não pode ser futura.");
  }
  if (meta.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(meta.email)) {
    errors.push("E-mail informado em formato inválido.");
  }
  if (meta.bodyweightKg != null && (meta.bodyweightKg < 20 || meta.bodyweightKg > 350)) {
    errors.push("Peso corporal deve estar entre 20 kg e 350 kg.");
  }
  if (meta.heightCm != null && (meta.heightCm < 90 || meta.heightCm > 250)) {
    errors.push("Altura deve estar entre 90 cm e 250 cm.");
  }
  return errors;
}

/**
 * R153 — Registra nova medição de peso corporal sem sobrescrever medições anteriores.
 * Armazenamento canônico sempre em kg.
 */
function egProAppendBodyweight(meta, weightVal, unit = "kg", dateIso = null, note = "") {
  const today = egProLocalDateIso();
  const d = (dateIso || today).trim();
  if (!egProValidCivilDate(d) || d > today) {
    throw new Error("Data da pesagem inválida ou futura.");
  }
  const kg = unit === "lb" ? egToKg(weightVal, "lb") : Number(String(weightVal).replace(",", "."));
  if (!Number.isFinite(kg) || kg < 20 || kg > 350) {
    throw new Error("Informe um peso corporal válido (20–350 kg).");
  }
  const cleanKg = Math.round(kg * 10) / 10;
  const hist = Array.isArray(meta.weightHistory) ? [...meta.weightHistory] : [];
  hist.push({ date: d, weightKg: cleanKg, note: String(note || "").trim().slice(0, 120) });
  hist.sort((a, b) => a.date.localeCompare(b.date));
  return { ...meta, bodyweightKg: hist[hist.length - 1].weightKg, weightHistory: hist, updatedAt: today };
}

/**
 * R153 — Detecta homônimos (mesmo nome normalizado, UUID diferente) para evitar
 * cadastros duplicados acidentais sem bloquear homônimos legítimos.
 */
function egProFindHomonyms(name, studentsList, excludeId = null) {
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
  const target = norm(name);
  if (!target) return [];
  return (studentsList || []).filter(s => s && s.id !== excludeId && norm(s.name) === target);
}

/* ==========================================================================
   R151 — MOTOR DE RELATÓRIO PDF DE EVOLUÇÃO (2–4 PÁGINAS A4, GRÁFICOS SVG)
   ========================================================================== */

/**
 * Calcula estatísticas comparáveis de evolução de exercícios tratando:
 * carga inicial = 0, peso corporal, assistido, unilateralidade, equipamento e variação de repetições.
 */
/**
 * R163 — Formatação de datas em português brasileiro (DD/MM/AAAA e DD/MM).
 */
function egProFmtDateBr(iso) {
  const s = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s || "—";
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
}
function egProFmtShortDateBr(iso) {
  const s = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s || "—";
  return `${s.slice(8, 10)}/${s.slice(5, 7)}`;
}

/**
 * R151/R163 — Motor de cálculo de métricas reais de evolução (metodologicamente auditado).
 * - Agrupa semanas sequencialmente em blocos de 7 dias a partir da data inicial,
 *   marcando explicitamente semanas parciais (< 7 dias).
 * - Calcula Índice Normalizado de Progressão (%) sobre exercícios comparáveis (base 100%),
 *   evitando distorções de média aritmética entre exercícios de cargas incompatíveis.
 * - Separa total real de recordes (totalRecordsCount) dos destaques exibidos (records).
 * - Contabiliza todos os grupos musculares (séries diretas) sem omitir Glúteos ou Panturrilhas.
 */
// R237 — histórico individual por série, derivado de snapshots; ausência continua nula.
function egProSeriesHistoryRows(sessions){
  const rows=[],num=v=>v==null||String(v).trim()===""||!Number.isFinite(Number(v))?null:Number(v);
  for(const session of sessions||[]){
    if(!session?.studentId||session.status!=="completed")continue;
    for(const ex of session.exercises||[]){
      const name=ex.executedName||ex.originalName||ex.name||"Exercício";
      const id=String(ex.executedCatalogId||(!ex.substituted?ex.catalogId:"")||ex.exerciseId||"");
      if(!id)continue;
      for(const [i,st] of (ex.sets||[]).entries())if(st.done===true){
        const cardio=ex.block==="cardiovascular"||ex.mode==="cardio",sem=egProExerciseSemantics(ex);
        rows.push({studentId:String(session.studentId),sessionId:String(session.id),date:session.date,division:session.dayLabel||"",exerciseId:id,name,
          series:st.setIndex||i+1,type:st.type||"trabalho",reps:num(st.reps),weightKg:cardio?null:num(st.weightKg),
          leftKg:num(st.weightLeftKg),rightKg:num(st.weightRightKg),durationSec:num(st.durationSec),distanceKm:cardio?num(st.distanceKm):null,
          rir:num(st.rir),rpe:num(st.rpe),rest:num(st.rest),volumeKg:cardio||egR244IsTimed(ex,st)||sem.assisted?null:num(st.volumeKg),
          plannedWeightKg:num(st.prescribed?.weightKg),plannedReps:st.prescribed?.reps??null,method:ex.method||""});
      }
    }
  }
  return rows.sort((a,b)=>String(b.date).localeCompare(String(a.date))||a.sessionId.localeCompare(b.sessionId)||a.series-b.series);
}
function egProComputeEvolutionMetrics(sessions = [], options = {}) {
  const wUnit = options.weightUnit === "lb" ? "lb" : "kg";
  const dUnit = options.distanceUnit === "mi" ? "mi" : "km";
  const formula = options.oneRmFormula || "epley";
  const completed = (sessions || [])
    .filter(s => s && (s.status === "completed" || s.completedAt || (Array.isArray(s.exercises) && s.exercises.some(ex => (ex.sets || []).some(st => st.done !== false)))))
    .filter(s => s.status !== "canceled" && s.status !== "incomplete" && s.totalSetsDone !== 0)
    .filter(s => { const date = String(s.date || "").slice(0,10); return /^\d{4}-\d{2}-\d{2}$/.test(date) && (!options.fromDate || date >= options.fromDate) && (!options.toDate || date <= options.toDate); })
    .sort((a, b) => {
      // Data civil da sessão prevalece; mesmo dia usa instante real da execução.
      const day=String(a.date||"").slice(0,10).localeCompare(String(b.date||"").slice(0,10));
      if(day)return day;
      const stamp = x => [x.startedAt,x.finishedAt,x.completedAt,x.createdAt].map(v=>Date.parse(v||"")).find(Number.isFinite) ?? 0;
      return stamp(a)-stamp(b) || String(a.id||"").localeCompare(String(b.id||""));
    });

  const exMap = new Map();
  const muscleSets = {},secondaryMuscleSets={};
  let secondaryUnknownSets=0,secondaryInferredSets=0,totalReps=0;
  // Catálogo original é estável; para registros antigos sem snapshot, só inferir secundários
  // de IDs estáveis do catálogo-base, nunca de personalizados editáveis.
  let coreMuscleById=null;
  const secondaryFor=ex=>{
    if(Array.isArray(ex.secondaryMuscles))return {names:ex.secondaryMuscles,inferred:false};
    const id=String(ex.executedCatalogId||(!ex.substituted?ex.catalogId:"")||"");
    if(!id)return null;
    if(!coreMuscleById)coreMuscleById=new Map(egProCatalogService.getAll([],true).filter(x=>["core","trainer_r100"].includes(x.source)).map(x=>[String(x.id),x.secondaryMuscles]));
    return coreMuscleById.has(id)?{names:coreMuscleById.get(id),inferred:true}:null;
  };
  const records = [];
  let totalStrengthVolKg = 0;
  let totalWorkingSets = 0;
  let cardioSessions = 0;
  let cardioMin = 0;
  let cardioKm = 0;
  const activeDates = new Set();

  // Determinar âncora temporal real para blocos sequenciais de 7 dias
  const allDates = completed.map(s => String(s.date || "").slice(0, 10)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const anchorFrom = options.fromDate && /^\d{4}-\d{2}-\d{2}$/.test(options.fromDate)
    ? options.fromDate
    : (allDates[0] || egProLocalDateIso());
  const anchorTo = options.toDate && /^\d{4}-\d{2}-\d{2}$/.test(options.toDate)
    ? options.toDate
    : (allDates[allDates.length - 1] || anchorFrom);
  const toUtcMs = iso => Date.parse(iso + "T12:00:00Z");
  const startMs = toUtcMs(anchorFrom);
  const endMs = Math.max(startMs, toUtcMs(anchorTo));
  const totalSpanDays = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
  const totalWeekBuckets = Math.max(1, Math.ceil(totalSpanDays / 7));

  const weeklyMap = new Map();
  for (let i = 0; i < totalWeekBuckets; i++) {
    const daysInBucket = i === totalWeekBuckets - 1 ? (totalSpanDays - i * 7) : 7;
    const isPartial = daysInBucket < 7 && totalWeekBuckets > 1;
    weeklyMap.set(i, {
      index: i,
      label: isPartial ? `Sem ${i + 1}*` : `Sem ${i + 1}`,
      fullLabel: isPartial ? `Semana ${i + 1} — parcial (${daysInBucket} d)` : `Semana ${i + 1}`,
      daysInBucket,
      isPartial,
      volKg: 0,
      sessions: 0,
      exLoads: [] // { exKey, bestWeight, best1RM }
    });
  }

  for (const s of completed) {
    const dStr = String(s.date || "").slice(0, 10);
    if (dStr) activeDates.add(dStr);
    const diffDays = dStr && /^\d{4}-\d{2}-\d{2}$/.test(dStr) ? Math.max(0, Math.floor((toUtcMs(dStr) - startMs) / 86400000)) : 0;
    const bucketIdx = Math.min(totalWeekBuckets - 1, Math.floor(diffDays / 7));
    const wk = weeklyMap.get(bucketIdx);
    if (wk) wk.sessions += 1;

    const divLabel = s.dayLabel || s.dayName || s.division || "Geral";
    let hadCardio = false;

    for (const ex of (s.exercises || [])) {
      const sets = (ex.sets || []).filter(st => st && st.done !== false && !st.warmup && st.phase !== "warmup" && !["aquecimento", "preparatoria"].includes(st.type));
      if (!sets.length) continue;

      if (ex.block === "cardiovascular" || ex.mode === "cardio") {
        hadCardio = true;
        for (const st of sets) {
          cardioMin += Number(st.durationMin || (st.durationSec ? st.durationSec / 60 : 0) || 0);
          cardioKm += Number(st.distanceKm || 0);
        }
        continue;
      }

      const muscle = ex.muscle || "Outros";
      muscleSets[muscle] = (muscleSets[muscle] || 0) + sets.length;
      totalWorkingSets += sets.length;
      const secondary=secondaryFor(ex);
      if(secondary){
        if(secondary.inferred)secondaryInferredSets+=sets.length;
        for(const group of new Set(secondary.names.map(x=>String(x).trim()).filter(x=>x&&egProNormText(x)!==egProNormText(muscle))))secondaryMuscleSets[group]=(secondaryMuscleSets[group]||0)+sets.length;
      }else secondaryUnknownSets+=sets.length;

      const sem = egProExerciseSemantics(ex);
      let bestWeight = 0;
      let bestReps = 0;
      let best1RM = 0, bestDurationSec = 0, bestAssistance = Infinity;
      for (const st of sets) {
        if(st.trackingMode==="time"&&!sem.isometric)continue;
        const w = ex.unilateral && st.weightLeftKg != null && st.weightRightKg != null ? Math.max(Number(st.weightLeftKg), Number(st.weightRightKg)) : Number(st.weightKg ?? st.w ?? 0);
        const r = Number(st.reps ?? st.r ?? 0);
        if(st.source==="legacy-import"){
          const legacyReps=x=>x?.done===true?(Math.max(0,Number(x.r)||0)+(x.drops||[]).reduce((n,d)=>n+Math.max(0,Number(d.r)||0),0)):0;
          if(!ex.legacyTimed)totalReps+=st.legacySides?legacyReps(st.legacySides.L)+legacyReps(st.legacySides.R):Math.max(0,r)+(st.legacyDrops||[]).reduce((n,d)=>n+Math.max(0,Number(d.r)||0),0);
          // Volume é calculado pelo contrato nativo, inclusive lados e drops. Não derivar 1RM de lados ou segmentos cuja métrica não é diretamente comparável.
          if(!sem.assisted&&!ex.legacyTimed&&Number.isFinite(st.volumeKg)){totalStrengthVolKg+=st.volumeKg;if(wk)wk.volKg+=st.volumeKg;}
          if(st.legacySides||st.legacyDrops?.length||ex.legacyTimed)continue;
        }else if(!sem.isometric&&Number.isFinite(r)&&r>0)totalReps+=r;
        if (sem.isometric) { bestDurationSec = Math.max(bestDurationSec,Number(st.durationSec)||0); continue; }
        if (sem.assisted) { if (r > 0 && w >= 0 && w < bestAssistance) {bestAssistance=w;bestWeight=w;bestReps=r;} continue; }
        if (w > 0 && r > 0) {
          const volume = Number.isFinite(st.volumeKg) ? st.volumeKg : (ex.unilateral && st.weightLeftKg != null && st.weightRightKg != null ? (Number(st.weightLeftKg) + Number(st.weightRightKg)) * r : w * r);
          if(st.source!=="legacy-import"){totalStrengthVolKg += volume;if(wk) wk.volKg += volume;}
          const est = typeof egCalc1RM === "function" ? egCalc1RM(w, r, formula) : Math.round(w * (1 + r / 30) * 10) / 10;
          if (!sem.bodyweight && est > best1RM) best1RM = est;
        }
        if (w > bestWeight || (w === bestWeight && r > bestReps)) {
          bestWeight = w;
          bestReps = r;
        }
      }

      // R197: snapshots reais de atendimento usam exerciseId/originalName/executedName.
      // Não agrupar diferentes exercícios sem ID na mesma chave.
      const actualName = ex.executedName || ex.name || ex.originalName || "Exercício sem nome";
      const actualId = ex.executedCatalogId || (ex.substituted ? `sub:${egProNormText(actualName)}` : (ex.catalogId || ex.exerciseId || ex.id || egProNormText(actualName)));
      const exKey = `${String(s.studentId || "")}::${divLabel}::${actualId}`;
      if (wk && bestWeight > 0 && !sem.bodyweight && !sem.assisted && !sem.isometric) {
        wk.exLoads.push({ exKey, bestWeight, best1RM });
      }

      if (!exMap.has(exKey)) {
        exMap.set(exKey, {
          id: actualId,
          name: actualName,
          division: divLabel,
          muscle,
          equipment: ex.equipment || "",
          ...sem, firstDurationSec:bestDurationSec,lastDurationSec:bestDurationSec,bestDurationSec,
          unilateral: Boolean(ex.unilateral || ex.side),
          firstDate: dStr,
          lastDate: dStr,
          firstWeightKg: bestWeight,
          lastWeightKg: bestWeight,
          firstReps: bestReps,
          lastReps: bestReps,
          first1RMKg: best1RM,
          last1RMKg: best1RM,
          bestWeightKg: bestWeight,
          best1RMKg: best1RM,
          equipmentChanged: false,
          count: 1
        });
      } else {
        const rec = exMap.get(exKey);
        if (ex.equipment && rec.equipment && ex.equipment !== rec.equipment) rec.equipmentChanged = true;
        rec.lastDate = dStr;
        rec.lastWeightKg = bestWeight;
        rec.lastReps = bestReps;
        rec.last1RMKg = best1RM; rec.lastDurationSec=bestDurationSec; rec.bestDurationSec=Math.max(rec.bestDurationSec||0,bestDurationSec);
        if (bestWeight > rec.bestWeightKg) rec.bestWeightKg = bestWeight;
        if (best1RM > rec.best1RMKg) rec.best1RMKg = best1RM;
        rec.count += 1;
      }
    }
    if (hadCardio) cardioSessions += 1;
  }

  const exercises = [];
  for (const rec of exMap.values()) {
    let deltaKg = Math.round((rec.lastWeightKg - rec.firstWeightKg) * 10) / 10;
    let deltaPct = null;
    let note = "";
    if (rec.isometric) {
      deltaKg = 0; deltaPct = null; note = `Isometria (${rec.firstDurationSec}→${rec.lastDurationSec} s)`;
    } else if (rec.bodyweight && rec.firstWeightKg === 0 && rec.lastWeightKg === 0) {
      note = `Peso corporal (${rec.firstReps}→${rec.lastReps} reps)`;
    } else if (rec.assisted) {
      deltaKg = Math.round((rec.firstWeightKg - rec.lastWeightKg) * 10) / 10;
      deltaPct = rec.firstWeightKg > 0 ? Math.round((deltaKg / rec.firstWeightKg) * 1000) / 10 : null;
      note = "Assistido (menor ajuda = evolução)";
    } else if (rec.equipmentChanged) {
      note = "Mudança de equipamento (não comparável em %)";
    } else if (rec.firstWeightKg <= 0) {
      note = rec.lastWeightKg > 0 ? "Carga inicial 0 (sem %)" : "Sem carga externa";
    } else {
      deltaPct = Math.round((deltaKg / rec.firstWeightKg) * 1000) / 10;
      if (rec.firstReps !== rec.lastReps) note = `Reps ${rec.firstReps}→${rec.lastReps}`;
    }
    if (rec.unilateral) note = note ? `Unilateral · ${note}` : "Unilateral";

    exercises.push({ ...rec, deltaKg, deltaPct, note });
    if (!rec.isometric && !rec.assisted && rec.bestWeightKg > 0 && rec.count >= 2 && rec.bestWeightKg > rec.firstWeightKg && !rec.equipmentChanged) {
      records.push({ name: rec.name, bestWeightKg: rec.bestWeightKg, best1RMKg: rec.best1RMKg, deltaKg, deltaPct });
    }
  }

  records.sort((a, b) => (b.deltaPct || 0) - (a.deltaPct || 0));

  // Índice Normalizado de Progressão (%) por semana — somente exercícios comparáveis (base = 100% na 1ª execução)
  const weekly = [...weeklyMap.values()]
    .filter(w => w.sessions > 0 || completed.length === 0)
    .map(w => {
      const ratios = [];
      const rmRatios = [];
      for (const item of w.exLoads) {
        const ref = exMap.get(item.exKey);
        if (ref && !ref.equipmentChanged && ref.firstWeightKg > 0) {
          ratios.push((item.bestWeight / ref.firstWeightKg) * 100);
          if (ref.first1RMKg > 0 && item.best1RM > 0) {
            rmRatios.push((item.best1RM / ref.first1RMKg) * 100);
          }
        }
      }
      // Ausência de carga comparável não é desempenho de 100%; preservar ausência de dado.
      const progIndex = ratios.length ? Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 10) / 10 : null;
      const rmIndex = rmRatios.length ? Math.round((rmRatios.reduce((a, b) => a + b, 0) / rmRatios.length) * 10) / 10 : progIndex;
      return {
        label: w.label,
        fullLabel: w.fullLabel,
        isPartial: w.isPartial,
        daysInBucket: w.daysInBucket,
        volKg: Math.round(w.volKg),
        progIndex,
        rmIndex,
        comparableCount: ratios.length,
        sessions: w.sessions
      };
    });

  const hasPartialWeek = weekly.some(w => w.isPartial);
  const topEvolving = exercises
    .filter(e => e.deltaPct != null && e.deltaPct > 0)
    .sort((a, b) => b.deltaPct - a.deltaPct)
    .slice(0, 6);

  return {
    sessionsCount: completed.length,
    activeDays: activeDates.size,
    totalStrengthVolKg: Math.round(totalStrengthVolKg*100)/100,
    totalWorkingSets,
    weekly,
    hasPartialWeek,
    exercises,
    topEvolving,
    totalRecordsCount: records.length,
    records: records.slice(0, 6),
    muscleSets, secondaryMuscleSets,secondaryUnknownSets,secondaryInferredSets,totalReps,
    cardio: { sessions: cardioSessions, minutes: Math.round(cardioMin), distanceKm: Math.round(cardioKm * 100) / 100 },
    cardioSpeedKmh:egProCardioSpeed(cardioKm,cardioMin*60),
    wUnit,
    dUnit,
    formula
  };
}

/**
 * Gera gráfico SVG vetorial de linha (Índice normalizado de progressão ou peso corporal).
 */
function egSvgLineChart(points, unitLabel, opts = {}) {
  const h = opts.height || 138;
  const w = 520;
  if (!points || points.length < 2) {
    return `<svg viewBox="0 0 ${w} 86" class="eg-svg"><text x="260" y="48" text-anchor="middle" fill="#64748b" font-size="11">Dados insuficientes para curva de tendência (mínimo 2 pontos).</text></svg>`;
  }
  const padL = 44, padR = 26, padT = 22, padB = 26;
  const vals = points.map(p => Number(p.value) || 0);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = Math.max(1, maxV - minV);
  const xStep = (w - padL - padR) / Math.max(1, points.length - 1);
  const yOf = v => padT + (h - padT - padB) * (1 - (v - minV) / span);
  const coords = points.map((p, i) => [Math.round(padL + i * xStep), Math.round(yOf(Number(p.value) || 0))]);
  const poly = coords.map(c => c.join(",")).join(" ");
  const area = `${padL},${h - padB} ${poly} ${coords[coords.length - 1][0]},${h - padB}`;
  const grid = [0, 0.5, 1].map(f => {
    const y = Math.round(padT + (h - padT - padB) * f);
    const val = Math.round((maxV - span * f) * 10) / 10;
    return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
      <text x="${padL - 6}" y="${y + 3}" text-anchor="end" fill="#64748b" font-size="9">${val.toLocaleString("pt-BR")}</text>`;
  }).join("");
  const dots = coords.map((c, i) => {
    const valDisp = Number(points[i].value).toLocaleString("pt-BR");
    return `<circle cx="${c[0]}" cy="${c[1]}" r="3.6" fill="${points[i].isPartial ? "#d97706" : "#0f766e"}" stroke="#ffffff" stroke-width="1.4"/>
      <text x="${c[0]}" y="${c[1] - 7}" text-anchor="middle" fill="#0f172a" font-size="8.5" font-weight="600">${valDisp}${unitLabel === "%" ? "%" : ""}</text>
      <text x="${c[0]}" y="${h - 7}" text-anchor="middle" fill="${points[i].isPartial ? "#b45309" : "#475569"}" font-size="8.5">${points[i].label}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${w} ${h}" class="eg-svg" role="img" aria-label="Gráfico de evolução">${grid}
    <polygon points="${area}" fill="rgba(15,118,110,0.11)"/>
    <polyline points="${poly}" fill="none" stroke="#0f766e" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
    
  </svg>`;
}

/**
 * Gera gráfico SVG vetorial de barras verticais (Volume semanal com destaque de semana parcial).
 */
function egSvgBarChart(points, unitLabel) {
  if (!points || !points.length) {
    return `<svg viewBox="0 0 520 86" class="eg-svg"><text x="260" y="48" text-anchor="middle" fill="#64748b" font-size="11">Sem volume registrado no período.</text></svg>`;
  }
  const w = 520, h = 132, padL = 46, padR = 16, padT = 18, padB = 26;
  const maxV = Math.max(1, ...points.map(p => Number(p.value) || 0));
  const slot = (w - padL - padR) / points.length;
  const barW = Math.min(44, Math.max(14, slot * 0.56));
  const bars = points.map((p, i) => {
    const val = Number(p.value) || 0;
    const bh = Math.round(((h - padT - padB) * val) / maxV);
    const x = Math.round(padL + i * slot + (slot - barW) / 2);
    const y = h - padB - bh;
    const fill = p.isPartial ? "#d97706" : "#0f766e";
    return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="4" fill="${fill}" fill-opacity="${p.isPartial ? "0.75" : "0.9"}"/>
      <text x="${x + barW / 2}" y="${Math.max(12, y - 4)}" text-anchor="middle" fill="#0f172a" font-size="8">${val.toLocaleString("pt-BR")}</text>
      <text x="${x + barW / 2}" y="${h - 8}" text-anchor="middle" fill="${p.isPartial ? "#b45309" : "#475569"}" font-size="8.5">${p.label}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${w} ${h}" class="eg-svg" role="img" aria-label="Gráfico de volume semanal">
    <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="#cbd5e1" stroke-width="1"/>
    ${bars}
    <text x="${w - padR}" y="11" text-anchor="end" fill="#64748b" font-size="8.5">${unitLabel}</text>
  </svg>`;
}

/**
 * Gera gráfico SVG vetorial de barras horizontais sem truncamento excessivo (suporta até 12+ grupos).
 */
function egSvgHBarChart(items, color = "#0f766e") {
  if (!items || !items.length) {
    return `<svg viewBox="0 0 520 70" class="eg-svg"><text x="260" y="40" text-anchor="middle" fill="#64748b" font-size="11">Sem dados suficientes no período.</text></svg>`;
  }
  const rowH = items.length > 8 ? 19 : 22;
  const h = items.length * rowH + 10;
  const w = 520, xBar = 186, maxBar = 232;
  const maxV = Math.max(1, ...items.map(i => Number(i.value) || 0));
  const rows = items.map((it, idx) => {
    const y = 6 + idx * rowH;
    const bw = Math.max(4, Math.round(((Number(it.value) || 0) / maxV) * maxBar));
    const safeLabel = it.label.length > 36 ? it.label.slice(0, 35) + "…" : it.label;
    return `<text x="${xBar - 8}" y="${y + 12}" text-anchor="end" fill="#1e293b" font-size="8.7" font-weight="500">${safeLabel}</text>
      <rect x="${xBar}" y="${y + 3}" width="${maxBar}" height="11" rx="4" fill="#f1f5f9"/>
      <rect x="${xBar}" y="${y + 3}" width="${bw}" height="11" rx="4" fill="${color}"/>
      <text x="${xBar + maxBar + 8}" y="${y + 12}" fill="#0f172a" font-size="8.5" font-weight="600">${it.display}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${w} ${h}" class="eg-svg" role="img" aria-label="Gráfico comparativo">${rows}</svg>`;
}

/**
 * Gera indicador circular SVG de aderência.
 */
function egSvgAdherenceRing(pct) {
  const safe = Math.max(0, Math.min(100, Number(pct) || 0));
  const r = 24, c = Math.round(2 * Math.PI * r), off = Math.round(c * (1 - safe / 100));
  return `<svg viewBox="0 0 64 64" width="58" height="58" role="img" aria-label="Aderência ${pct==null?"sem dados":egProPctBr(safe)}">
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="6"/>
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="#0f766e" stroke-width="6" stroke-dasharray="${c}" stroke-dashoffset="${off}" stroke-linecap="round" transform="rotate(-90 32 32)"/>
    <text x="32" y="36" text-anchor="middle" fill="#0f172a" font-size="12" font-weight="700">${pct==null?"—":egProPctBr(safe)}</text>
  </svg>`;
}

/**
 * R151/R163 — Motor Principal de Relatório de Evolução em PDF A4 (2–4 páginas, padrão 3 páginas).
 * - Página 1: Resumo executivo, aderência (planejada vs estimada), total real de recordes,
 *   Índice Normalizado de Progressão (%) e Evolução do Peso Corporal (quando disponível).
 * - Página 2: Evolução dos exercícios organizados por divisão + gráfico dos maiores avanços.
 * - Página 3: Volume semanal (com aviso de semana parcial), distribuição muscular completa
 *   (incluindo Glúteos e Panturrilhas), consistência, parecer técnico e recomendações.
 * - Página 4 (somente quando realmente necessária): cardio detalhado, comparação de ciclos ou parecer extenso.
 */
function egProBuildEvolutionPdfHtml(payload = {}) {
  const cfg = payload.settings || (typeof W6 === "function" ? W6() : {});
  const wUnit = cfg.weightUnit === "lb" ? "lb" : "kg";
  const dUnit = cfg.distanceUnit === "mi" ? "mi" : "km";
  const hideSensitive = Boolean(cfg.pdfHideSensitive || cfg.pdfPrivacyHideSensitive || cfg.privacyHideSensitive);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

  const student = payload.student || { name: "Aluno" };
  const consolidated=!student.id && Boolean(payload.scope);
  const meta = egProNormalizeStudentMeta(consolidated?{}:(payload.meta || {}), student);
  const age = egProCalcAge(meta.birthDate);
  const periodDays = Number(payload.periodDays || cfg.statsPeriod || 30);
  const toDate = payload.to || egProLocalDateIso();
  const fromDate = payload.from || egShiftIsoDate(toDate, periodDays - 1);

  const scopedSessions = student.id ? (payload.sessions || []).filter(s => String(s.studentId) === String(student.id)) : consolidated&&Array.isArray(payload.scopeStudentIds)?egProScopeRows(payload.sessions,new Set(payload.scopeStudentIds.map(String))):(payload.sessions || []);
  const metrics = egProComputeEvolutionMetrics(scopedSessions, {
    weightUnit: wUnit,
    distanceUnit: dUnit,
    oneRmFormula: cfg.oneRmFormula || "epley",
    fromDate,
    toDate
  });

  // R163 — Aderência: distinguir planejada (agenda) vs estimada (frequência semanal informada)
  const hasPlannedAgenda = Boolean(payload.adherence && Number(payload.adherence.planned) > 0);
  const estimatedTarget = consolidated?0:Math.max(1, Math.round((periodDays / 7) * (meta.frequencyTarget || 3)));
  const plannedBase = hasPlannedAgenda ? Number(payload.adherence.planned) : estimatedTarget;
  const canceledCnt = Number(payload.adherence?.canceled || 0);
  const rescheduledCnt = Number(payload.adherence?.rescheduled || 0);
  const extraCnt = Math.max(0, metrics.sessionsCount - plannedBase);
  const adherencePct = hasPlannedAgenda && payload.adherence.adherencePct != null
    ? payload.adherence.adherencePct
    : (!consolidated&&metrics.sessionsCount ? Math.min(100, Math.round((metrics.sessionsCount / plannedBase) * 100)) : null);
  const adherenceOriginLabel = hasPlannedAgenda
    ? `Baseada em ${plannedBase} sessões planejadas na agenda`
    : consolidated?"Agenda sem dados suficientes para calcular aderência consolidada.":`Estimada pela frequência semanal (${meta.frequencyTarget || 3}x/sem · meta ≈ ${estimatedTarget} sessões)`;
  const adherenceExtraNote = [
    canceledCnt ? `${canceledCnt} cancelada(s)` : "",
    rescheduledCnt ? `${rescheduledCnt} reagendada(s)` : "",
    extraCnt ? `${extraCnt} extra(s)` : ""
  ].filter(Boolean).join(" · ");

  const freqReal = periodDays >= 7 ? (metrics.sessionsCount / (periodDays / 7)).toFixed(1).replace(".", ",") : String(metrics.sessionsCount);
  const fmtW = kg => typeof egFmtWeight === "function" ? egFmtWeight(kg, wUnit) : `${kg} ${wUnit}`;
  const fmtValW = kg => typeof egFromKg === "function" ? egFromKg(kg, wUnit) : kg;
  const fmtD = km => typeof egFmtDist === "function" ? egFmtDist(km, dUnit) : `${km} ${dUnit}`;
  const levelLabel = (EG_PRO_LEVEL_OPTIONS.find(l => l.id === meta.experience) || { label: "Iniciante" }).label;

  const opinion = consolidated?"Relatório consolidado; pareceres individuais não incluídos.":hideSensitive
    ? "Observações clínicas e sensíveis omitidas conforme preferência de privacidade."
    : String(payload.note || meta.reportNote || cfg.pdfDefaultNote || cfg.pdfOpinion || "Nenhum parecer individual registrado pelo profissional para este relatório.").trim();
  const recommendations = consolidated?"Interpretar indicadores coletivos considerando os registros e o escopo selecionado.":hideSensitive
    ? "Manter acompanhamento presencial conforme planejamento vigente."
    : String(payload.recommendations || "Manter progressão gradual dentro da faixa técnica prescrita, respeitar os intervalos de descanso e revisar a carga ao atingir o topo das repetições.").trim();

  // Comprimir semanas apenas em períodos longos (180/365 dias) mantendo integridade
  const compressWeekly = (arr, maxPts = 10) => {
    if (arr.length <= maxPts) return arr;
    const step = Math.ceil(arr.length / maxPts);
    const out = [];
    for (let i = 0; i < arr.length; i += step) {
      const slice = arr.slice(i, i + step);
      const volKg = slice.reduce((s, x) => s + x.volKg, 0);
      const comparable = slice.filter(x => x.comparableCount > 0 && Number.isFinite(x.progIndex));
      const comparableCount = comparable.reduce((n, x) => n + x.comparableCount, 0);
      const progIndex = comparableCount ? Math.round(comparable.reduce((n, x) => n + x.progIndex * x.comparableCount, 0) / comparableCount * 10) / 10 : null;
      const isPartial = slice.some(x => x.isPartial);
      out.push({ label: `B${out.length + 1}${isPartial ? "*" : ""}`, volKg, progIndex, comparableCount, isPartial, sessions: slice.reduce((s, x) => s + x.sessions, 0) });
    }
    return out;
  };

  const weeklyPts = compressWeekly(metrics.weekly, 10);
  const hasWeightHist = meta.weightHistory && meta.weightHistory.length >= 2;
  const progChart = egSvgLineChart(
    weeklyPts.filter(w => w.comparableCount > 0 && Number.isFinite(w.progIndex)).map(w => ({ label: w.label, value: w.progIndex, isPartial: w.isPartial })),
    "%",
    { height: hasWeightHist ? 116 : 136 }
  );
  const volChart = egSvgBarChart(
    weeklyPts.map(w => ({ label: w.label, value: Math.round(fmtValW(w.volKg)), isPartial: w.isPartial })),
    wUnit
  );
  const weightChart = hasWeightHist
    ? egSvgLineChart(
        meta.weightHistory.slice(-10).map(w => ({ label: egProFmtShortDateBr(w.date), value: fmtValW(w.weightKg) })),
        wUnit,
        { height: 108 }
      )
    : "";

  const topChart = egSvgHBarChart(
    metrics.topEvolving.map(e => ({
      label: e.name,
      value: e.deltaPct,
      display: `+${e.deltaPct.toLocaleString("pt-BR")}% (${fmtW(e.lastWeightKg)})`
    })),
    "#0f766e"
  );

  // R163 — Distribuição muscular completa (sem cortar Glúteos/Panturrilhas!)
  const sortedMuscles = Object.entries(metrics.muscleSets).sort((a, b) => b[1] - a[1]);
  let muscleDisplayEntries = sortedMuscles;
  let groupedOthersNote = "";
  if (sortedMuscles.length > 12) {
    const top11 = sortedMuscles.slice(0, 11);
    const rest = sortedMuscles.slice(11);
    const restSum = rest.reduce((s, [, c]) => s + c, 0);
    muscleDisplayEntries = [...top11, [`Outros (${rest.length} grupos)`, restSum]];
    groupedOthersNote = ` · Grupos menos frequentes consolidados em "Outros".`;
  }
  const muscleChart = egSvgHBarChart(
    muscleDisplayEntries.map(([m, c]) => ({ label: m, value: c, display: `${c} séries` })),
    "#1d4ed8"
  );

  // Exercícios por divisão na Página 2
  const byDiv = new Map();
  for (const ex of metrics.exercises) {
    if (!byDiv.has(ex.division)) byDiv.set(ex.division, []);
    byDiv.get(ex.division).push(ex);
  }
  let tableRows = "";
  let rowBudget = 22;
  for (const [divName, list] of byDiv.entries()) {
    if (rowBudget <= 0) break;
    tableRows += `<tr class="div-row"><td colspan="5">${esc(divName)}</td></tr>`;
    for (const ex of list) {
      if (rowBudget <= 0) break;
      const pctStr = ex.deltaPct != null ? `${ex.deltaPct >= 0 ? "+" : ""}${ex.deltaPct.toLocaleString("pt-BR")}%` : (ex.note || "—");
      const absStr = ex.deltaKg !== 0 ? `${ex.deltaKg > 0 ? "+" : ""}${fmtW(ex.deltaKg)}` : "0";
      tableRows += `<tr>
        <td><strong>${esc(ex.name)}</strong>${ex.note && ex.deltaPct != null ? ` <span class="muted-sm">(${esc(ex.note)})</span>` : ""}</td>
        <td class="num">${esc(fmtW(ex.firstWeightKg))}</td>
        <td class="num">${esc(fmtW(ex.lastWeightKg))}</td>
        <td class="num">${esc(absStr)}</td>
        <td class="num ${ex.deltaPct > 0 ? "pos" : ""}">${esc(pctStr)}</td>
      </tr>`;
      rowBudget -= 1;
    }
  }
  if (!tableRows) {
    tableRows = `<tr><td colspan="5" class="muted-sm">Nenhum exercício de força concluído no período selecionado.</td></tr>`;
  }

  // R163 — Página 4 SOMENTE quando há conteúdo complementar relevante além do peso corporal
  // (peso corporal agora integra diretamente a Página 1, mantendo o padrão ideal de 3 páginas!)
  const hasCardio = metrics.cardio.sessions > 0;
  const hasCycles = Array.isArray(payload.cycles) && payload.cycles.length >= 2;
  const hasLongNote = opinion.length > 420;
  const includePage4 = hasCardio || hasCycles || hasLongNote;
  const totalPages = includePage4 ? 4 : 3;

  const periodBr = `${egProFmtDateBr(fromDate)} a ${egProFmtDateBr(toDate)}`;

  const pageHeader = (pgNum, subtitle) => `
    <div class="pg-head">
      <div>
        <div class="kicker">EVOLUGYM PROFESSIONAL · RELATÓRIO DE EVOLUÇÃO</div>
        <h1>${esc(subtitle)}</h1>
        <div class="meta-line">
          <strong>${esc(consolidated?egProReportScopeLabel(payload):(meta.preferredName || student.name))}</strong>${consolidated?"":(age != null ? ` · ${age} anos` : "")+(meta.primaryGoal ? ` · ${esc(meta.primaryGoal)}` : "")+" · "+esc(levelLabel)}
        </div>
      </div>
      <div class="pro-id">
        ${cfg.pdfLogo ? `<img src="${esc(cfg.pdfLogo)}" alt="Logo">` : ""}
        <div class="pro-txt">
          <strong>${esc(cfg.trainer || "Profissional de Educação Física")}</strong>
          <span>${[cfg.cref, cfg.place].filter(Boolean).map(esc).join(" · ") || "Acompanhamento presencial"}</span>
          <span>Período: ${esc(periodBr)} (${periodDays} dias)</span>
        </div>
      </div>
    </div>`;

  const pageFooter = (pgNum) => `
    <div class="pg-foot">
      <span>EvoluGym Professional 2.0 (0.1-R175) · Dados 100% locais · Unidades: ${esc(wUnit)} / ${esc(dUnit)} · 1RM: ${esc(cfg.oneRmFormula || "epley")}</span>
      <span>Página ${pgNum} de ${totalPages}</span>
    </div>`;

  const weightDeltaTxt = hasWeightHist
    ? (() => {
        const firstW = meta.weightHistory[0].weightKg;
        const lastW = meta.weightHistory[meta.weightHistory.length - 1].weightKg;
        const diff = Math.round((lastW - firstW) * 10) / 10;
        return `Inicial: ${fmtW(firstW)} · Atual: ${fmtW(lastW)} (${diff > 0 ? "+" : ""}${fmtW(diff)})`;
      })()
    : "";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>EvoluGym · Relatório de Evolução · ${esc(student.name)}</title>
<style>
  @media print { .no-print { display: none !important; } body { padding: 0; } }
    @page { size: A4 portrait; margin: 11mm 11mm 11mm 11mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #ffffff !important; color: #0f172a !important; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 9.2pt; line-height: 1.38; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { width: 100%; max-width: 188mm; margin: 0 auto; height: 271mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; break-after: page; background: #ffffff; }
  .sheet:last-of-type { page-break-after: auto; break-after: auto; }
  .sheet-body { flex: 1; display: flex; flex-direction: column; gap: 9px; }
  .pg-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid #0f766e; padding-bottom: 7px; margin-bottom: 2px; }
  .kicker { font-size: 7.2pt; font-weight: 800; letter-spacing: 0.08em; color: #0f766e; text-transform: uppercase; }
  .pg-head h1 { margin: 2px 0 3px; font-size: 14.5pt; letter-spacing: -0.02em; color: #0f172a; }
  .meta-line { font-size: 8.6pt; color: #475569; }
  .pro-id { display: flex; align-items: center; gap: 8px; text-align: right; }
  .pro-id img { max-height: 32px; max-width: 72px; object-fit: contain; }
  .pro-txt { display: flex; flex-direction: column; gap: 1px; font-size: 7.7pt; color: #475569; }
  .pro-txt strong { color: #0f172a; font-size: 8.5pt; }
  .kpi-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 7px 9px; background: #f8fafc; }
  .kpi span { display: block; font-size: 7.2pt; font-weight: 700; text-transform: uppercase; color: #64748b; }
  .kpi strong { display: block; font-size: 13.5pt; font-variant-numeric: tabular-nums; color: #0f172a; margin-top: 1px; }
  .kpi small { display: block; font-size: 7.1pt; color: #475569; margin-top: 1px; }
  .card { border: 1px solid #e2e8f0; border-radius: 9px; padding: 9px 11px; background: #ffffff; }
  .card h2 { margin: 0 0 5px; font-size: 9.8pt; color: #0f172a; letter-spacing: -0.01em; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .card h2 span { font-size: 7.5pt; font-weight: 500; color: #64748b; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
  .adh-box { display: flex; align-items: center; gap: 10px; }
  .eg-svg { width: 100%; height: auto; display: block; }
  table { width: 100%; border-collapse: collapse; font-size: 8pt; }
  th { text-align: left; font-size: 7.1pt; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; border-bottom: 1.5px solid #cbd5e1; padding: 4px 5px; }
  td { border-bottom: 1px solid #f1f5f9; padding: 3.4px 5px; color: #0f172a; }
  tr.div-row td { background: #f1f5f9; font-weight: 700; color: #0f766e; font-size: 7.8pt; padding: 3.5px 6px; border-top: 1px solid #cbd5e1; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .pos { color: #0f766e; font-weight: 700; }
  .muted-sm { color: #64748b; font-size: 7.3pt; }
  .rec-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; }
  .rec-list li { display: flex; justify-content: space-between; align-items: center; font-size: 8.2pt; padding: 3.5px 7px; border-radius: 6px; background: #f8fafc; border: 1px solid #e2e8f0; }
  .pg-foot { display: flex; justify-content: space-between; font-size: 7.1pt; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-top: 4px; }
  .badge-note { background: #f8fafc; border-left: 3px solid #0f766e; padding: 5px 8px; font-size: 7.6pt; color: #334155; border-radius: 0 6px 6px 0; }
  .badge-warn { background: #fffbeb; border-left: 3px solid #d97706; padding: 4px 8px; font-size: 7.4pt; color: #92400e; border-radius: 0 6px 6px 0; margin-top: 4px; }
</style>
</head>
<body>
  <div class="no-print" style="max-width:188mm;margin:12px auto;display:flex;gap:8px;padding:8px">
    <button type="button" onclick="window.print()" style="background:#0f766e;color:#fff;border:0;border-radius:6px;padding:10px 16px;font-weight:700;cursor:pointer">Imprimir / Salvar PDF A4</button>
    <button type="button" onclick="window.close()" style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:10px 16px;cursor:pointer">Fechar</button>
  </div>

  <!-- PÁGINA 1: RESUMO EXECUTIVO, ADERÊNCIA, PROGRESSÃO COMPARÁVEL E PESO CORPORAL -->
  <section class="sheet" data-pdf-page="1">
    <div class="sheet-body">
      ${pageHeader(1, "Resumo da Evolução")}
      <div class="kpi-row">
        <div class="kpi"><span>Sessões concluídas</span><strong>${metrics.sessionsCount}</strong><small>Freq.: ${freqReal}x/sem · ${metrics.activeDays} dias ativos</small></div>
        <div class="kpi"><span>Volume acumulado</span><strong>${esc(fmtW(metrics.totalStrengthVolKg))}</strong><small>${metrics.totalWorkingSets} séries efetivas</small></div>
        <div class="kpi"><span>Recordes no período</span><strong>${metrics.totalRecordsCount}</strong><small>${metrics.totalRecordsCount === 1 ? "Exercício com progressão" : "Exercícios com progressão"}</small></div>
        <div class="kpi"><span>Cardio separado</span><strong>${metrics.cardio.minutes} min</strong><small>${metrics.cardio.distanceKm > 0 ? esc(fmtD(metrics.cardio.distanceKm))+" · média "+esc(egProFmtSpeed(metrics.cardioSpeedKmh,dUnit)) : "Sem distância registrada"}</small></div>
      </div>

      <div class="two-col">
        <div class="card">
          <h2>Aderência ao plano <span>${hasPlannedAgenda ? "Agenda" : "Estimada"}</span></h2>
          <div class="adh-box">
            ${egSvgAdherenceRing(adherencePct)}
            <div>
              <strong>${adherencePct != null ? egProPctBr(adherencePct) + " de aderência" : "Sem meta registrada"}</strong>
              <div class="muted-sm">${esc(adherenceOriginLabel)}</div>
              ${adherenceExtraNote ? `<div class="muted-sm">${esc(adherenceExtraNote)}</div>` : ""}
              ${consolidated?"":`<div class="muted-sm">Objetivo: ${esc(meta.primaryGoal || "Não informado")}</div>`}
            </div>
          </div>
        </div>
        <div class="card">
          <h2>Destaques de progressão <span>Top ${Math.min(4, metrics.records.length)} de ${metrics.totalRecordsCount}</span></h2>
          ${metrics.records.length ? `<ul class="rec-list">${metrics.records.slice(0, 4).map(r => `<li><strong>${esc(r.name)}</strong><span class="pos">${esc(fmtW(r.bestWeightKg))} (+${r.deltaPct != null ? r.deltaPct.toLocaleString("pt-BR") + "%" : esc(fmtW(r.deltaKg))})</span></li>`).join("")}</ul>` : `<p class="muted-sm">Sem progressões comparáveis no período.</p>`}
        </div>
      </div>

      <div class="card">
        <h2>Índice normalizado de progressão (%) <span>Base 100% na 1ª execução comparável</span></h2>
        ${progChart}
        <div class="muted-sm" style="margin-top:3px;">Metodologia: cada exercício com carga externa comparável é normalizado pela própria carga inicial (= 100%), evitando distorções por mistura de exercícios com cargas diferentes.</div>
        ${metrics.hasPartialWeek ? `<div class="badge-warn">* Semana marcada com asterisco indica período parcial (&lt; 7 dias). Não interpretar variação em semana parcial como perda de força.</div>` : ""}
      </div>

      ${hasWeightHist ? `
      <div class="card">
        <h2>Evolução do peso corporal (${esc(wUnit)}) <span>${esc(weightDeltaTxt)}</span></h2>
        ${weightChart}
      </div>` : `
      <div class="badge-note">
        <strong>Critérios metodológicos:</strong> Cargas e volumes são armazenados canonicamente em kg e convertidos apenas na exibição (${esc(wUnit)} / ${esc(dUnit)}). Estimativas de 1RM (${esc(cfg.oneRmFormula || "epley")}) são referências indiretas e não substituem avaliação presencial.
      </div>`}
    </div>
    ${pageFooter(1)}
  </section>

  <!-- PÁGINA 2: EVOLUÇÃO DOS EXERCÍCIOS POR DIVISÃO -->
  <section class="sheet" data-pdf-page="2">
    <div class="sheet-body">
      ${pageHeader(2, "Evolução dos Exercícios")}
      <div class="card">
        <h2>Comparação por exercício (carga inicial → final) <span>${metrics.exercises.length} exercício(s) avaliado(s)</span></h2>
        <table>
          <thead><tr><th>Exercício</th><th class="num">Inicial</th><th class="num">Final</th><th class="num">Var. abs.</th><th class="num">Var. %</th></tr></thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
      <div class="card">
        <h2>Exercícios com maior evolução percentual <span>Top ${metrics.topEvolving.length}</span></h2>
        ${topChart}
      </div>
    </div>
    ${pageFooter(2)}
  </section>

  <!-- PÁGINA 3: INDICADORES, DISTRIBUIÇÃO MUSCULAR COMPLETA E PARECER TÉCNICO -->
  <section class="sheet" data-pdf-page="3">
    <div class="sheet-body">
      ${pageHeader(3, "Indicadores e Parecer Técnico")}
      <div class="card">
        <h2>Volume semanal de musculação (${esc(wUnit)}) <span>Séries efetivas × carga</span></h2>
        ${volChart}
        ${metrics.hasPartialWeek ? `<div class="badge-warn">* Semana parcial (&lt; 7 dias): não comparar diretamente o volume acumulado de uma semana incompleta com semanas completas.</div>` : ""}
      </div>

      <div class="card">
        <h2>Distribuição muscular (${sortedMuscles.length} grupos) <span>Séries efetivas diretas</span></h2>
        ${muscleChart}
        <div class="muted-sm" style="margin-top:3px;">Critério: contabilização de séries efetivas diretas pelo grupo muscular principal de cada exercício (exercícios multiarticulares também recrutam músculos sinergistas de forma indireta)${esc(groupedOthersNote)}.</div>
        <div class="muted-sm">Participação secundária (não somar às diretas): ${esc(Object.entries(metrics.secondaryMuscleSets||{}).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([n,c])=>n+" "+c).join(" · ")||"Sem dados")} (até 6 maiores). ${metrics.secondaryInferredSets||0} séries inferidas do catálogo-base; ${metrics.secondaryUnknownSets||0} sem metadados.</div>
      </div>

      <div class="two-col">
        <div class="card">
          <h2>Parecer técnico</h2>
          <p style="margin:0;font-size:8.6pt;white-space:pre-wrap;">${esc(hasLongNote ? opinion.slice(0, 380) + "… (continua na página 4)" : opinion)}</p>
        </div>
        <div class="card">
          <h2>Recomendações e consistência</h2>
          <p style="margin:0 0 6px;font-size:8.6pt;white-space:pre-wrap;">${esc(recommendations)}</p>
          <div class="muted-sm">Consistência: ${metrics.activeDays} dias ativos em ${periodDays} dias · ${metrics.totalWorkingSets} séries efetivas · 1RM: ${esc(cfg.oneRmFormula || "epley")} · Unidades: ${esc(wUnit)}/${esc(dUnit)}.</div>
        </div>
      </div>
    </div>
    ${pageFooter(3)}
  </section>

  ${includePage4 ? `
  <!-- PÁGINA 4 (COMPLEMENTO OPCIONAL: SOMENTE QUANDO HÁ CARDIO, CICLOS OU PARECER EXTENSO) -->
  <section class="sheet" data-pdf-page="4">
    <div class="sheet-body">
      ${pageHeader(4, "Complemento Técnico")}
      ${hasCardio ? `
      <div class="card">
        <h2>Treinamento cardiovascular (métricas separadas)</h2>
        <div class="kpi-row" style="grid-template-columns:repeat(3,minmax(0,1fr));">
          <div class="kpi"><span>Sessões cardio</span><strong>${metrics.cardio.sessions}</strong><small>Não soma ao volume de força</small></div>
          <div class="kpi"><span>Tempo total</span><strong>${metrics.cardio.minutes} min</strong><small>Período avaliado</small></div>
          <div class="kpi"><span>Distância</span><strong>${esc(fmtD(metrics.cardio.distanceKm))}</strong><small>Unidade: ${esc(dUnit)}</small></div>
        </div>
      </div>` : ""}
      ${hasCycles ? `
      <div class="card">
        <h2>Comparação entre ciclos / programas</h2>
        <table>
          <thead><tr><th>Ciclo</th><th class="num">Sessões</th><th class="num">Volume</th><th class="num">Aderência</th></tr></thead>
          <tbody>${payload.cycles.slice(0, 5).map(c => `<tr><td>${esc(c.name)}</td><td class="num">${c.sessions}</td><td class="num">${esc(fmtW(c.volKg || 0))}</td><td class="num">${c.adherence != null ? c.adherence + "%" : "—"}</td></tr>`).join("")}</tbody>
        </table>
      </div>` : ""}
      ${hasLongNote ? `
      <div class="card">
        <h2>Parecer técnico completo</h2>
        <p style="margin:0;font-size:8.8pt;white-space:pre-wrap;">${esc(opinion)}</p>
      </div>` : ""}
      <div class="badge-note">
        <strong>Nota metodológica:</strong> Relatório gerado localmente pelo EvoluGym Professional 2.0 (0.1-R175) sem envio externo de dados. Cargas mantidas canonicamente em kg; distâncias em km.
      </div>
    </div>
    ${pageFooter(4)}
  </section>` : ""}
</body>
</html>`;
}

function egProGenerateGabrielDataset(periodDays = 30) {
  const endDate = new Date("2026-12-23T12:00:00Z");
  const startDate = new Date(endDate.getTime() - (periodDays - 1) * 86400000);
  const iso = d => d.toISOString().slice(0, 10);

  const student = {
    id: "gabriel-aluno-teste-r160",
    name: "Gabriel — Aluno Teste",
    goals: "Hipertrofia",
    restrictions: "Nenhuma restrição clínica informada (dados fictícios para homologação).",
    notes: "Aluno sintético obrigatório R152 — não constitui prescrição real."
  };

  const meta = egProNormalizeStudentMeta({
    studentId: student.id,
    fullName: "Gabriel — Aluno Teste",
    preferredName: "Gabriel",
    birthDate: "1998-05-14",
    sex: "Masculino",
    phone: "(43) 99999-0000",
    email: "gabriel.teste@evolugym.local",
    startDate: iso(startDate),
    status: "ativo",
    bodyweightKg: 76.4,
    heightCm: 178,
    weightHistory: [
      { date: iso(startDate), weightKg: 75.2, note: "Início do ciclo" },
      { date: iso(new Date(startDate.getTime() + Math.floor(periodDays / 2) * 86400000)), weightKg: 75.8, note: "Revisão quinzenal" },
      { date: iso(endDate), weightKg: 76.4, note: "Fechamento do período" }
    ],
    primaryGoal: "Hipertrofia",
    secondaryGoals: "Ganho de força",
    experience: "iniciante",
    frequencyTarget: 6,
    sessionMinutes: 60,
    availableEquipment: "Academia completa (barras, halteres, máquinas e cabos)",
    trainingPreferences: "Divisão ABC 6x/semana com progressão semanal controlada",
    restrictions: student.restrictions,
    quickNotes: student.notes
  }, student);

  const divisions = [
    {
      code: "A",
      name: "Treino A — Peito, Ombros e Tríceps",
      exercises: [
        { id: "gab-a1", name: "Supino reto com barra", muscle: "Peitoral", baseKg: 40, incKg: 2.5 },
        { id: "gab-a2", name: "Supino inclinado com halteres", muscle: "Peitoral", baseKg: 16, incKg: 2 },
        { id: "gab-a3", name: "Crucifixo na máquina", muscle: "Peitoral", baseKg: 30, incKg: 2.5 },
        { id: "gab-a4", name: "Desenvolvimento com halteres", muscle: "Ombros", baseKg: 14, incKg: 1 },
        { id: "gab-a5", name: "Elevação lateral com halteres", muscle: "Ombros", baseKg: 8, incKg: 1 },
        { id: "gab-a6", name: "Tríceps corda na polia", muscle: "Tríceps", baseKg: 20, incKg: 2.5 },
        { id: "gab-a7", name: "Tríceps francês com halter", muscle: "Tríceps", baseKg: 12, incKg: 1 }
      ]
    },
    {
      code: "B",
      name: "Treino B — Costas, Bíceps e Abdômen",
      exercises: [
        { id: "gab-b1", name: "Puxada frontal aberta", muscle: "Costas", baseKg: 45, incKg: 2.5 },
        { id: "gab-b2", name: "Remada curvada com barra", muscle: "Costas", baseKg: 35, incKg: 2.5 },
        { id: "gab-b3", name: "Remada baixa na polia", muscle: "Costas", baseKg: 40, incKg: 2.5 },
        { id: "gab-b4", name: "Face pull na polia", muscle: "Ombros", baseKg: 15, incKg: 2.5 },
        { id: "gab-b5", name: "Rosca direta com barra W", muscle: "Bíceps", baseKg: 20, incKg: 2 },
        { id: "gab-b6", name: "Rosca alternada com halteres", muscle: "Bíceps", baseKg: 10, incKg: 1 },
        { id: "gab-b7", name: "Abdominal infra na paralela", muscle: "Abdômen", baseKg: 0, incKg: 0, bodyweight: true }
      ]
    },
    {
      code: "C",
      name: "Treino C — Quadríceps, Posteriores e Panturrilhas",
      exercises: [
        { id: "gab-c1", name: "Agachamento livre com barra", muscle: "Quadríceps", baseKg: 50, incKg: 5 },
        { id: "gab-c2", name: "Leg press 45°", muscle: "Quadríceps", baseKg: 100, incKg: 10 },
        { id: "gab-c3", name: "Cadeira extensora", muscle: "Quadríceps", baseKg: 35, incKg: 5 },
        { id: "gab-c4", name: "Stiff com barra", muscle: "Posteriores de coxa", baseKg: 40, incKg: 2.5 },
        { id: "gab-c5", name: "Mesa flexora", muscle: "Posteriores de coxa", baseKg: 30, incKg: 2.5 },
        { id: "gab-c6", name: "Elevação pélvica com barra", muscle: "Glúteos", baseKg: 50, incKg: 5 },
        { id: "gab-c7", name: "Panturrilha em pé na máquina", muscle: "Panturrilhas", baseKg: 40, incKg: 5 }
      ]
    }
  ];

  const sessions = [];
  let divIdx = 0;
  for (let d = 0; d < periodDays; d++) {
    const cur = new Date(startDate.getTime() + d * 86400000);
    if (cur.getUTCDay() === 0) continue; // Domingo = descanso (6x/semana)
    const weekNum = Math.floor(d / 7);
    const progSteps = Math.min(weekNum, 12); // Progressão semanal moderada
    const div = divisions[divIdx % 3];
    divIdx += 1;

    const exEntries = div.exercises.map(ex => {
      const wBase = ex.bodyweight ? 0 : Math.round((ex.baseKg + progSteps * ex.incKg) * 10) / 10;
      const wStep = ex.bodyweight ? 0 : Math.max(1, Math.round((ex.incKg || 2) * 10) / 10);
      return {
        id: ex.id,
        name: ex.name,
        muscle: ex.muscle,
        block: "principal",
        bodyweight: Boolean(ex.bodyweight),
        sets: [
          { reps: 12, weightKg: wBase, restSec: 90, done: true },
          { reps: 10, weightKg: ex.bodyweight ? 0 : Math.round((wBase + wStep) * 10) / 10, restSec: 90, done: true },
          { reps: 8, weightKg: ex.bodyweight ? 0 : Math.round((wBase + wStep * 2) * 10) / 10, restSec: 90, done: true }
        ]
      };
    });

    sessions.push({
      id: `gab-sess-${d + 1}`,
      studentId: student.id,
      date: iso(cur),
      dayName: div.name,
      division: div.code,
      status: "completed",
      durationMin: 58,
      exercises: exEntries
    });
  }

  return {
    student,
    meta,
    periodDays,
    from: iso(startDate),
    to: iso(endDate),
    sessions,
    note: "Gabriel (aluno sintético de homologação) completou a divisão ABC 6x/semana com excelente aderência e progressão semanal consistente nas cargas de trabalho (12–10–8 reps, 90 s de descanso). Dados fictícios que não constituem prescrição real.",
    recommendations: "Manter controle técnico na fase excêntrica, preservar 1 dia de recuperação semanal e reavaliar cargas ao final do próximo mesociclo."
  };
}

// Bridge de diagnóstico e auditoria automatizada R160
try {
  if (typeof window !== "undefined") {
    window.__egR160Api = Object.freeze({
      calcAge: egProCalcAge,
      normalizeStudentMeta: egProNormalizeStudentMeta,
      validateStudentMeta: egProValidateStudentMeta,
      appendBodyweight: egProAppendBodyweight,
      findHomonyms: egProFindHomonyms,
      computeEvolutionMetrics: egProComputeEvolutionMetrics,
      buildEvolutionPdfHtml: egProBuildEvolutionPdfHtml,
      generateGabrielDataset: egProGenerateGabrielDataset,
    });
  }
} catch {}



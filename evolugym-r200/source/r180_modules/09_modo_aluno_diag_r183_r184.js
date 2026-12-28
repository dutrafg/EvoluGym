/* ==========================================================================
   R183 — Modo Aluno Presencial (/aluno/:id)
   Reaproveita integralmente o motor EgProTrainingPage (sem segundo motor),
   garantindo isolamento estrito por studentId, contexto claro para atendimento
   presencial e proteções contra perda/duplicação de sessão.
   ========================================================================== */
function EgModoAlunoPage() {
  const params = ft();
  const nav = ut();
  const studentId = params?.id ? decodeURIComponent(params.id) : "";
  const [loading, setLoading] = X9.useState(true);
  const [student, setStudent] = X9.useState(null);
  const [meta, setMeta] = X9.useState({});
  const [prescriptions, setPrescriptions] = X9.useState([]);
  const [lastSession, setLastSession] = X9.useState(null);
  const [appointment, setAppointment] = X9.useState(null);
  const [exitConfirm, setExitConfirm] = X9.useState(false);
  const [sessionActiveFlag, setSessionActiveFlag] = X9.useState(false);
  const contextGeneration = X9.useRef(0);

  const queryParams = X9.useMemo(() => {
    try {
      const qIdx = location.hash.indexOf("?");
      return new URLSearchParams(qIdx >= 0 ? location.hash.slice(qIdx + 1) : "");
    } catch {
      return new URLSearchParams();
    }
  }, [location.hash]);

  const apptId = queryParams.get("appt") || "";
  const urlPrescId = queryParams.get("prescriptionId") || "";
  const urlDayParam = queryParams.get("day");

  async function loadStudentContext(refresh = false) {
    const generation = ++contextGeneration.current;
    if (!refresh) setLoading(true);
    try {
      const [students, metas, prescs, sessions, agenda] = await Promise.all([
        egProListAllStudents().catch(() => []),
        egProGetAll("student_meta").catch(() => []),
        egProGetByStudent("prescriptions", studentId).catch(() => []),
        egProGetByStudent("sessions", studentId).catch(() => []),
        egProGetByStudent("agenda", studentId).catch(() => [])
      ]);
      if (generation !== contextGeneration.current) return;
      const foundStudent = students.find(s => String(s.id) === String(studentId)) || null;
      setStudent(foundStudent);
      const foundMeta = metas.find(m => String(m.studentId || m.id) === String(studentId)) || {};
      setMeta(foundMeta);
      const sortedPrescs = [...prescs].sort(
        (a, b) => Number(Boolean(b.active)) - Number(Boolean(a.active)) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
      );
      setPrescriptions(sortedPrescs);
      const sortedSess = [...sessions].sort(
        (a, b) => String(b.finishedAt || b.date || "").localeCompare(String(a.finishedAt || a.date || ""))
      );
      setLastSession(sortedSess[0] || null);
      if (apptId) {
        const matchedAppt = agenda.find(a => String(a.id) === String(apptId) && String(a.studentId) === String(studentId)) || null;
        setAppointment(matchedAppt);
      } else {
        const todayIso = egProLocalDateIso();
        const todayMatches = agenda.filter(a => a.date === todayIso && a.status === "scheduled");
        const todayAppt = todayMatches.length === 1 ? todayMatches[0] : null;
        setAppointment(todayAppt);
      }
    } finally {
      if (generation === contextGeneration.current) setLoading(false);
    }
  }

  X9.useEffect(() => {
    setStudent(null); setSessionActiveFlag(false); setExitConfirm(false);
    loadStudentContext();
    const unsub = typeof egProOnSync === "function" ? egProOnSync(() => loadStudentContext(true)) : () => {};
    return () => { contextGeneration.current++; unsub(); };
  }, [studentId, apptId]);

  const activePresc = prescriptions.find(p => p.active && !p.archived) || null;
  const resumable = egProLoadActiveSessionDraft();
  const sameDraft = resumable?.startedAt && resumable.studentId === studentId ? resumable : null;
  const sessionPresc = sameDraft?.prescription || activePresc;
  const levelMap = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" };

  function handleRequestExit() {
    if (sessionActiveFlag) {
      setExitConfirm(true);
      return;
    }
    nav(student ? `/alunos/${encodeURIComponent(student.id)}` : "/personal-local");
  }

  if (loading || (student && String(student.id) !== String(studentId))) {
    return Z9.jsx("div", {
      id: "eg-main-content",
      className: "eg-pro-page",
      children: Z9.jsx("div", { className: "eg-card", children: "Carregando contexto presencial do aluno…" })
    });
  }

  if (!student) {
    return Z9.jsx("div", {
      id: "eg-main-content",
      className: "eg-pro-page",
      children: Z9.jsxs("section", {
        className: "eg-card",
        role: "alert",
        children: [
          Z9.jsx("h1", { style: { marginTop: 0 }, children: "Aluno não encontrado" }),
          Z9.jsx("p", { style: { color: "var(--label-2)" }, children: "O identificador informado na rota não corresponde a nenhum aluno cadastrado. Nenhum registro alternativo foi aberto automaticamente." }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx(hr, { className: "eg-btn eg-btn-primary", to: "/personal-local", children: "Voltar para Alunos" }),
              Z9.jsx(hr, { className: "eg-btn", to: "/home", children: "Ir para Início" })
            ]
          })
        ]
      })
    });
  }

  if(egProStudentStatus(student,meta)!=="ativo")return Z9.jsxs("section",{className:"eg-card",role:"status",children:[
    Z9.jsx("h1",{children:"Aluno "+egProStudentStatus(student,meta)}),
    Z9.jsx("p",{children:"O histórico permanece disponível. Reative ou desbloqueie o cadastro antes de iniciar atendimento."}),
    Z9.jsx(hr,{className:"eg-btn",to:`/alunos/${encodeURIComponent(studentId)}`,children:"Voltar ao perfil"})
  ]});
  // R196 — Um rascunho ativo não pode ser sobrescrito pelo atendimento de outro aluno.
  const otherDraft = egProLoadActiveSessionDraft();
  if (otherDraft?.startedAt && otherDraft.studentId && String(otherDraft.studentId) !== String(studentId)) {
    return Z9.jsxs("section", { className: "eg-card", role: "status", children: [
      Z9.jsx("h1", { children: "Outro atendimento em andamento" }),
      Z9.jsx("p", { children: "Retome, conclua ou cancele a sessão anterior antes de iniciar outro aluno. Os dados continuam salvos." }),
      Z9.jsx(hr, { to: `/aluno/${encodeURIComponent(otherDraft.studentId)}`, className: "eg-btn eg-btn-primary", children: "Retomar atendimento anterior" }),
      Z9.jsx(hr, { to: `/alunos/${encodeURIComponent(studentId)}`, className: "eg-btn", children: "Voltar ao perfil" })
    ] });
  }

  if (!sameDraft && urlPrescId && (!activePresc || urlPrescId !== activePresc.id)) {
    return Z9.jsxs("section", { className: "eg-card", role: "status", children: [
      Z9.jsx("h1", { children: "A ficha solicitada não está vigente" }),
      Z9.jsx("p", { children: "Fichas antigas permanecem no histórico. Inicie pela ficha atualmente vigente para este aluno." }),
      Z9.jsx(hr, { to: `/aluno/${encodeURIComponent(studentId)}`, className: "eg-btn eg-btn-primary", children: "Abrir ficha vigente" })
    ] });
  }
  return Z9.jsxs("div", {
    id: "eg-main-content",
    className: "eg-pro-page eg-student-mode-page",
    "data-student-mode": "true",
    "data-student-id": student.id,
    children: [
      // Cabeçalho limpo de atendimento presencial (foco smartphone/tablet)
      Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 14, borderLeft: "4px solid var(--acc)" },
        children: [
          Z9.jsxs("div", {
            style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" },
            children: [
              Z9.jsxs("div", {
                children: [
                  Z9.jsxs("div", {
                    style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
                    children: [
                      Z9.jsx("span", { className: "eg-badge eg-badge-ok", children: "Atendimento Presencial" }),
                      appointment && Z9.jsx("span", { className: "eg-badge eg-badge-info", children: `Compromisso: ${appointment.date.split("-").reverse().join("/")} ${appointment.time || ""}` })
                    ]
                  }),
                  Z9.jsx("h1", { style: { margin: "6px 0 4px", fontSize: "1.35rem" }, children: student.name }),
                  Z9.jsx("p", {
                    style: { margin: 0, fontSize: "0.86rem", color: "var(--label-2)" },
                    children: `Objetivo: ${student.goals || student.goal || meta.goal || "Não informado"} · Nível: ${levelMap[meta.experience] || meta.experience || "Iniciante"} · Ficha vigente: ${activePresc ? activePresc.name : "Nenhuma"}`
                  }),
                  lastSession && Z9.jsx("p", {
                    style: { margin: "4px 0 0", fontSize: "0.8rem", color: "var(--label-2)" },
                    children: `Último treino: ${lastSession.dayLabel || "Sessão"} em ${String(lastSession.date || "").split("-").reverse().join("/")} (${lastSession.totalSetsDone || 0} séries)`
                  })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx("button", {
                    type: "button",
                    className: "eg-btn eg-btn-sm",
                    onClick: handleRequestExit,
                    children: "← Sair do atendimento"
                  })
                ]
              })
            ]
          }),
          meta.restrictions && Z9.jsx("p",{className:"eg-muted",children:"Há restrições registradas. Consulte o personal antes de adaptar a execução."})
        ]
      }),

      exitConfirm && Z9.jsxs("div", {
        className: "eg-card",
        role: "alertdialog",
        "aria-label": "Confirmar saída do atendimento",
        style: { marginBottom: 14, borderColor: "var(--warn, #d97706)" },
        children: [
          Z9.jsx("p", { style: { margin: "0 0 10px", fontWeight: 600 }, children: "Há uma sessão em andamento. Seu rascunho permanece salvo localmente para retomada." }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx("button", {
                type: "button",
                className: "eg-btn eg-btn-sm eg-btn-primary",
                onClick: () => setExitConfirm(false),
                children: "Continuar atendimento"
              }),
              Z9.jsx("button", {
                type: "button",
                className: "eg-btn eg-btn-sm",
                onClick: () => nav(`/alunos/${encodeURIComponent(student.id)}`),
                children: "Sair e manter rascunho"
              })
            ]
          })
        ]
      }),

      !sessionPresc
        ? Z9.jsxs("section", {
            className: "eg-card",
            role: "status",
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: "Nenhuma ficha vigente para este aluno" }),
              Z9.jsx("p", { style: { color: "var(--label-2)" }, children: "Para iniciar o atendimento presencial com segurança, aplique um programa ou crie uma ficha vigente para este aluno. O início de execução permanece bloqueado até que exista uma prescrição ativa." }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx(hr, { className: "eg-btn eg-btn-primary", to: `/prescricao?student=${encodeURIComponent(student.id)}`, children: "Criar ficha para o aluno" }),
                  Z9.jsx(hr, { className: "eg-btn", to: "/programas", children: "Aplicar programa" }),
                  Z9.jsx(hr, { className: "eg-btn", to: `/alunos/${encodeURIComponent(student.id)}`, children: "Voltar ao perfil" })
                ]
              })
            ]
          })
        : Z9.jsx(EgProTrainingPage, {
            key: student.id, studentMode: true,
            lockedStudentId: student.id,
            lockedStudent: student,
            appointmentId: appointment ? appointment.id : apptId,
            initialPrescId: sameDraft?.prescId || activePresc?.id || sessionPresc.id,
            initialDayIdx: urlDayParam != null && !Number.isNaN(Number(urlDayParam)) ? Number(urlDayParam) : null,
            onActiveChange: setSessionActiveFlag
          })
    ]
  });
}

/* ==========================================================================
   R184 — Central de Diagnóstico Ampliada (Seção 3B)
   Motor único em Configurações > Diagnóstico:
   - Preserva integralmente os 105 checks legados (NTe) + 28 checks Pro
   - Adiciona verificações R184 (Modo Aluno, motor de diagnóstico, PDF print,
     configurações, PWA/offline honesto, isolamento e sanidade de logs)
   - Modos Rápido / Completo / Auditoria, seleção por módulo, repetir falhas,
     cancelamento seguro, histórico local com comparação, exportação JSON + MD,
     coletor sanitizado de erros (zero PII) e estresse sob demanda 100..50.000.
   ========================================================================== */
const EG_DIAG_HISTORY_KEY = "eg_pro_diag_history_v1";
const EG_DIAG_LOGS_KEY = "eg_pro_diag_error_logs_v1";
const EG_DIAG_MAX_HISTORY = 15;
const EG_DIAG_MAX_LOGS = 60;

// Sanitiza strings para impedir vazamento de dados pessoais (PII) em logs e relatórios
function egDiagSanitizeText(raw) {
  let s = String(raw ?? "");
  s = s.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email-oculto]");
  s = s.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[doc-oculto]");
  s = s.replace(/(\+?\d{1,3}[\s-]?)?(\(?\d{2}\)?[\s-]?)?\d{4,5}[-\s]?\d{4}/g, "[tel-oculto]");
  s = s.replace(/(bearer\s+|token[=:\s]+|password[=:\s]+|senha[=:\s]+)[^\s,;"]+/gi, "$1[credencial-oculta]");
  if (s.length > 500) s = s.slice(0, 497) + "...";
  return s;
}

// Logs de runtime não guardam texto, URL, stack, identificadores nem nomes livres.
// Categorias e posição numérica permitem investigar o código sem revelar dados de alunos.
const EG_DIAG_ERROR_TYPES = new Set(["Error","TypeError","ReferenceError","SyntaxError","RangeError","EvalError","URIError","AggregateError","QuotaExceededError","AbortError","ConstraintError","DataError","InvalidStateError","NotFoundError","TransactionInactiveError","SecurityError","NetworkError","NotAllowedError","UnknownError"]);
const EG_DIAG_ERROR_CATEGORIES = new Set(["acesso_nulo","variavel_indefinida","memoria_ou_limite","rede","sintaxe","armazenamento","permissao","cancelamento","runtime"]);
function egDiagSafeError(error, text = "") {
  const type = EG_DIAG_ERROR_TYPES.has(error?.name) ? error.name : "Error";
  const message = typeof text === "string" && text ? text : typeof error?.message === "string" ? error.message : "";
  let category = "runtime";
  if (/^(?:Uncaught (?:TypeError: )?)?Cannot (?:read|set) properties of (?:null|undefined)/i.test(message)) category = "acesso_nulo";
  else if (type === "ReferenceError") category = "variavel_indefinida";
  else if (type === "RangeError" || type === "QuotaExceededError") category = "memoria_ou_limite";
  else if (type === "NetworkError" || /^Failed to fetch$|^NetworkError when attempting to fetch resource\.?$/i.test(message)) category = "rede";
  else if (type === "SyntaxError") category = "sintaxe";
  else if (["ConstraintError","DataError","InvalidStateError","TransactionInactiveError","NotFoundError"].includes(type)) category = "armazenamento";
  else if (["SecurityError","NotAllowedError"].includes(type)) category = "permissao";
  else if (type === "AbortError") category = "cancelamento";
  return { type, category };
}
function egDiagSafeException(err) {
  const {type,category} = egDiagSafeError(err);
  return err?.isTimeout === true ? "Timeout da verificação" : `Exceção ${type} (${category}); texto livre omitido para proteger dados pessoais.`;
}
function egDiagSafeLogRow(raw) {
  if (!raw || typeof raw !== "object") return null;
  const source = ["window.error","unhandledrejection"].includes(raw.source) ? raw.source : "runtime";
  const type = EG_DIAG_ERROR_TYPES.has(raw.type) ? raw.type : "Error";
  const category = EG_DIAG_ERROR_CATEGORIES.has(raw.category) ? raw.category : "runtime";
  const line = Number.isSafeInteger(raw.line) && raw.line > 0 && raw.line < 100000000 ? raw.line : 0;
  const column = Number.isSafeInteger(raw.column) && raw.column > 0 && raw.column < 100000000 ? raw.column : 0;
  const iso = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) && Number.isFinite(Date.parse(v)) ? v : new Date().toISOString();
  const fingerprint = [source,type,category,line,column].join(":");
  return {id:fingerprint,fingerprint,source,type,category,line,column,message:`${type} (${category})${line ? " · linha " + line + ":" + column : ""}`,count:Number.isSafeInteger(raw.count) && raw.count > 0 ? raw.count : 1,firstSeenAt:iso(raw.firstSeenAt),lastSeenAt:iso(raw.lastSeenAt)};
}
function egDiagLoadErrorLogs() {
  try {
    const raw = localStorage.getItem(EG_DIAG_LOGS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const unique = new Map();
    for (const entry of Array.isArray(parsed) ? parsed : []) {
      const row = egDiagSafeLogRow(entry);
      if (!row) continue;
      const old = unique.get(row.fingerprint);
      if (old) {
        row.count = Math.min(Number.MAX_SAFE_INTEGER, old.count + row.count);
        row.firstSeenAt = old.firstSeenAt < row.firstSeenAt ? old.firstSeenAt : row.firstSeenAt;
        row.lastSeenAt = old.lastSeenAt > row.lastSeenAt ? old.lastSeenAt : row.lastSeenAt;
      }
      unique.set(row.fingerprint,row);
    }
    const clean = [...unique.values()].sort((a,b)=>a.lastSeenAt.localeCompare(b.lastSeenAt)).slice(-EG_DIAG_MAX_LOGS);
    // Migra inclusive registros antigos, removendo os campos privados persistidos.
    if (raw !== null && raw !== JSON.stringify(clean)) localStorage.setItem(EG_DIAG_LOGS_KEY, JSON.stringify(clean));
    return clean;
  } catch { return []; }
}
function egDiagRecordError(source, message, context = {}) {
  try {
    const logs = egDiagLoadErrorLogs();
    const now = new Date().toISOString();
    const row = egDiagSafeLogRow({source,...egDiagSafeError(context?.error,message),line:context?.line,column:context?.column,count:1,firstSeenAt:now,lastSeenAt:now});
    const existing = logs.find(l => l.fingerprint === row.fingerprint);
    if (existing) {
      existing.count = Math.min(Number.MAX_SAFE_INTEGER, existing.count + 1);
      existing.lastSeenAt = now;
    } else logs.push(row);
    const trimmed = logs.sort((a,b)=>a.lastSeenAt.localeCompare(b.lastSeenAt)).slice(-EG_DIAG_MAX_LOGS);
    localStorage.setItem(EG_DIAG_LOGS_KEY, JSON.stringify(trimmed));
    return trimmed;
  } catch { return []; }
}
if (typeof window !== "undefined" && !window.__egDiagErrorCollectorInstalled) {
  window.__egDiagErrorCollectorInstalled = true;
  egDiagLoadErrorLogs();
  window.addEventListener("error", ev => {
    egDiagRecordError("window.error", ev?.message, {error:ev?.error,line:ev?.lineno,column:ev?.colno});
  });
  window.addEventListener("unhandledrejection", ev => {
    egDiagRecordError("unhandledrejection", typeof ev?.reason === "string" ? ev.reason : ev?.reason?.message, {error:ev?.reason});
  });
}

function egDiagLoadHistory() {
  try {
    const raw = localStorage.getItem(EG_DIAG_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function egDiagSaveHistory(runSummary) {
  try {
    const hist = egDiagLoadHistory();
    const next = [...hist.filter(h => h.runId !== runSummary.runId), runSummary].slice(-EG_DIAG_MAX_HISTORY);
    localStorage.setItem(EG_DIAG_HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

function egDiagClearHistory() {
  try {
    localStorage.removeItem(EG_DIAG_HISTORY_KEY);
  } catch {}
}

// Classificação de módulo para IDs históricos e novos
function egDiagInferModule(id) {
  const s = String(id || "").toLowerCase();
  if (s.includes("modo-aluno") || s.includes("student-mode")) return "Modo Aluno";
  if (s.includes("diag-")) return "Motor de Diagnóstico";
  if (s.includes("catalog") || s.includes("catalogue") || s.includes("exercise")) return "Catálogo";
  if (s.includes("presc") || s.includes("r41-") || s.includes("method") || s.includes("pyramid") || s.includes("superset") || s.includes("cluster")) return "Prescrição e Métodos";
  if (s.includes("program")) return "Programas";
  if (s.includes("session") || s.includes("rest") || s.includes("plate") || s.includes("prefill") || s.includes("unilateral") || s.includes("hold") || s.includes("assisted")) return "Treinamento";
  if (s.includes("adherence") || s.includes("agenda") || s.includes("plan") || s.includes("date")) return "Agenda e Aderência";
  if (s.includes("1rm") || s.includes("tut") || s.includes("stat") || s.includes("analytics") || s.includes("overview") || s.includes("insight") || s.includes("volume") || s.includes("unit") || s.includes("cardio") || s.includes("prescribed")) return "Evolução e Cálculos";
  if (s.includes("pdf") || s.includes("report")) return "Relatórios e PDFs";
  if (s.includes("student") || s.includes("profile") || s.includes("isolation") || s.includes("homonym") || s.includes("archive") || s.includes("gabriel")) return "Alunos e Identidade";
  if (s.includes("backup") || s.includes("import") || s.includes("storage") || s.includes("quarantine") || s.includes("external") || s.includes("cas")) return "Armazenamento e Backup";
  if (s.includes("setting") || s.includes("appearance") || s.includes("layout") || s.includes("mobile") || s.includes("nav") || s.includes("duplication")) return "Configurações e UX";
  if (s.includes("stress") || s.includes("offline") || s.includes("device") || s.includes("physical") || s.includes("pwa")) return "PWA e Desempenho";
  return "Núcleo";
}

function egR205Proof(label,expected,observed){
 return {tipo:"asserção",expressão:label,esperado:expected,observado:observed,resultado:expected===observed};
}
async function egR205CleanupDB(name){
 if(!/^(EvoluGymProV2_DiagMA_|EvoluGymAuditIso_)/.test(name))throw Error("Banco de auditoria fora do escopo.");
 await new Promise((ok,no)=>{const req=indexedDB.deleteDatabase(name),timer=setTimeout(()=>no(Error("Limpeza de auditoria bloqueada")),8000);req.onsuccess=()=>{clearTimeout(timer);ok()};req.onerror=()=>{clearTimeout(timer);no(req.error)};req.onblocked=()=>{};});
}
// Verificações R184 adicionais (executadas apenas em banco/contexto descartável ou somente leitura)
const EG_DIAG_R184_CHECKS = [
  {
    id: "r184-modo-aluno-route-and-isolation",
    title: "R183/R184 · Rota /aluno/:id ativa, motor único e isolamento por ID",
    module: "Modo Aluno",
    modes: ["quick", "full", "audit"],
    severity: "P0",
    executionType: "integracao",
    timeoutMs: 5000,
    run: async () => {
      if (typeof EgModoAlunoPage !== "function") throw new Error("Componente EgModoAlunoPage ausente.");
      if (typeof EgProTrainingPage !== "function") throw new Error("Motor EgProTrainingPage ausente.");
      const tmpDb = "EvoluGymProV2_DiagMA_" + Date.now();
      try {
        await egProPut("prescriptions", { id: "p_a", studentId: "stu_a", name: "Ficha A", active: true, days: [{ id: "d1", name: "A", exercises: [] }] }, tmpDb);
        await egProPut("prescriptions", { id: "p_b", studentId: "stu_b", name: "Ficha B", active: true, days: [{ id: "d2", name: "B", exercises: [] }] }, tmpDb);
        const listA = await egProGetByStudent("prescriptions", "stu_a", tmpDb);
        const listB = await egProGetByStudent("prescriptions", "stu_b", tmpDb);
        if (listA.length !== 1 || listA[0].id !== "p_a" || listB.length !== 1 || listB[0].id !== "p_b") {
          throw new Error("Isolamento por studentId falhou no contexto de teste.");
        }
        return { expected: "Isolamento 1:1 entre stu_a e stu_b", observed: `Fichas A=${listA.length}, B=${listB.length}; IDs correspondentes=${listA[0].id==="p_a"&&listB[0].id==="p_b"}`, assertions:[egR205Proof("Fichas de A",1,listA.length),egR205Proof("Fichas de B",1,listB.length),egR205Proof("IDs isolados",true,listA[0].id==="p_a"&&listB[0].id==="p_b")] };
      } finally {
        await egR205CleanupDB(tmpDb);
      }
    }
  },
  {
    id: "r184-single-diagnostic-entry",
    title: "R184 · Central de Diagnóstico única em Configurações (sem duplicação em barras)",
    module: "Configurações e UX",
    modes: ["quick", "full", "audit"],
    severity: "P1",
    executionType: "ui",
    timeoutMs: 3000,
    run: async () => {
      const topbarDiag = document.querySelector(".eg-pro-topbar a[href='#/diagnostic']");
      const sidebarDiag = document.querySelector(".eg-pro-sidebar a[href='#/diagnostic']");
      if (topbarDiag || sidebarDiag) {
        throw new Error("Botões duplicados de diagnóstico detectados fora de Configurações.");
      }
      return { expected: "0 links duplicados na topbar/sidebar", observed: `Links duplicados: barra superior=${Number(!!topbarDiag)}, lateral=${Number(!!sidebarDiag)}`,assertions:[egR205Proof("Links topbar",0,Number(!!topbarDiag)),egR205Proof("Links sidebar",0,Number(!!sidebarDiag))] };
    }
  },
  {
    id: "r184-pdf-print-css-no-controls",
    title: "R182/R184 · CSS @media print oculta botões de controle (.no-print !important)",
    module: "Relatórios e PDFs",
    modes: ["quick", "full", "audit"],
    severity: "P1",
    executionType: "unitario",
    timeoutMs: 3000,
    run: async () => {
      const adh = egProBuildAdherencePdfHtml({ periodDays: 30, agenda: [], student: { name: "Teste" } });
      if (!adh.includes(".no-print") || !adh.includes("display: none !important")) {
        throw new Error("PDF Aderência sem regra @media print .no-print !important.");
      }
      const evo = egProBuildEvolutionPdfHtml({ student: { name: "Teste" }, sessions: [], periodDays: 30 });
      if (!evo.includes("@media print")) {
        throw new Error("PDF Evolução sem bloco @media print.");
      }
      const native=egProOpenPdfReport("aderencia",{student:{id:"diag",name:"Aluno Teste"},periodDays:30,agenda:[],diagnostic:true});
      const bytes=native.nativePdf?.bytes?new TextDecoder("windows-1252").decode(native.nativePdf.bytes):"";
      const valid=native.ok===true&&bytes.startsWith("%PDF-")&&bytes.trimEnd().endsWith("%%EOF")&&bytes.includes("Sem dados")&&native.pdfPages===1;
      if(!valid)throw new Error("PDF de aderência vazio não gerado corretamente.");
      return {expected:"PDF real de aderência sem dados e CSS de impressão sem controles",observed:`PDF ${native.pdfBytes} bytes / ${native.pdfPages} página; sem dados; CSS validado`,assertions:[egR205Proof("PDF real sem dados",true,valid),egR205Proof("CSS de ocultação Aderência",true,adh.includes(".no-print")&&adh.includes("display: none !important")),egR205Proof("CSS de impressão Evolução",true,evo.includes("@media print"))]};
    }
  },
  {
    id: "r184-diag-engine-no-pass-fallback",
    title: "R184 · Motor de diagnóstico rejeita retorno nulo, exceção e timeout (zero PASS automático)",
    module: "Motor de Diagnóstico",
    modes: ["full", "audit"],
    severity: "P0",
    executionType: "controle_negativo",
    timeoutMs: 4000,
    run: async () => {
      const rNull = await egDiagExecuteSingleCheck({
        id: "_selftest_null", title: "Selftest null", module: "Motor de Diagnóstico", severity: "P0", timeoutMs: 500,
        run: async () => null
      });
      const rErr = await egDiagExecuteSingleCheck({
        id: "_selftest_err", title: "Selftest err", module: "Motor de Diagnóstico", severity: "P0", timeoutMs: 500,
        run: async () => { throw new Error("falha_controlada"); }
      });
      const rTo = await egDiagExecuteSingleCheck({
        id: "_selftest_timeout", title: "Selftest timeout", module: "Motor de Diagnóstico", severity: "P0", timeoutMs: 80,
        run: () => new Promise(res => setTimeout(() => res({ observed: "tarde" }), 400))
      });
      if (rNull.status !== "FAIL" || rErr.status !== "FAIL" || rTo.status !== "FAIL") {
        throw new Error(`Motor atribuiu status indevido: null=${rNull.status}, err=${rErr.status}, timeout=${rTo.status}`);
      }
      return { expected: "FAIL para null, exceção e timeout", observed: `null=${rNull.status}, err=${rErr.status}, timeout=${rTo.status}`,assertions:[egR205Proof("Retorno nulo","FAIL",rNull.status),egR205Proof("Exceção","FAIL",rErr.status),egR205Proof("Timeout","FAIL",rTo.status)] };
    }
  },
  {
    id: "r184-diag-log-pii-sanitization",
    title: "R184 · Sanitização de logs impede exposição de e-mail, telefone, CPF e tokens",
    module: "Motor de Diagnóstico",
    modes: ["quick", "full", "audit"],
    severity: "P0",
    executionType: "seguranca",
    timeoutMs: 3000,
    run: async () => {
      const sample = "Erro aluno teste@exemplo.com tel (43) 99999-8888 cpf 123.456.789-01 token=abc123xyz";
      const clean = egDiagSanitizeText(sample);
      if (clean.includes("teste@exemplo.com") || clean.includes("99999-8888") || clean.includes("123.456.789-01") || clean.includes("abc123xyz")) {
        throw new Error("Sanitizador deixou vazar dados sensíveis: " + clean);
      }
      return { expected: "Dados sensíveis mascarados", observed: clean,assertions:["teste@exemplo.com","99999-8888","123.456.789-01","abc123xyz"].map((v,i)=>egR205Proof("Marcador sensível "+(i+1)+" ausente",false,clean.includes(v))) };
    }
  },
  {
    id: "r184-external-physical-scope-honest",
    title: "R184 · Separação honesta de testes físicos/externos (Android, iOS, impressão física, HTTPS PWA)",
    module: "PWA e Desempenho",
    modes: ["full", "audit"],
    severity: "P2",
    executionType: "manual_externo",
    timeoutMs: 2000,
    run: async () => ({
      status: "MANUAL",
      expected: "Execução em dispositivo físico Android/iOS, leitor PDF externo e HTTPS staging",
      observed: "Não executável internamente via JS no navegador; requer runner externo ou dispositivo físico.",
      recommendation: "Executar checklist físico no aparelho alvo e runner Playwright externo."
    })
  }
,
  {
    id: "r188-audit-catalog-parity-sets",
    title: "R188 · Auditoria de paridade integral do catálogo por conjuntos de IDs (base + personalizados)",
    module: "Catálogo",
    modes: ["audit"],
    severity: "P1",
    executionType: "auditoria_profunda",
    timeoutMs: 5000,
    run: async () => {
      const cat = window.egProCatalogService;
      if (!cat || typeof cat.search !== "function") throw new Error("Serviço egProCatalogService indisponível");
      await cat.syncCustomCache();
      const all = typeof cat.getAll === "function" ? cat.getAll() : [];
      const ids = new Set(all.map(x => x.id));
      const baseCount = all.filter(x => !x.isCustom).length;
      const customCount = all.filter(x => x.isCustom).length;
      const rawTri = typeof cat.search === "function" ? cat.search("triceps", {}) : all.filter(x => String(x.name || "").toLowerCase().includes("tric"));
      const triceps = Array.isArray(rawTri) ? rawTri : (rawTri && Array.isArray(rawTri.items) ? rawTri.items : []);
      const accent=cat.search("tríceps",{}),plain=cat.search("triceps",{}),accentIds=(accent.items||accent).map(x=>x.id).sort(),plainIds=(plain.items||plain).map(x=>x.id).sort();
      const sameSearch=JSON.stringify(accentIds)===JSON.stringify(plainIds);
      if(baseCount!==532||ids.size!==all.length||!sameSearch||triceps.length<35)throw Error("Paridade de catálogo, IDs ou pesquisa divergente.");
      return {expected:"532 exercícios base, total sem IDs repetidos e busca acentuada equivalente",
        observed:`total=${all.length}, idsDistintos=${ids.size}, base=${baseCount}, custom=${customCount}, triceps=${triceps.length}, paridade=${sameSearch}`,
        assertions:[egR205Proof("Base canônica",532,baseCount),egR205Proof("IDs distintos",all.length,ids.size),egR205Proof("Paridade da pesquisa",true,sameSearch),egR205Proof("Mínimo de tríceps",true,triceps.length>=35)]};

    }
  },
  {
    id: "r188-audit-student-referential-integrity",
    title: "R188 · Auditoria de integridade referencial (alunos, fichas, sessões, compromissos)",
    module: "Alunos e Identidade",
    modes: ["audit"],
    severity: "P0",
    executionType: "auditoria_profunda",
    timeoutMs: 5000,
    run: async () => {
      const [students,routines,sessions,appts]=await Promise.all([egProListAllStudents(),egProGetAll("prescriptions"),egProGetAll("sessions"),egProGetAll("agenda")]);
      const ids=new Set(students.map(s=>s.id)),counts=new Map();
      const isLocal=id=>id==="local"||id==="sem_aluno";
      const orphan=(rows)=>rows.filter(r=>!r?.studentId||(!ids.has(r.studentId)&&!isLocal(r.studentId))).length;
      for(const r of routines)if(r.active&&r.studentId&&!isLocal(r.studentId))counts.set(r.studentId,(counts.get(r.studentId)||0)+1);
      const multi=[...counts.values()].filter(x=>x>1).length,orp=orphan(routines),ors=orphan(sessions),ora=orphan(appts);
      const assertions=[egR205Proof("IDs únicos",students.length,ids.size),egR205Proof("Fichas simultaneamente ativas",0,multi),egR205Proof("Fichas órfãs",0,orp),egR205Proof("Sessões órfãs",0,ors),egR205Proof("Compromissos órfãos",0,ora)];
      return {status:assertions.every(x=>x.resultado)?"PASS":"FAIL",expected:"Zero identidade duplicada, fichas múltiplas ativas ou referências órfãs",
        observed:`alunos=${students.length}, fichas=${routines.length}, sessões=${sessions.length}, agenda=${appts.length}, múltiplos=${multi}, órfãos ficha/sessão/agenda=${orp}/${ors}/${ora}`,
        assertions,recommendation:"Se houver órfãos, analisar o backup e recuperar vínculos; jamais excluir automaticamente."};

    }
  },
  {
    id: "r188-audit-isolation-snapshot",
    title: "R188 · Auditoria de isolamento de banco descartável antes e depois de escrita sintética",
    module: "Armazenamento e Backup",
    modes: ["audit"],
    severity: "P0",
    executionType: "auditoria_profunda",
    timeoutMs: 5000,
    run: async () => {
      const digest=async rows=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(rows))))).map(x=>x.toString(16).padStart(2,"0")).join("");
      const before=await egProGetAll("sessions",EG_PRO_DB_NAME,true),beforeHash=await digest(before);
      const tmpName="EvoluGymAuditIso_"+crypto.randomUUID(),db=await egProOpenDB(tmpName);let tmpCount=0;
      try {
        await new Promise((res,rej)=>{const tx=db.transaction("sessions","readwrite");tx.objectStore("sessions").add({id:"audit_tmp_1",studentId:"tmp_stu",date:"2026-12-23",synthetic:true});tx.oncomplete=()=>res();tx.onabort=()=>rej(tx.error);});
        tmpCount=(await egProGetAll("sessions",tmpName,true)).length;
      }finally{db.close();await egR205CleanupDB(tmpName);}
      const after=await egProGetAll("sessions",EG_PRO_DB_NAME,true),same=beforeHash===await digest(after);
      const cleanup=typeof indexedDB.databases==="function"?!((await indexedDB.databases()).some(x=>x.name===tmpName)):null;
      const assertions=[egR205Proof("Registro no banco isolado",1,tmpCount),egR205Proof("Conteúdo das sessões reais idêntico",true,same),egR205Proof("Quantidade real idêntica",before.length,after.length)];
      if(cleanup!==null)assertions.push(egR205Proof("Banco descartável excluído",true,cleanup));
      return {status:assertions.every(x=>x.resultado)?"PASS":"FAIL",expected:"Sessões reais idênticas, registro isolado e limpeza concluída",
        observed:`sessões antes=${before.length}, depois=${after.length}, conteúdo igual=${same}, registro isolado=${tmpCount}, limpeza confirmada=${cleanup===null?"requisição nativa concluída":cleanup}`,assertions};

    }
  },
  {
    id: "r188-audit-negative-controls",
    title: "R188 · Auditoria de controle negativo (catálogo truncado e oráculo divergente detectados)",
    module: "Motor de Diagnóstico",
    modes: ["audit"],
    severity: "P0",
    executionType: "controle_negativo",
    timeoutMs: 4000,
    run: async () => {
      const fakeTrunc = await egDiagExecuteSingleCheck({
        id: "_audit_neg_trunc", title: "Negativo catálogo", module: "Catálogo", severity: "P0", timeoutMs: 1000,
        run: async () => {
          const sample = Array.from({ length: 14 }, (_, i) => ({ id: `x_${i}` }));
          if (sample.length < 514) throw new Error(`Catálogo truncado detectado (${sample.length} < 514)`);
          return { observed: "ok" };
        }
      });
      if (fakeTrunc.status !== "FAIL") throw new Error("Controle negativo não detectou truncamento");
      return {
        expected: "Mutante truncado rejeitado com FAIL",
        observed: `controleNegativoStatus=${fakeTrunc.status}, detalhe=${fakeTrunc.observed}`,assertions:[egR205Proof("Mutante de catálogo truncado","FAIL",fakeTrunc.status)]
      };
    }
  },
  {
    id:"r216-student-operational-state",title:"R216 · Situação operacional e compatibilidade de cadastro",module:"Alunos e identidade",modes:["quick","full","audit"],severity:"P1",executionType:"unitario",timeoutMs:3000,
    run:async()=>{
      const student={id:"diag-a",name:"Teste",archivedAt:null},expected=["ativo","inativo","bloqueado","inativo","inativo"];
      const actual=[egProStudentStatus(student,{}),egProStudentStatus(student,{status:"inativo"}),egProStudentStatus(student,{status:"bloqueado"}),egProStudentStatus({...student,archivedAt:"2026-01-01"},{status:"ativo"}),egProNormalizeStudentMeta({studentId:student.id,status:"arquivado"},student).status];
      const assertions=expected.map((v,i)=>egR205Proof("Situação "+(i+1),v,actual[i]));
      const norm=egProNormalizeStudentMeta({studentId:student.id,status:"bloqueado",statusReason:"Teste",statusChangedAt:"2026-01-01T12:00:00Z"},student);
      assertions.push(egR205Proof("Identidade preservada",student.id,norm.id),egR205Proof("Motivo preservado","Teste",norm.statusReason),egR205Proof("Data preservada","2026-01-01T12:00:00Z",norm.statusChangedAt));
      return {expected:"Classificação ativa/inativa/bloqueada, migração de arquivado e metadados de alteração preservados",observed:actual.join(", ")+"; metadados testados em memória; operação UI em teste externo",assertions};
    }
  },
  {
    id:"r216-native-ficha-pdf",title:"R216 · PDF binário da ficha inteira e divisão escolhida",module:"Relatórios e PDFs",modes:["full","audit"],severity:"P1",executionType:"integracao",timeoutMs:5000,
    run:async()=>{
      const data=egProGenerateDemoDataset("2026-12-24"),pres=data.stores.prescriptions[0],student=data.rows[0].student;
      const entire=egProOpenPdfReport("ficha",{student,prescription:pres,forceNative:true,diagnostic:true,catalog:egProCatalogService.getAll([])}),one=egProOpenPdfReport("ficha",{student,prescription:pres,forceNative:true,diagnostic:true,dayId:pres.days[0].id,catalog:egProCatalogService.getAll([])});
      const str=r=>r.nativePdf?.bytes?new TextDecoder("windows-1252").decode(r.nativePdf.bytes):"",full=str(entire),part=str(one);
      const asserts=[egR205Proof("PDF completo válido",true,full.startsWith("%PDF-")&&full.trimEnd().endsWith("%%EOF")),egR205Proof("PDF divisão válido",true,part.startsWith("%PDF-")&&part.trimEnd().endsWith("%%EOF")),egR205Proof("Divisão B presente no completo",true,full.includes("Treino B")),egR205Proof("Divisão B ausente na seleção",false,part.includes("Treino B")),egR205Proof("Divisão A selecionada",true,part.includes("Treino A")),egR205Proof("Aluno correto",true,full.includes(student.name)&&part.includes(student.name)),egR205Proof("Geração de arquivo, não só HTML",true,entire.pdfBytes>one.pdfBytes&&one.pdfBytes>1000)];
      return {expected:"PDF real completo, uma divisão isolada, identificação correta",observed:`Completo ${entire.pdfBytes} bytes/${entire.pdfPages} páginas; divisão ${one.pdfBytes} bytes/${one.pdfPages} páginas`,assertions:asserts};
    }
  },
  {
    id:"r216-demo-dataset-integrity",title:"R216 · Backup demonstrativo válido e persistência isolada",module:"Armazenamento e backup",modes:["full","audit"],severity:"P1",executionType:"integracao",timeoutMs:10000,
    run:async()=>{
      const data=egProGenerateDemoDataset("2026-12-24"),backup=await egProDemoBackup(data),parsed=await egProPreviewBackup(backup),tmp="EvoluGymAuditIso_demo_"+crypto.randomUUID();
      const assertions=[egR205Proof("Alunos isolados",3,parsed.legacyStudents),egR205Proof("Fichas 3/4/5 divisões","3,4,5",data.stores.prescriptions.map(p=>p.days.length).join(",")),egR205Proof("Sete exercícios por divisão",true,data.stores.prescriptions.every(p=>p.days.every(d=>d.exercises.length===7))),egR205Proof("Prescrições válidas",true,data.stores.prescriptions.every(p=>egProAnalyzePrescription(p).valid)),egR205Proof("Sessões vinculadas a agenda",true,data.stores.sessions.every(s=>data.stores.agenda.some(a=>a.id===s.appointmentId&&a.studentId===s.studentId&&a.status==="completed"&&a.sessionId===s.id))),egR205Proof("Sessões simuladas calculadas",47,data.stores.sessions.length)];
      try{await egProImportBackup(backup,tmp);const stored=await egProGetAll("sessions",tmp,true);assertions.push(egR205Proof("Sessões efetivamente persistidas no banco de teste",data.stores.sessions.length,stored.length));const owners=new Set(data.rows.map(r=>r.student.id));assertions.push(egR205Proof("Nenhum registro de outro aluno",true,stored.every(s=>owners.has(s.studentId))));}
      finally{await egR205CleanupDB(tmp);}
      return {expected:"Três cadastros e programas, 84 exercícios, 47 sessões com agenda em 30 dias; importação em banco descartável",observed:`Backup validado SHA-256; ${data.stores.sessions.length} sessões, ${data.stores.agenda.length} agendamentos; IndexedDB isolado`,assertions};
    }
  },
  {
    id:"r230-scope-cohort",title:"R230 · Escopos por identidade, incluindo homônimos",module:"Alunos e identidade",modes:["quick","full","audit"],severity:"P1",executionType:"unitario",
    run:async()=>{
      const demo=EG_DEMO_PROFILES[0],students=[{id:"real-sintetico",name:demo.name},{id:demo.id,name:demo.name}],meta=[{id:demo.id,demoDataset:EG_DEMO_TAG}],rows=[{studentId:"real-sintetico",volume:7},{studentId:demo.id,volume:40}];
      const sums=["real","demo","all"].map(scope=>egProScopeRows(rows,egProScopedStudentIds(students,meta,scope)).reduce((n,r)=>n+r.volume,0));
      return {expected:"Volumes real 7, demonstrativo 40, todos 47, sem usar nomes",observed:sums.join(", "),assertions:sums.map((n,i)=>egR205Proof("Escopo "+i,[7,40,47][i],n))};
    }
  },
  {
    id:"r230-pse-cr10",title:"R230 · Carga interna e entradas ausentes",module:"Treinamento",modes:["quick","full","audit"],severity:"P1",executionType:"unitario",
    run:async()=>{
      const result=[egPerfSessionLoad(7,3600),egPerfSessionLoad(0,3600),egPerfSessionLoad(null,3600),egPerfSessionLoad(11,3600),egPerfSessionLoad(5,0)];
      return {expected:"420, 0, null, null, null",observed:JSON.stringify(result),assertions:result.map((x,i)=>egR205Proof("PSE e duração "+i,[420,0,null,null,null][i],x))};
    }
  },
  {
    id:"r230-advanced-load",title:"R230 · Carga aguda/crônica, monotonia, strain e cobertura",module:"Evolução e Estatística",modes:["full","audit"],severity:"P1",executionType:"unitario",
    run:async()=>{
      const daily=Array.from({length:28},(_,i)=>({load:i%7<4?100:0,knownLoad:i%7<4?100:0,sessions:i%7<4?1:0,withPse:i%7<4?1:0}));
      const m=egPerfAdvanced(daily),missing=egPerfAdvanced(daily.map((d,i)=>i===27?{...d,load:null}:d)),zero=egPerfAdvanced(daily.map(d=>({...d,load:0,knownLoad:0})));
      // 4 dias de 100 e 3 dias de 0: média=400/7, DP=sqrt(4*3)*100/7, razão=4/sqrt(12).
      return {expected:"Aguda 400, crônica 400, ACWR 1, monotonia 4/sqrt(12), strain 400×monotonia; ausente e zero indefinidos",observed:JSON.stringify({a:m.acute,c:m.chronic,ratio:m.acwr,mono:m.monotony,strain:m.strain,missing:missing.acute,zero:zero.acwr}),assertions:[egR205Proof("Carga aguda",400,m.acute),egR205Proof("Crônica",400,m.chronic),egR205Proof("Razão",1,m.acwr),egR205Proof("Monotonia",true,Math.abs(m.monotony-4/Math.sqrt(12))<1e-9),egR205Proof("Strain",true,Math.abs(m.strain-1600/Math.sqrt(12))<1e-9),egR205Proof("Ausência",null,missing.acute),egR205Proof("Denominador zero",null,zero.acwr)]};
    }
  },
  {
    id:"r230-readiness-normalization",title:"R230 · Prontidão, direção das escalas e incompletude",module:"Treinamento",modes:["full","audit"],severity:"P2",executionType:"unitario",
    run:async()=>{
      const good={sleepQuality:10,disposition:10,fatigue:0,stress:0,soreness:0,motivation:10,recovery:10};
      const bad={sleepQuality:0,disposition:0,fatigue:10,stress:10,soreness:10,motivation:0,recovery:0};
      const values=[egPerfReadinessScore(good),egPerfReadinessScore(bad),egPerfReadinessScore({...good,soreness:null})];
      return {expected:"Extremos 10/0; incompleto null",observed:JSON.stringify(values),assertions:values.map((v,i)=>egR205Proof("Prontidão "+i,[10,0,null][i],v))};
    }
  },
  {
    id:"r230-performance-pdf",title:"R230 · Relatório de performance real em PDF, isolamento",module:"Relatórios e PDFs",modes:["full","audit"],severity:"P1",executionType:"integracao",timeoutMs:12000,
    run:async()=>{
      const data=egProGenerateDemoDataset("2026-12-24"),s=data.rows[0].student,z=data.stores;
      const m=egPerfMetrics(s.id,z.sessions,z.feedbacks,z.checkins,z.agenda,"2026-11-25","2026-12-24");
      const res=egProOpenPdfReport("performance",{student:s,metrics:m,cycles:z.cycles,diagnostic:true}),txt=new TextDecoder("latin1").decode(res.nativePdf.bytes);
      return {expected:"PDF binário 2–4 páginas, aluno correto, sem demais alunos",observed:res.pdfBytes+" bytes / "+res.pdfPages+" páginas",assertions:[egR205Proof("PDF binário",true,txt.startsWith("%PDF-")&&txt.trimEnd().endsWith("%%EOF")),egR205Proof("Páginas",true,res.pdfPages>=2&&res.pdfPages<=4),egR205Proof("Identidade",true,txt.includes(s.name)),egR205Proof("Sem terceiros",true,data.rows.slice(1).every(x=>!txt.includes(x.student.name))),egR205Proof("Cobertura fictícia",30,m.periodLoad.knownDays)]};
    }
  }
,
  {id:"r239-encrypted-backup",title:"R239 · Backup AES-GCM: roundtrip, senha incorreta e alteração rejeitados",module:"Armazenamento e Backup",modes:["quick","full","audit"],severity:"P1",executionType:"integracao",timeoutMs:15000,run:async()=>{
    const tmp="EgAuditCrypto_"+crypto.randomUUID();
    try{const plain=await egProExportBackup(tmp,{includeLegacy:false}),enc=await egProEncryptBackup(plain,"senha-sintetica-123"),round=await egProDecryptBackup(enc,"senha-sintetica-123");
      let wrong=false,tamper=false;try{await egProDecryptBackup(enc,"senha-incorreta");}catch{wrong=true;}
      const obj=JSON.parse(enc);obj.ciphertext=(obj.ciphertext[0]==="A"?"B":"A")+obj.ciphertext.slice(1);try{await egProDecryptBackup(obj,"senha-sintetica-123");}catch{tamper=true;}
      return {expected:"Bytes recuperados idênticos; senha e dados adulterados rejeitados",observed:"Roundtrip "+(round===plain)+"; senha inválida "+wrong+"; adulteração "+tamper,assertions:[egR205Proof("Roundtrip exato",true,round===plain),egR205Proof("Senha errada",true,wrong),egR205Proof("Adulteração",true,tamper)]};
    }finally{await new Promise(r=>{const q=indexedDB.deleteDatabase(tmp);q.onsuccess=q.onerror=q.onblocked=r;});}
  }},
  {id:"r239-edx-csv-prescription",title:"R239 · EDX, CSV e pirâmides: controles negativos",module:"Prescrição e Métodos",modes:["quick","full","audit"],severity:"P1",executionType:"integracao",timeoutMs:5000,run:async()=>{
    const edx={format:"evolugym-edx",schemaVersion:"1.0",sourceApp:"EvoluForce",assessment:{date:"2026-12-24",externalId:"qa",measures:{weightKg:82,bodyFatPct:null},units:{weightKg:"kg"}}};
    const n=await egProEdxPreview(edx),bad=egProValidateEdxPayload({...edx,assessment:{...edx.assessment,units:{weightKg:"lb"}}});
    const invalid=egProMethodErrors([{name:"QA",method:"piramide_cresc",sets:[{type:"trabalho",reps:"12"}]}]);
    const csv=egProCsv([["=1+1","@SUM(A1)",0,null]]);
    return {expected:"EDX válido sem inventar medida ausente; unidade errada e pirâmide incompleta rejeitadas; CSV seguro",observed:"EDX "+n.measures.weightKg+" kg; "+invalid.join(" "),assertions:[egR205Proof("Peso",82,n.measures.weightKg),egR205Proof("Ausente",false,"bodyFatPct" in n.measures),egR205Proof("Unidade incompatível",false,bad.ok),egR205Proof("Pirâmide incompleta rejeitada",true,invalid.length>0),egR205Proof("Injeção protegida",true,csv.includes("'=1+1")&&csv.includes("'@SUM(A1)")&&csv.includes(";0;"))]};
  }},
  {id:"r239-program-batch-duplicate",title:"R239 · Programa em lote e repetição protegida",module:"Programas",modes:["full","audit"],severity:"P1",executionType:"integracao",timeoutMs:8000,run:async()=>{
    const db="EgAuditPrograms_"+crypto.randomUUID(),p={id:"qa",name:"QA",version:1,days:[{id:"d",name:"A",exercises:[{id:"e",name:"Supino",block:"principal",sets:[{type:"trabalho",reps:"10",weightKg:0,rest:0}]}]}]},st=[{id:"a",name:"A"},{id:"b",name:"B"}];
    try{const first=await egProApplyProgramBatchAtomic(p,st,{},db);let blocked=false;try{await egProApplyProgramBatchAtomic(p,st,{},db);}catch(e){blocked=e.code==="EG_DUPLICATE_PROGRAM";}
      const rows=await egProGetAll("prescriptions",db,true);
      return {expected:"Duas fichas distintas; repetição bloqueada; nenhuma alteração",observed:rows.length+" registros; bloqueio="+blocked,assertions:[egR205Proof("Dois alunos",2,first.length),egR205Proof("IDs distintos",2,new Set(first.map(x=>x.id)).size),egR205Proof("Repetição rejeitada",true,blocked),egR205Proof("Nenhuma duplicação",2,rows.length)]};
    }finally{await new Promise(r=>{const q=indexedDB.deleteDatabase(db);q.onsuccess=q.onerror=q.onblocked=r;});}
  }}

];

async function egDiagExecuteSingleCheck(def, signal) {
  const t0 = performance.now();
  const base = {
    id: def.id,
    title: def.title || def.id,
    module: def.module || egDiagInferModule(def.id),
    severity: def.severity || "P1",
    executionType: def.executionType || "integracao",
    procedure: def.procedure || EG_R205_MANUAL_INSTRUCTIONS[def.id] || def.title || def.id,
    assertions: [], evidence: {source:"r184",assertionCount:0},
    expected: "",
    observed: "",
    status: "FAIL",
    failureKind: null,
    durationMs: 0,
    error: null,
    recommendation: ""
  };
  if (signal?.aborted) {
    return { ...base, status: "SKIPPED", observed: "Cancelado pelo usuário antes da execução." };
  }
  const timeoutMs = Number(def.timeoutMs) || 8000;
  let tid, abortListener;
  try {
    const timeoutPromise = new Promise((_, rej) => {
      tid = setTimeout(() => rej(Object.assign(new Error(`Timeout após ${timeoutMs}ms`), { isTimeout: true })), timeoutMs);
      if (signal) { abortListener = () => { clearTimeout(tid); rej(Object.assign(new Error("Cancelado"), { isCancel: true })); }; signal.addEventListener("abort", abortListener, { once: true }); }
    });
    const out = await Promise.race([Promise.resolve().then(() => def.run()), timeoutPromise]);
    const dur = Math.round(performance.now() - t0);
    // Regra R184: retorno nulo/indefinido JAMAIS vira PASS
    if (out === null || out === undefined) {
      return { ...base, status: "FAIL", failureKind: "contrato", durationMs: dur, observed: "Retorno nulo/indefinido", error: "Verificação retornou valor vazio (PASS automático proibido)." };
    }
    if (typeof out === "object" && out.status) {
      const allowed = ["PASS", "FAIL", "WARN", "BLOCKED", "MANUAL", "SKIPPED"];
      const st = allowed.includes(out.status) ? egDiagEvidenceStatus(out) : "FAIL";
      return {
        ...base,
        status: st,
        assertions: Array.isArray(out.assertions)?out.assertions:[], evidence:{source:"r184",assertionCount:out.assertions?.length||0},
        expected: String(out.expected || ""),
        observed: String(out.observed || out.detail || ""),
        durationMs: dur,
        error: st === "FAIL" ? egDiagSanitizeText(out.error || out.observed || "Falha de verificação") : null,
        recommendation: String(out.recommendation || "")
      };
    }
    if (typeof out === "object") {
      return {
        ...base,
        status: egDiagEvidenceStatus({ ...out, status: "PASS" }),
        assertions: Array.isArray(out.assertions)?out.assertions:[], evidence:{source:"r184",assertionCount:out.assertions?.length||0},
        expected: String(out.expected || "Conforme contrato"),
        observed: String(out.observed || out.detail || "Observação objetiva ausente"),
        durationMs: dur
      };
    }
    return { ...base, status: "FAIL", expected: "Resultado estruturado de verificação", observed: String(out), durationMs: dur, error: "Retorno escalar não constitui evidência." };
  } catch (err) {
    const dur = Math.round(performance.now() - t0);
    if (err?.isCancel || signal?.aborted) {
      return { ...base, status: "SKIPPED", durationMs: dur, observed: "Cancelado durante execução." };
    }
    return {
      ...base,
      status: "FAIL",
      failureKind: err?.isTimeout ? "infra_timeout" : "funcional_ou_excecao",
      durationMs: dur,
      observed: egDiagSafeException(err),
      error: egDiagSafeException(err)
    };
  } finally {
    clearTimeout(tid);
    if (signal && abortListener) signal.removeEventListener("abort", abortListener);
  }
}

// Estresse sintético sob demanda em banco descartável (100 / 1.000 / 10.000 / 50.000) com progresso e cancelamento
// Cenário de escala: alunos e fichas preservam identidade, sessões contêm séries reais.
// Todas as gravações, restaurações e exclusões ocorrem exclusivamente em bancos descartáveis.
async function egDiagRunSyntheticStress(targetCount = 1000, { onProgress, signal, students=50 } = {}) {
  const count=Math.max(100,Math.min(50000,Math.trunc(Number(targetCount)||1000)));
  const token=crypto.randomUUID(),tmpDb="EvoluGymProV2_Stress_"+token,dest=tmpDb+"_restore";
  const t0=performance.now(),studentCount=[50,100,250].includes(students)?students:50,batchSize=count>=10000?1000:250;
  let db,written=0,readCount=0,writeMs=0,readMs=0,searchMs=0,metricMs=0,exportMs=0,restoreMs=0,backupBytes=0;
  let volume=0,engineVolume=0,expectedVol=0,restoredCount=0,restoredEqual=false,distinct=0,isolated=false,profiles=0,prescriptions=0;
  let assertions=[],cancelled=false,rollbackRejected=false,rollbackPreserved=false;
  const assert=(name,expected,observed)=>assertions.push({tipo:"asserção",expressão:name,esperado:expected,observado:observed,resultado:expected===observed});
  const runTx=(stores,write)=>new Promise((ok,no)=>{const tx=db.transaction(stores,"readwrite");tx.oncomplete=()=>ok();tx.onabort=()=>no(tx.error||new Error("Transação sintética abortada."));try{write(tx);}catch(e){tx.abort();no(e);}});
  const cancel=()=>{if(signal?.aborted){cancelled=true;throw Object.assign(new Error("Cancelado"),{isCancel:true});}};
  const cleanup=async(name)=>{if(name!==tmpDb&&name!==dest)throw Error("Banco fora do cenário sintético.");await new Promise((ok,no)=>{const req=indexedDB.deleteDatabase(name),timer=setTimeout(()=>no(Error("Limpeza do estresse bloqueada")),15000);req.onsuccess=()=>{clearTimeout(timer);ok()};req.onerror=()=>{clearTimeout(timer);no(req.error)};req.onblocked=()=>{};});};
  const digest=async(value)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(value))))).map(x=>x.toString(16).padStart(2,"0")).join("");
  try{
    db=await egProOpenDB(tmpDb);cancel();
    await runTx(["student_meta","prescriptions"],tx=>{
      for(let i=0;i<studentCount;i++){
        const sid="stress-student-"+i,pid="stress-prescription-"+i;
        tx.objectStore("student_meta").put({id:sid,studentId:sid,fullName:"Aluno sintético",frequencyTarget:3,status:"ativo"});
        tx.objectStore("prescriptions").put({id:pid,studentId:sid,active:true,version:1,name:"Ficha sintética",days:[{id:"day-"+i,name:"Treino A",exercises:[{id:"ex-"+i,catalogId:"0025",name:"Supino reto",block:"principal",muscle:"Peitoral",method:"tradicional",sets:[{type:"trabalho",reps:"10",weightKg:30,rest:90,cadence:"2-0-2-0"}]}]}]});
      }
    });
    for(let offset=0;offset<count;offset+=batchSize){
      cancel();const end=Math.min(count,offset+batchSize);
      await runTx(["sessions"],tx=>{
        const st=tx.objectStore("sessions");
        for(let i=offset;i<end;i++){
          const j=i%studentCount,w=20+i%11,r=6+i%7,v=w*r;expectedVol+=v;
          st.add({id:"stress-session-"+i,studentId:"stress-student-"+j,prescriptionId:"stress-prescription-"+j,date:"2026-12-01",status:"completed",dayLabel:"A",totalSetsDone:2,totalWorkingSets:1,totalVolumeKg:v,totalVolumeAllKg:v+100,synthetic:true,exercises:[{id:"ex-"+j,catalogId:"0025",executedCatalogId:"0025",executedName:"Supino reto",block:"principal",muscle:"Peitoral",sets:[{type:"preparatoria",done:true,weightKg:10,reps:"10",volumeKg:100},{type:"trabalho",done:true,weightKg:w,reps:String(r),volumeKg:v}]}]});
        }
      });
      written=end;onProgress?.({written,total:count,pct:Math.round(written/count*100)});await new Promise(r=>setTimeout(r,0));
    }
    writeMs=Math.round(performance.now()-t0);db.close();db=null;cancel();
    const tRead=performance.now();const rows=await egProGetAll("sessions",tmpDb,true);
    readCount=rows.length;distinct=new Set(rows.map(x=>x.id)).size;volume=rows.reduce((a,x)=>a+x.totalVolumeKg,0);
    profiles=(await egProGetAll("student_meta",tmpDb,true)).length;prescriptions=(await egProGetAll("prescriptions",tmpDb,true)).length;readMs=Math.round(performance.now()-tRead);cancel();
    const tSearch=performance.now(),indexed=await egProGetByStudent("sessions","stress-student-0",tmpDb);
    isolated=indexed.length===Math.ceil(count/studentCount)&&indexed.every(x=>x.studentId==="stress-student-0"&&x.prescriptionId==="stress-prescription-0");searchMs=Math.round(performance.now()-tSearch);cancel();
    const tMetric=performance.now(),metric=egProComputeEvolutionMetrics(rows,{fromDate:"2026-12-01",toDate:"2026-12-01"});
    engineVolume=metric.totalStrengthVolKg;metricMs=Math.round(performance.now()-tMetric);cancel();
    const tExport=performance.now(),backup=await egProExportBackup(tmpDb,{includeLegacy:false});const parsed=JSON.parse(backup);backupBytes=new Blob([backup]).size;const origDigest=await digest(parsed.stores);exportMs=Math.round(performance.now()-tExport);cancel();
    const tRestore=performance.now();await egProImportBackup(backup,dest);const restored=JSON.parse(await egProExportBackup(dest,{includeLegacy:false}));
    restoredCount=restored.counts.sessions;restoredEqual=await digest(restored.stores)===origDigest;restoreMs=Math.round(performance.now()-tRestore);cancel();
    // Controle negativo: transação de restauração falha antes do commit e não altera o banco restaurado.
    try{await egProImportBackup(backup,dest,{injectFailureAt:"commit"});}catch{rollbackRejected=true;}
    const after=JSON.parse(await egProExportBackup(dest,{includeLegacy:false}));rollbackPreserved=await digest(after.stores)===origDigest;
    assert("Sessões escritas",count,written);assert("Sessões lidas após fechar e reabrir",count,readCount);assert("IDs únicos",count,distinct);
    assert("Alunos sintéticos",studentCount,profiles);assert("Fichas vinculadas",studentCount,prescriptions);assert("Volume por oráculo independente",expectedVol,volume);
    assert("Motor de evolução exclui séries preparatórias",expectedVol,engineVolume);assert("Sessões do motor",count,metric.sessionsCount);assert("Isolamento por índice do aluno",true,isolated);
    assert("Sessões restauradas",count,restoredCount);assert("Digest dos stores restaurados",true,restoredEqual);assert("Rollback negativo rejeitado",true,rollbackRejected);assert("Rollback preservou os stores",true,rollbackPreserved);
  }catch(e){if(e?.isCancel||signal?.aborted)cancelled=true;else throw e;}
  finally{try{db?.close();}catch{}await cleanup(tmpDb);await cleanup(dest);}
  const memMB=performance?.memory?.usedJSHeapSize?Math.round(performance.memory.usedJSHeapSize/1048576*10)/10:null;
  return {status:cancelled?"SKIPPED":assertions.length===13&&assertions.every(x=>x.resultado)?"PASS":"FAIL",targetCount:count,written,readCount,writeMs,readMs,searchMs,metricMs,exportMs,restoreMs,backupBytes,memMB,totalMs:Math.round(performance.now()-t0),cancelled,profiles,prescriptions,distinct,volume,expectedVol,engineVolume,restoredCount,restoredEqual,isolated,rollbackRejected,rollbackPreserved,assertions};
}

// Subconjunto leve do modo Rápido (inicialização, estrutura, catálogo, armazenamento e preferências)
const EG_DIAG_QUICK_CORE_IDS = new Set([
  "settings", "quarantine", "logging", "completion", "catalogue",
  "storage", "rest", "methods", "backup", "r101-core-bridge",
  "r102-units-roundtrip", "r113-fullwidth-layout", "r114-nine-modules",
  "r122-1rm-formulas", "r125-programs-seed", "r130-plate-calculator",
  "r132-adherence-dedup", "r156-full-flow-integrity"
]);

// Garante evidência concreta sanitizada (nunca retorna apenas "PASS" ou "OK")
function egDiagEvidenceStatus(raw) {
  const allowed = ["PASS", "FAIL", "WARN", "BLOCKED", "MANUAL", "SKIPPED"];
  const status = allowed.includes(raw?.status) ? raw.status : "FAIL";
  const observed = String(raw?.observed ?? raw?.detail ?? raw?.message ?? raw?.summary ?? "").trim().toLowerCase();
  if (status === "PASS" && ["", "pass", "ok", "true", "done", "sucesso", "aprovado"].includes(observed)) return "WARN";
  if (status === "PASS" && raw.assertions?.some(a=>a.tipo==="asserção" && a.resultado!==true)) return "FAIL";
  return status;
}

function egDiagFormatObserved(raw, mod, st, source, dur) {
  const candidate = egDiagSanitizeText(
    (raw && (raw.observed || raw.detail || raw.message || raw.summary)) || ""
  ).trim();
  const generic = new Set(["", "pass", "ok", "true", "done", "sucesso", "aprovado"]);
  if (candidate && !generic.has(candidate.toLowerCase())) {
    return candidate;
  }
  const title = egDiagSanitizeText((raw && (raw.title || raw.name || raw.id)) || "check");
  if (raw?.status === "PASS") {
    return `A verificação "${title}" não registrou observação objetiva; exige investigação.`;
  }
  if (st === "MANUAL") {
    return `Verificação "${title}" requer validação manual/física externa em ${mod} (origem=${source})`;
  }
  if (st === "SKIPPED") {
    return `Verificação "${title}" ignorada/adiada em ${mod} (origem=${source})`;
  }
  return `Status ${st} em "${title}" (${mod}, origem=${source}, ${dur} ms)`;
}

// Verifica evidência técnica de cache, sem declarar teste físico de reabertura offline.
async function egR205OfflineProbe(){
  const t=performance.now(),id="offline",expected="Service Worker ativo e os sete CORE_ASSETS (raiz, index, manifesto e ícones) no cache da própria origem";
  if(location.protocol==="file:" || !navigator.serviceWorker || !window.caches)return {id,status:"MANUAL",expected,detail:"HTML isolado ou API PWA indisponível; testar instalação e reabertura em HTTPS.",ms:Math.round(performance.now()-t)};
  try{
    const reg=await navigator.serviceWorker.getRegistration(),controlled=!!navigator.serviceWorker.controller,active=!!reg?.active;
    const urls=["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon.svg"];
    const found=[];
    if(reg?.scope)for(const path of urls){const url=new URL(path,reg.scope);if(url.origin===location.origin && (await caches.match(url.href))?.ok)found.push(path);}
    const assertions=[{tipo:"asserção",expressão:"Service Worker controlando a página",esperado:true,observado:controlled,resultado:controlled},{tipo:"asserção",expressão:"Registro ativo",esperado:true,observado:active,resultado:active},{tipo:"asserção",expressão:"Recursos PWA no cache",esperado:urls.length,observado:found.length,resultado:found.length===urls.length}];
    return {id,status:assertions.every(a=>a.resultado)?"PASS":"WARN",expected,detail:`Controle=${controlled}; ativo=${active}; cache=${found.length}/${urls.length}; ausentes=${urls.filter(x=>!found.includes(x)).join(",")||"nenhum"}; reabertura física continua MANUAL.`,assertions,ms:Math.round(performance.now()-t)};
  }catch(e){return {id,status:"BLOCKED",expected,detail:egDiagSafeException(e),ms:Math.round(performance.now()-t)};}
}

const EG_R205_MANUAL_INSTRUCTIONS = {
 "pro-physical-accessibility":"UX-06: no Android físico, navegar por toque/teclado, abrir teclado virtual e girar; verificar foco, contraste, leitura e acesso aos botões.",
 "pro-physical-responsive":"UX-06: no Android físico testar 320–412 px, retrato/paisagem e teclado aberto em cadastro e ficha; verificar conteúdo não cortado.",
 "pro-physical-media":"PDF-14: em modo avião gerar PDF nativo, salvar, abrir no leitor e compartilhar via Android; conferir páginas e dados.",
 "pro-external-csv":"Usar arquivos reais exportados de Strong/Hevy/FitNotes/OpenGym; pré-visualizar em base descartável e validar mapeamento e deduplicação. Casos documentados sintéticos são cobertos por pro-external-format.",
 "disk-device":"PDF-14/PWA-03: salvar backup em disco Android, fechar e reabrir arquivo, validar checksum e restaurar somente em base de teste, nunca substituir base real.",
 "device":"PWA-03/TRE-21/PDF-14: instalar PWA pelo Chrome Android, iniciar sessão sintética, bloquear tela durante descanso, retomar, gerar PDF e reabrir offline.",
 "r184-external-physical-scope-honest":"TRE-21/PDF-14/PWA-03/UX-06: executar checklist físico no aparelho; emulação não é prova física."
};
// Executor unificado da Central de Diagnóstico (preserva 105 legados + 28 Pro + R184 + R188 sem duplicar IDs)
async function egDiagRunSuite({ mode = "quick", moduleFilter = "all", onlyIds = null, onProgress, onResult, signal } = {}) {
  const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const startedAt = new Date().toISOString();
  const t0 = performance.now();
  const revision = typeof k !== "undefined" ? k : "0.1-R190";
  const byId = new Map();

  function emit(item) {
    byId.set(item.id, item);
    if (onResult) onResult(item);
  }

  // Executa o núcleo uma única vez; o runner histórico já inclui as verificações Pro.
  // Seleção limita as asserções legadas; verificações Pro dependentes mantêm o banco isolado.
  const eligible = raw => {
    if (!onlyIds && mode === "quick" && !EG_DIAG_QUICK_CORE_IDS.has(raw.id)) return false;
    if (moduleFilter !== "all" && egDiagInferModule(raw.id) !== moduleFilter) return false;
    if (onlyIds && !onlyIds.includes(raw.id)) return false;
    return true;
  };
  if (!signal?.aborted && typeof NTe === "function" && (!onlyIds || onlyIds.some(id => !id.startsWith("r184-") && !id.startsWith("r188-")))) {
    if (egR205DiagnosticSignal !== null) throw new Error("Outro diagnóstico está em andamento.");
    egR205DiagnosticSignal = signal || new AbortController().signal;
    egR205DiagnosticQuickOnly=mode==="quick"&&!onlyIds;
    egR205DiagnosticSelection = onlyIds ? new Set(onlyIds) : mode === "quick" ? EG_DIAG_QUICK_CORE_IDS : moduleFilter !== "all" ? new Set(E9.filter(([id])=>egDiagInferModule(id)===moduleFilter).map(([id])=>id)) : null;
    const accept = raw => {
      if(!eligible(raw) || byId.has(raw.id))return;
      const mod=egDiagInferModule(raw.id);
      const title=raw.title || raw.name || E9.find(x=>x[0]===raw.id)?.[1] || raw.id;
      const st=egDiagEvidenceStatus(raw);
      const source=raw.source || "core";
      const assertions=Array.isArray(raw.assertions)?raw.assertions:[];
      emit({id:raw.id,title,module:mod,severity:raw.severity||"P1",
        executionType:st==="MANUAL"?"manual_externo":source==="pro"?"pro_integracao":"nucleo",
        procedure:EG_R205_MANUAL_INSTRUCTIONS[raw.id] || raw.procedure || title,
        expected:raw.expected || (st==="MANUAL"?"Validação humana ou dispositivo físico":title),
        observed:egDiagFormatObserved(raw,mod,st,source,Number(raw.durationMs||raw.ms||0)),
        assertions,evidence:{source,assertionCount:raw.assertionCount||assertions.filter(a=>a.tipo==="asserção").length,traceCount:raw.traceCount||assertions.length},
        status:st,durationMs:Number(raw.durationMs||raw.ms||0),
        error:st==="FAIL"?egDiagSanitizeText(raw.code||raw.detail||"Falha em asserção"):null,
        recommendation:st==="FAIL"||st==="WARN"?"Reproduzir as condições individuais e investigar a divergência.":st==="MANUAL"?(EG_R205_MANUAL_INSTRUCTIONS[raw.id]||"Executar o procedimento físico indicado."):"",
        source});
    };
    try{
      const rows=await NTe({mode:mode==="quick"?"quick":mode==="audit"?"audit":"full",onResult:accept});
      if(Array.isArray(rows))for(const raw of rows)accept(raw);
    }catch(err){
      if(/^Limpeza de banco de diagnóstico bloqueada\.$|^Banco fora do escopo descartável\.$/.test(err?.message||""))console.warn("Diagnóstico: "+err.message);
      emit({id:"core-runner-error",title:"Execução do núcleo de diagnóstico",module:"Núcleo",severity:"P0",executionType:"infra",procedure:"Executar NTe",expected:"Execução sem exceção",observed:egDiagSafeException(err),status:"FAIL",durationMs:0,error:egDiagSafeException(err),source:"core"});
    }finally{egR205DiagnosticSignal=null;egR205DiagnosticSelection=null;egR205DiagnosticQuickOnly=false;}
  }

  // 3. Executa verificações R184 adicionais
  const r184List = EG_DIAG_R184_CHECKS.filter(c => {
    if (!onlyIds && !c.modes.includes(mode)) return false;
    if (moduleFilter !== "all" && c.module !== moduleFilter) return false;
    if (onlyIds && !onlyIds.includes(c.id)) return false;
    return true;
  });
  for (let i = 0; i < r184List.length; i++) {
    const def = r184List[i];
    if (onProgress) onProgress({ step: def.id, pct: Math.round(((i + 1) / Math.max(1, r184List.length)) * 100) });
    const res = await egDiagExecuteSingleCheck(def, signal);
    emit({ ...res, source: "r184" });
  }

  const checks = Array.from(byId.values());
  const counts = { PASS: 0, FAIL: 0, WARN: 0, BLOCKED: 0, MANUAL: 0, SKIPPED: 0 };
  for (const c of checks) counts[c.status] = (counts[c.status] || 0) + 1;

  const finishedAt = new Date().toISOString();
  const payload = {
    schema: "evolugym-diagnostic-v2",
    runId,
    revision,
    mode,
    moduleFilter,
    cancelled: Boolean(signal?.aborted),
    startedAt,
    finishedAt,
    durationMs: Math.round(performance.now() - t0),
    environment: {
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
      protocol: typeof location !== "undefined" ? location.protocol : "",
      online: typeof navigator !== "undefined" ? navigator.onLine : null,
      viewport: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : ""
    },
    counts,
    total: checks.length,
    checks,
    sanitizedErrorLogs: egDiagLoadErrorLogs()
  };
  egDiagSaveHistory({
    runId,
    revision,
    mode,
    startedAt,
    finishedAt,
    durationMs: payload.durationMs,
    counts,
    total: payload.total,
    cancelled: payload.cancelled
  });
  return payload;
}

function egDiagBuildMarkdown(report) {
  if (!report) return "# Diagnóstico EvoluGym\n\nNenhuma execução registrada.\n";
  const lines = [
    `# EvoluGym Professional — Relatório da Central de Diagnóstico`,
    ``,
    `- **Revisão:** ${report.revision}`,
    `- **Run ID:** ${report.runId}`,
    `- **Modo:** ${report.mode} (Filtro: ${report.moduleFilter || "all"})`,
    `- **Início:** ${report.startedAt}`,
    `- **Término:** ${report.finishedAt} (${report.durationMs} ms)`,
    `- **Cancelado:** ${report.cancelled ? "Sim" : "Não"}`,
    `- **Totais:** Total=${report.total} | PASS=${report.counts.PASS} | FAIL=${report.counts.FAIL} | WARN=${report.counts.WARN} | BLOCKED=${report.counts.BLOCKED} | MANUAL=${report.counts.MANUAL} | SKIPPED=${report.counts.SKIPPED}`,
    ``,
    `## Verificações Executadas`,
    ``,
    `| ID | Módulo | Severidade | Status | Duração (ms) | Observado |`,
    `|---|---|---|---|---:|---|`
  ];
  for (const c of report.checks || []) {
    lines.push(`| ${c.id} | ${c.module} | ${c.severity} | ${c.status} | ${c.durationMs || 0} | ${String(c.observed || "").replace(/\|/g, "/").replace(/\n/g, " ")} |`);
  }
  lines.push("", "## Evidências por verificação", "");
  for(const c of report.checks||[]){
    lines.push(`### ${c.id} — ${c.title}`,`Procedimento: ${c.procedure||c.title}`,`Esperado: ${c.expected||"não informado"}`,`Observado: ${c.observed||"não informado"}`,`Recomendação: ${c.recommendation||"—"}`);
    for(const a of c.assertions||[])lines.push(`- ${a.tipo||"asserção"}: ${a.expressão||""} | esperado=${JSON.stringify(a.esperado)} | observado=${JSON.stringify(a.observado)} | resultado=${a.resultado}`);
    lines.push("");
  }
  lines.push(``, `## Logs Sanitizados (${(report.sanitizedErrorLogs || []).length})`, ``);
  if (!(report.sanitizedErrorLogs || []).length) {
    lines.push(`Nenhum erro de runtime registrado.`);
  } else {
    for (const l of report.sanitizedErrorLogs) {
      lines.push(`- [${l.lastSeenAt}] (${l.source}, ${l.count}x) ${l.message}`);
    }
  }
  return lines.join("\n") + "\n";
}

function EgProDiagnosticCenter() {
  const nav = ut();
  const revision = typeof k !== "undefined" ? k : "0.1-R190";
  const [mode, setMode] = X9.useState("quick");
  const [moduleFilter, setModuleFilter] = X9.useState("all");
  const [statusFilter, setStatusFilter] = X9.useState("ALL");
  const [running, setRunning] = X9.useState(false);
  const [report, setReport] = X9.useState(null);
  const [liveChecks, setLiveChecks] = X9.useState([]);
  const [showDetails, setShowDetails] = X9.useState(false);
  const [history, setHistory] = X9.useState(() => egDiagLoadHistory());
  const [errorLogs, setErrorLogs] = X9.useState(() => egDiagLoadErrorLogs());
  const [stressSize, setStressSize] = X9.useState(1000);
  const [stressState, setStressState] = X9.useState(null);
  const [confirmClearHist, setConfirmClearHist] = X9.useState(false);
  const [msg, setMsg] = X9.useState("");
  const abortRef = X9.useRef(null);

  const modules = ["all", "Núcleo", "Alunos e Identidade", "Catálogo", "Prescrição e Métodos", "Programas", "Modo Aluno", "Treinamento", "Agenda e Aderência", "Evolução e Cálculos", "Relatórios e PDFs", "Configurações e UX", "Armazenamento e Backup", "PWA e Desempenho", "Motor de Diagnóstico"];

  async function startRun(overrideOpts = {}) {
    if (running) return;
    const ac = new AbortController();
    abortRef.current = ac;
    setRunning(true);
    setMsg("");
    setLiveChecks([]);
    try {
      const res = await egDiagRunSuite({
        mode: overrideOpts.mode || mode,
        moduleFilter: overrideOpts.moduleFilter || moduleFilter,
        onlyIds: overrideOpts.onlyIds || null,
        signal: ac.signal,
        onResult: item => setLiveChecks(prev => [...prev.filter(x => x.id !== item.id), item])
      });
      setReport(res);
      setHistory(egDiagLoadHistory());
      setErrorLogs(egDiagLoadErrorLogs());
      setMsg(res.cancelled ? "Execução cancelada com segurança. Itens pendentes não foram aprovados." : `Diagnóstico (${res.mode}) concluído em ${res.durationMs} ms.`);
    } catch (err) {
      setMsg(`Erro ao executar diagnóstico: ${egDiagSanitizeText(err?.message || err)}`);
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }

  function cancelRun() {
    if (abortRef.current) abortRef.current.abort();
  }

  async function runStress(requestedSize=stressSize,studentCount=50) {
    if(typeof requestedSize!=="number")requestedSize=stressSize;
    if (running) return;
    const ac = new AbortController();
    abortRef.current = ac;
    setRunning(true);
    setStressState({ written: 0, total: requestedSize, pct: 0, status: "RUNNING" });
    try {
      const res = await egDiagRunSyntheticStress(requestedSize, {students:studentCount,
        signal: ac.signal,
        onProgress: p => setStressState({ ...p, status: "RUNNING" })
      });
      setStressState(res);
      setMsg(res.cancelled ? "Estresse sintético cancelado e banco descartável limpo." : `Estresse ${res.targetCount} registros: ${res.status} (gravação ${res.writeMs}ms, leitura ${res.readMs}ms).`);
    } catch (err) {
      setStressState({ status: "FAIL", error: egDiagSanitizeText(err?.message || err) });
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }

  function downloadFile(content, filename, mime) {
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg(`Arquivo exportado: ${filename}`);
    } catch {
      setMsg("Não foi possível iniciar o download do arquivo.");
    }
  }

  const activeChecks = report ? report.checks : liveChecks;
  const counts = X9.useMemo(() => {
    const c = { PASS: 0, FAIL: 0, WARN: 0, BLOCKED: 0, MANUAL: 0, SKIPPED: 0 };
    for (const item of activeChecks) c[item.status] = (c[item.status] || 0) + 1;
    return c;
  }, [activeChecks]);

  const filteredChecks = activeChecks.filter(c => statusFilter === "ALL" ? true : c.status === statusFilter);
  const failedIds = activeChecks.filter(c => c.status === "FAIL").map(c => c.id);
  const prevRun = history.length >= 2 ? history[history.length - 2] : null;
  const lastRun = history.length >= 1 ? history[history.length - 1] : null;

  return Z9.jsxs("div", {
    id: "eg-main-content",
    className: "eg-pro-page",
    children: [
      Z9.jsxs("div", {
        className: "eg-pro-header",
        children: [
          Z9.jsxs("div", {
            children: [
              Z9.jsx("h1", { children: "Central de Diagnóstico" }),
              Z9.jsx("p", { children: `EvoluGym ${revision} · Verificações em bancos temporários descartáveis sem alterar dados reais.` })
            ]
          }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx("button", { type: "button", className: "eg-btn", disabled: running, onClick: () => nav("/settings"), children: "← Configurações" })
            ]
          })
        ]
      }),

      msg && Z9.jsx("div", { role: "status", className: "eg-card", style: { marginBottom: 14, padding: "10px 14px", fontWeight: 600 }, children: msg }),

      // Resumo e controles principais
      Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 16 },
        children: [
          Z9.jsxs("div", {
            className: "eg-grid-3",
            style: { marginBottom: 12 },
            children: [
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-diag-mode", children: "Modo de execução" }),
                  Z9.jsxs("select", {
                    id: "eg-diag-mode",
                    className: "eg-select",
                    value: mode,
                    disabled: running,
                    onChange: e => setMode(e.target.value),
                    children: [
                      Z9.jsx("option", { value: "quick", children: "Rápido (leve · inicialização e estrutura)" }),
                      Z9.jsx("option", { value: "full", children: "Completo (todos os módulos e contratos)" }),
                      Z9.jsx("option", { value: "audit", children: "Auditoria (completo + controles negativos)" })
                    ]
                  })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-diag-module", children: "Módulo" }),
                  Z9.jsx("select", {
                    id: "eg-diag-module",
                    className: "eg-select",
                    value: moduleFilter,
                    disabled: running,
                    onChange: e => setModuleFilter(e.target.value),
                    children: modules.map(m => Z9.jsx("option", { value: m, children: m === "all" ? "Todos os módulos" : m }, m))
                  })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-diag-status", children: "Filtrar status" }),
                  Z9.jsx("select", {
                    id: "eg-diag-status",
                    className: "eg-select",
                    value: statusFilter,
                    onChange: e => setStatusFilter(e.target.value),
                    children: ["ALL", "PASS", "FAIL", "WARN", "BLOCKED", "MANUAL", "SKIPPED"].map(st => Z9.jsx("option", { value: st, children: st === "ALL" ? "Todos os status" : st }, st))
                  })
                ]
              })
            ]
          }),

          Z9.jsxs("div", {
            className: "eg-pro-actions",
            style: { marginBottom: 14 },
            children: [
              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-primary", disabled: running, onClick: () => startRun(), children: running ? "Executando…" : "Executar diagnóstico" }),
              running && Z9.jsx("button", { type: "button", className: "eg-btn", onClick: cancelRun, children: "Cancelar" }),
              failedIds.length > 0 && !running && Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => startRun({ onlyIds: failedIds }), children: `Repetir falhas (${failedIds.length})` }),
              report && Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => downloadFile(JSON.stringify(report, null, 2), `EvoluGym-diagnostico-${report.revision}-${report.runId}.json`, "application/json"), children: "Exportar JSON" }),
              report && Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => downloadFile(egDiagBuildMarkdown(report), `EvoluGym-diagnostico-${report.revision}-${report.runId}.md`, "text/markdown"), children: "Exportar Markdown" }),
              Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => setShowDetails(v => !v), "aria-expanded": showDetails, children: showDetails ? "Ocultar detalhes técnicos" : "Detalhes técnicos" })
            ]
          }),

          // Contadores consolidados
          Z9.jsxs("div", {
            className: "eg-grid-3",
            children: [
              Z9.jsxs("div", { className: "eg-kpi", children: [Z9.jsx("span", { children: "PASS" }), Z9.jsx("strong", { style: { color: "var(--ok, #16a34a)" }, children: counts.PASS })] }),
              Z9.jsxs("div", { className: "eg-kpi", children: [Z9.jsx("span", { children: "FAIL" }), Z9.jsx("strong", { style: { color: "var(--err, #dc2626)" }, children: counts.FAIL })] }),
              Z9.jsxs("div", { className: "eg-kpi", children: [Z9.jsx("span", { children: "WARN / BLOCKED / MANUAL / SKIPPED" }), Z9.jsx("strong", { children: `${counts.WARN} / ${counts.BLOCKED} / ${counts.MANUAL} / ${counts.SKIPPED}` })] })
            ]
          }),

          Z9.jsx("p", {
            style: { marginTop: 10, marginBottom: 0, fontSize: "0.8rem", color: "var(--label-2)" },
            children: "Escopo honesto: testes de dispositivo físico (Android/iOS), instalação PWA em HTTPS, impressão física e auditoria visual multi-viewport requerem o runner externo ou verificação manual e nunca são marcados como PASS automaticamente aqui."
          })
        ]
      }),

      // Estresse sintético sob demanda (Modo Auditoria)
      mode === "audit" && Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 16 },
        children: [
          Z9.jsx("h2", { style: { marginTop: 0 }, children: "Estresse sintético sob demanda (banco descartável)" }),
          Z9.jsx("p", { style: { fontSize: "0.82rem", color: "var(--label-2)", marginTop: 0 }, children: "Aviso: volumes de 10.000 ou 50.000 registros podem levar vários segundos e consumir memória temporária. Pode ser cancelado a qualquer momento sem afetar dados reais." }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              ...[50,100,250].map(n=>Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:running,onClick:()=>runStress(n*12,n),children:`Estresse ${n} alunos`},"students-"+n)),
              [100, 1000, 10000, 50000].map(n => Z9.jsx("button", { type: "button", className: `eg-btn eg-btn-sm ${stressSize === n ? "eg-btn-primary" : ""}`, disabled: running, onClick: () => setStressSize(n), children: n.toLocaleString("pt-BR") }, n)),
              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", disabled: running, onClick: runStress, children: `Executar estresse (${stressSize.toLocaleString("pt-BR")})` }),
              running && Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: cancelRun, children: "Cancelar estresse" })
            ]
          }),
          stressState && Z9.jsx("p", {
            style: { marginTop: 10, marginBottom: 0, fontSize: "0.84rem" },
            children: stressState.status === "RUNNING"
              ? `Progresso: ${stressState.written}/${stressState.total} (${stressState.pct}%)…`
              : `Status: ${stressState.status} · Gravados: ${stressState.written || 0} · Lidos: ${stressState.readCount || 0} · Escrita: ${stressState.writeMs || 0}ms · Leitura: ${stressState.readMs || 0}ms · Busca: ${stressState.searchMs||0}ms · Cálculo: ${stressState.metricMs||0}ms · Backup: ${stressState.exportMs||0}ms · Restauração: ${stressState.restoreMs||0}ms${stressState.memMB != null ? ` · Heap: ${stressState.memMB} MB` : ""}`
          })
        ]
      }),

      // Lista de verificações
      filteredChecks.length > 0 && Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 16 },
        children: [
          Z9.jsx("h2", { style: { marginTop: 0 }, children: `Resultados (${filteredChecks.length})` }),
          Z9.jsx("div", {
            className: "eg-table-wrap",
            children: Z9.jsxs("table", {
              className: "eg-table",
              children: [
                Z9.jsx("thead", { children: Z9.jsxs("tr", { children: [Z9.jsx("th", { children: "ID" }), Z9.jsx("th", { children: "Módulo" }), Z9.jsx("th", { children: "Status" }), Z9.jsx("th", { children: "Duração" }), Z9.jsx("th", { children: "Observado" })] }) }),
                Z9.jsx("tbody", {
                  children: filteredChecks.map(c => Z9.jsxs("tr", {
                    children: [
                      Z9.jsx("td", { children: Z9.jsx("code", { children: c.id }) }),
                      Z9.jsx("td", { children: c.module }),
                      Z9.jsx("td", { children: Z9.jsx("span", { className: `eg-badge ${c.status === "PASS" ? "eg-badge-ok" : c.status === "FAIL" ? "eg-badge-danger" : "eg-badge-neutral"}`, children: c.status }) }),
                      Z9.jsx("td", { children: `${c.durationMs || 0}ms` }),
                      Z9.jsx("td", { children: c.observed || c.title })
                    ]
                  }, c.id))
                })
              ]
            })
          })
        ]
      }),

      // Painel expansível de detalhes técnicos: histórico + logs sanitizados
      showDetails && Z9.jsxs("div", {
        className: "eg-grid-2",
        children: [
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsxs("div", {
                className: "eg-card-head",
                children: [
                  Z9.jsx("h2", { children: `Histórico local (${history.length}/${EG_DIAG_MAX_HISTORY})` }),
                  history.length > 0 && !confirmClearHist && Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setConfirmClearHist(true), children: "Limpar histórico" })
                ]
              }),
              confirmClearHist && Z9.jsxs("div", {
                style: { marginBottom: 10, padding: 8, borderRadius: 8, background: "var(--bg-el)" },
                children: [
                  Z9.jsx("span", { style: { marginRight: 8, fontSize: "0.82rem" }, children: "Confirmar exclusão do histórico de diagnósticos?" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: () => { egDiagClearHistory(); setHistory([]); setConfirmClearHist(false); }, children: "Confirmar" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setConfirmClearHist(false), children: "Cancelar" })
                ]
              }),
              prevRun && lastRun && Z9.jsx("p", {
                style: { fontSize: "0.8rem", color: "var(--label-2)" },
                children: prevRun.revision === lastRun.revision
                  ? `Comparação (${lastRun.revision}): PASS ${prevRun.counts.PASS} → ${lastRun.counts.PASS} · FAIL ${prevRun.counts.FAIL} → ${lastRun.counts.FAIL}`
                  : `Alteração de revisão detectada: ${prevRun.revision} → ${lastRun.revision}`
              }),
              history.length === 0
                ? Z9.jsx("p", { style: { color: "var(--label-2)", fontSize: "0.84rem" }, children: "Nenhuma execução salva no histórico." })
                : Z9.jsx("ul", {
                    style: { listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6, fontSize: "0.8rem" },
                    children: [...history].reverse().map(h => Z9.jsx("li", {
                      style: { padding: 8, borderRadius: 8, background: "var(--bg-el)", border: "1px solid var(--sep-op)" },
                      children: `${h.revision} · ${h.mode} · PASS ${h.counts.PASS} / FAIL ${h.counts.FAIL} / MANUAL ${h.counts.MANUAL} · ${h.durationMs}ms${h.cancelled ? " (cancelado)" : ""}`
                    }, h.runId))
                  })
            ]
          }),
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: `Logs de erro sanitizados (${errorLogs.length})` }),
              errorLogs.length === 0
                ? Z9.jsx("p", { style: { color: "var(--label-2)", fontSize: "0.84rem" }, children: "Nenhum erro de runtime capturado." })
                : Z9.jsx("ul", {
                    style: { listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6, fontSize: "0.8rem" },
                    children: [...errorLogs].reverse().slice(0, 15).map(l => Z9.jsx("li", {
                      style: { padding: 8, borderRadius: 8, background: "var(--bg-el)", border: "1px solid var(--sep-op)" },
                      children: `[${l.source} · ${l.count}x] ${l.message}`
                    }, l.id))
                  })
            ]
          })
        ]
      })
    ]
  });
}

if (typeof window !== "undefined") {
  window.__egProDiag = {
    runSuite: egDiagRunSuite,
    executeSingleCheck: egDiagExecuteSingleCheck,
    runSyntheticStress: egDiagRunSyntheticStress,
    buildMarkdown: egDiagBuildMarkdown,
    sanitizeText: egDiagSanitizeText,
    recordError: egDiagRecordError,
    loadErrorLogs: egDiagLoadErrorLogs,
    loadHistory: egDiagLoadHistory,
    clearHistory: egDiagClearHistory,
    r184Checks: EG_DIAG_R184_CHECKS
  };
}

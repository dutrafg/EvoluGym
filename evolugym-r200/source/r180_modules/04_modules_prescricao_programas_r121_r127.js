/* ==========================================================================
   EvoluGym Professional 2.0 — Módulos R121–R124 (Construtor de Fichas 3.0)
   e R125–R127 (Biblioteca Central de Programas, Aplicação e Periodização)
   ========================================================================== */

const EG_PRO_BLOCKS = [
  ["aquecimento", "Aquecimento"],
  ["principal", "Principal"],
  ["complementares", "Complementares"],
  ["cardiovascular", "Cardiovascular"],
  ["finalizacao", "Finalização"]
];

const EG_PRO_SET_TYPES = [
  ["aquecimento", "Aquecimento"],
  ["preparatoria", "Preparatória"],
  ["trabalho", "Trabalho"],
  ["topset", "Top Set"],
  ["backoff", "Back-off"],
  ["complementar", "Complementar"],
  ["falha", "Falha prescrita"]
];

const EG_PRO_METHODS = [
  ["tradicional", "Tradicional"],
  ["piramide_cresc", "Pirâmide crescente"],
  ["piramide_decr", "Pirâmide decrescente"],
  ["dropset", "Drop set"],
  ["restpause", "Rest-pause"],
  ["cluster", "Cluster"],
  ["biset", "Bi-set"],
  ["triset", "Tri-set"],
  ["superset", "Superset"],
  ["circuito", "Circuito"],
  ["isometria", "Isometria"]
];

/** Campos comuns aos dois editores, sem inventar configuração para métodos legados. */
function egProMethodFields(ex, update) {
  const field=(label,value,patch,extra={})=>Z9.jsxs("label",{className:"eg-field",children:[label,Z9.jsx("input",{className:"eg-input",value:value??"",...extra,onChange:e=>update({[patch]:e.target.value})})]});
  if(EG_PRO_GROUP_METHODS.includes(ex.method))return Z9.jsxs(Z9.Fragment,{children:[
    field("Grupo do método",ex.groupId,"groupId",{maxLength:32,placeholder:"Ex.: A1"}),
    field("Intervalo entre exercícios (s)",ex.groupTransitionSec??0,"groupTransitionSec",{type:"number",min:0,max:900,step:1}),
    Z9.jsx("small",{className:"eg-muted",children:egProGroupId(ex)?"Use o mesmo grupo em exercícios consecutivos do mesmo método e com séries iguais. O último mantém seu descanso da série.":"Sem grupo: apenas séries comuns, não executa agrupamento."})]});
  if(EG_PRO_INTRA_METHODS.includes(ex.method))return Z9.jsxs(Z9.Fragment,{children:[
    field("Repetições por segmento",ex.segmentPlan,"segmentPlan",{maxLength:60,placeholder:"Ex.: 5+3+2"}),
    field("Intervalo intra-série (s)",ex.segmentRestSec,"segmentRestSec",{type:"number",min:1,max:300,step:1}),
    Z9.jsx("small",{className:"eg-muted",children:ex.segmentPlan?"O total planejado deve corresponder às repetições das séries de trabalho.":"Sem segmentos: apenas séries comuns; configure para usar o método."})]});
  return null;
}

const EG_PRO_QUICK_EXERCISES = [
  { name: "Agachamento livre com barra", muscle: "Quadríceps", equipment: "barbell", block: "principal", unilateral: false },
  { name: "Supino reto com barra", muscle: "Peitoral", equipment: "barbell", block: "principal", unilateral: false },
  { name: "Levantamento terra romeno", muscle: "Posterior de coxa", equipment: "barbell", block: "principal", unilateral: false },
  { name: "Remada curvada com barra", muscle: "Costas", equipment: "barbell", block: "principal", unilateral: false },
  { name: "Desenvolvimento com halteres", muscle: "Ombros", equipment: "dumbbell", block: "principal", unilateral: false },
  { name: "Afundo búlgaro com halteres", muscle: "Quadríceps", equipment: "dumbbell", block: "principal", unilateral: true },
  { name: "Remada unilateral com halter", muscle: "Costas", equipment: "dumbbell", block: "complementares", unilateral: true },
  { name: "Puxada frontal na polia", muscle: "Costas", equipment: "cable", block: "principal", unilateral: false },
  { name: "Elevação lateral com halteres", muscle: "Ombros", equipment: "dumbbell", block: "complementares", unilateral: false },
  { name: "Rosca direta com barra", muscle: "Bíceps", equipment: "barbell", block: "complementares", unilateral: false },
  { name: "Tríceps corda na polia", muscle: "Tríceps", equipment: "cable", block: "complementares", unilateral: false },
  { name: "Prancha isométrica", muscle: "Core", equipment: "bodyweight", block: "finalizacao", unilateral: false },
  { name: "Corrida em esteira (Cardio)", muscle: "Cardiovascular", equipment: "machine", block: "cardiovascular", unilateral: false },
  { name: "Mobilidade torácica e quadril", muscle: "Mobilidade", equipment: "bodyweight", block: "aquecimento", unilateral: false }
];

/** Configuração de novas séries; preparatórias conservadoras de força externa.
 * Não modificar nenhuma ficha existente. Modalidades especiais requerem preparação individual. */
function egProDefaultSeries(cfg={},base={},opts={}) {
  const count=opts.prepOnly?0:Math.max(1,Math.min(20,Number(cfg.sets)||3));
  const prep=opts.externalStrength?Math.max(0,Math.min(5,Number(cfg.warmupSets)||0)):0;
  const work={...base,type:"trabalho",rest:Number(cfg.rest??base.rest??90),cadence:opts.cardio?"":(cfg.cadence||base.cadence||"3-1-1-0")};
  if(!opts.cardio&&!opts.isometric)work.reps=String(cfg.reps||10);
  const warm=Array.from({length:prep},()=>({...work,type:"preparatoria",weightKg:Number(work.weightKg||0)*.5,...(work.weightLeftKg!=null?{weightLeftKg:Number(work.weightLeftKg)*.5}:{}),...(work.weightRightKg!=null?{weightRightKg:Number(work.weightRightKg)*.5}:{}),rir:null,rpe:null,notes:"Preparatória sugerida (50% da carga de trabalho) — ajustar se necessário."}));
  return [...warm,...Array.from({length:opts.singleCardio&&opts.cardio?1:count},()=>({...work}))];
}

function egProCreateEmptyPrescription(studentId = "") {
  const cfg = typeof W6 === "function" ? W6() : {};
  return {
    id: egProUid("ficha"),
    studentId,
    name: "Nova Ficha de Treino",
    active: true,
    version: 1,
    versions: [],
    startDate: egProLocalDateIso(),
    reviewDate: egProShiftCivilDate(egProLocalDateIso(), 42),
    notes: "",
    days: [
      {
        id: egProUid("day"),
        name: "Treino A",
        exercises: [
          {
            id: egProUid("ex"),
            name: "Supino reto com barra",
            block: "principal",
            muscle: "Peitoral",
            equipment: "barbell",
            unilateral: false,
            method: "tradicional",
            sets: egProDefaultSeries(cfg,{
              type: "trabalho",
              reps: String(cfg.reps || 10),
              weightKg: 40,
              pct1rm: "",
              rir: 2,
              rpe: 8,
              rest: cfg.rest ?? 90,
              cadence: "3-1-1-0",
              durationSec: 0,
              distanceKm: 0,
              speedKmh: 0,
              weightLeftKg: 20,
              weightRightKg: 20,
              notes: ""
            },{externalStrength:true})
          }
        ]
      }
    ]
  };
}

/**
 * R121–R124 — Construtor de Fichas 3.0 com Editor de Séries, Blocos, Validação,
 * Salvamento Automático de Rascunho, Histórico de Versões e Desfazer.
 */
/**
 * R177 — Seletor Unificado do Catálogo Canônico (532+ exercícios + personalizados)
 * Compartilhado entre Prescrição e Programas com busca sem acento, filtro de grupo
 * muscular e equipamento, favoritos, limpar filtros, contagem exata "Exibindo X de Y",
 * paginação acessível fora do scroll interno e criação explícita de personalizado.
 */
function EgProCatalogPicker({ context, customExs = [], multiSelect = false, onAddExercises, onAddCustomName }) {
  const [expanded,setExpanded]=X9.useState(false);
  const [query, setQuery] = X9.useState("");
  const [group, setGroup] = X9.useState("");
  const [equipment, setEquipment] = X9.useState("");
  const [movement,setMovement] = X9.useState("");
  const [favOnly, setFavOnly] = X9.useState(false);
  const [limit, setLimit] = X9.useState(30);
  const [selected, setSelected] = X9.useState([]);
  const [showCustomBox, setShowCustomBox] = X9.useState(false);
  const [customName, setCustomName] = X9.useState("");
  const [customMuscle, setCustomMuscle] = X9.useState("Geral");

  const res = X9.useMemo(
    () => egProCatalogService.search(query, { group, equipment, movement, favoritesOnly: favOnly, proCustoms: customExs, expanded }),
    [query, group, equipment, movement, favOnly, customExs, expanded]
  );
  const visible = res.items.slice(0, limit);
  const hasFilters = Boolean(query || group || equipment || movement || favOnly);

  function clearFilters() {
    setQuery("");
    setGroup("");
    setEquipment("");setMovement("");
    setFavOnly(false);
    setLimit(30);
  }

  function handleInsertSelected() {
    if (!selected.length) return;
    onAddExercises(selected);
    setSelected([]);
  }

  function handleSubmitCustom(e) {
    if (e && e.preventDefault) e.preventDefault();
    const nm = customName.trim();
    if (!nm) return;
    if (typeof onAddCustomName === "function") {
      onAddCustomName(nm, customMuscle || "Geral");
    } else {
      onAddExercises([{ id: null, name: nm, muscle: customMuscle || "Geral", equipment: "Outro", block: "principal" }]);
    }
    setCustomName("");
    setShowCustomBox(false);
  }

  return Z9.jsxs("div", {
    "data-eg-catalog-picker": context,
    children: [
      Z9.jsxs("div", {
        className: "eg-card-head",
        style: { marginBottom: 8 },
        children: [
          Z9.jsx("h2", { style: { fontSize: "0.95rem", margin: 0 }, children: `Catálogo (${res.catalogTotal})` }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              multiSelect && selected.length > 0 && Z9.jsx("button", {
                type: "button",
                className: "eg-btn eg-btn-sm eg-btn-primary",
                onClick: handleInsertSelected,
                children: `Inserir (${selected.length})`
              }),
              Z9.jsx("button", {
                type: "button",
                className: "eg-btn eg-btn-sm",
                onClick: () => setShowCustomBox(v => !v),
                "aria-expanded": showCustomBox,
                children: showCustomBox ? "Fechar personalizado" : "+ Novo personalizado"
              })
            ]
          })
        ]
      }),

      showCustomBox && Z9.jsxs("div", {
        style: { padding: 10, borderRadius: 10, border: "1px solid var(--acc-line)", background: "var(--bg-el)", marginBottom: 10, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" },
        children: [
          Z9.jsx("input", {
            className: "eg-input",
            style: { flex: 1, minWidth: 140, minHeight: 34 },
            "aria-label":"Nome do exercício personalizado",placeholder: "Nome do exercício personalizado…",
            value: customName,
            onChange: e => setCustomName(e.target.value)
          }),
          Z9.jsx("input", {
            className: "eg-input",
            style: { width: 120, minHeight: 34 },
            "aria-label":"Grupo muscular",placeholder: "Grupo muscular",
            value: customMuscle,
            onChange: e => setCustomMuscle(e.target.value)
          }),
          Z9.jsx("button", {
            type: "button",
            className: "eg-btn eg-btn-sm eg-btn-primary",
            disabled: !customName.trim(),
            onClick: handleSubmitCustom,
            children: "Adicionar ao dia"
          })
        ]
      }),

      Z9.jsx("input", {
        className: "eg-input",
        type: "search",
        "aria-label": `Buscar exercício no catálogo (${context})`,
        value: query,
        onChange: e => { setQuery(e.target.value); setLimit(30); },
        placeholder: `Buscar nos ${res.catalogTotal} exercícios (ex.: tríceps, pulley, corda)…`,
        style: { marginBottom: 8 }
      }),

      Z9.jsxs("div", {
        style: { display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" },
        children: [
          Z9.jsxs("select", {
            className: "eg-select",
            "aria-label": `Filtrar grupo muscular (${context})`,
            style: { flex: 1, minWidth: 120, minHeight: 36, fontSize: "0.8rem" },
            value: group,
            onChange: e => { setGroup(e.target.value); setLimit(30); },
            children: [
              Z9.jsx("option", { value: "", children: `Todos os grupos (${res.catalogTotal})` }),
              res.groups.map(g => Z9.jsx("option", { value: g, children: g }, g))
            ]
          }),
          Z9.jsxs("select", {
            className: "eg-select",
            "aria-label": `Filtrar equipamento (${context})`,
            style: { flex: 1, minWidth: 120, minHeight: 36, fontSize: "0.8rem" },
            value: equipment,
            onChange: e => { setEquipment(e.target.value); setLimit(30); },
            children: [
              Z9.jsx("option", { value: "", children: "Todos os equipamentos" }),
              res.equipmentList.map(eq => Z9.jsx("option", { value: eq, children: eq }, eq))
            ]
          }),
          Z9.jsx("select",{className:"eg-select","aria-label":`Padrão de movimento (${context})`,style:{flex:1,minWidth:120},value:movement,onChange:e=>{setMovement(e.target.value);setLimit(30);},children:[Z9.jsx("option",{value:"",children:"Todos os movimentos"}),...res.movementList.map(m=>Z9.jsx("option",{value:m,children:egProMovementLabel(m)},m))]}),
          Z9.jsx("button", {
            type: "button",
            className: `eg-btn eg-btn-sm ${favOnly ? "eg-btn-primary" : ""}`,
            onClick: () => { setFavOnly(v => !v); setLimit(30); },
            title: "Filtrar favoritos",
            children: favOnly ? "★ Fav." : "☆ Fav."
          }),
          hasFilters && Z9.jsx("button", {
            type: "button",
            className: "eg-btn eg-btn-sm",
            onClick: clearFilters,
            children: "Limpar filtros"
          })
        ]
      }),

      Z9.jsxs("label",{className:"eg-pro-actions",children:[Z9.jsx("input",{type:"checkbox",checked:expanded,onChange:e=>{setExpanded(e.target.checked);setLimit(30);}}),"Incluir catálogo ampliado (Trainer, sem mídias)"]}),
      Z9.jsx("div", {
        "data-eg-catalog-counter": context,
        style: { fontSize: "0.78rem", color: "var(--label-2)", marginBottom: 8 },
        children: `Exibindo ${visible.length} de ${res.total} (catálogo: ${res.catalogTotal})`
      }),

      Z9.jsxs("div", {
        style: { display: "flex", flexDirection: "column", gap: 6, maxHeight: context === "prescricao" ? 420 : 280, overflowY: "auto", paddingRight: 2 },
        children: [
          visible.length === 0 && Z9.jsx("div", { className: "eg-empty", style: { padding: 14 }, children: "Nenhum exercício encontrado para este filtro." }),
          visible.map(item => {
            const checked = multiSelect && selected.some(x => x.id === item.id);
            return Z9.jsxs("div", {
              "data-catalog-id": item.id,
              style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap:"wrap", padding: "7px 9px", borderRadius: 9, border: "1px solid var(--sep-op)", background: checked ? "var(--acc-soft)" : "var(--bg-el)" },
              children: [
                multiSelect
                  ? Z9.jsxs("label", {
                      style: { display: "flex", alignItems: "center", gap: 6, fontSize: "0.82rem", cursor: "pointer", flex: 1, minWidth: 0 },
                      children: [
                        Z9.jsx("input", {
                          type: "checkbox",
                          checked,
                          onChange: () => setSelected(prev => checked ? prev.filter(x => x.id !== item.id) : [...prev, item])
                        }),
                        Z9.jsxs("span", { style: { overflowWrap: "anywhere" }, children: [Z9.jsx("strong", { children: item.name }), " · ", item.muscle, item.equipment ? ` · ${item.equipment}` : ""] })
                      ]
                    })
                  : Z9.jsxs("div", {
                      style: { fontSize: "0.82rem", flex: 1, minWidth: 0, overflowWrap: "anywhere" },
                      children: [Z9.jsx("strong", { children: item.name }), " · ", item.muscle, item.equipment ? ` · ${item.equipment}` : ""]
                    }),
                Z9.jsx(EgR242Media,{item},item.id),
                Z9.jsx("button", {
                  type: "button",
                  className: "eg-btn eg-btn-sm",
                  onClick: () => onAddExercises([item]),
                  "aria-label": `Adicionar ${item.name}`,
                  children: "+"
                })
              ]
            }, item.id);
          })
        ]
      }),

      res.total > visible.length && Z9.jsxs("div", {
        style: { marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" },
        children: [
          Z9.jsx("button", {
            type: "button",
            className: "eg-btn eg-btn-sm",
            style: { flex: 1, justifyContent: "center" },
            onClick: () => setLimit(n => n + 30),
            children: `Carregar mais (+30 · ${res.total - visible.length} restantes)`
          }),
          Z9.jsx("button", {
            type: "button",
            className: "eg-btn eg-btn-sm",
            onClick: () => setLimit(expanded&&res.total>500?Math.min(res.total,limit+200):res.total),
            children: expanded&&res.total>500?"Carregar mais 200":`Mostrar todos (${res.total})`
          })
        ]
      })
    ]
  });
}

function EgPrescricaoModule() {
  const cfg = typeof W6 === "function" ? W6() : { weightUnit: "kg", distanceUnit: "km" };
  const wUnit = cfg.weightUnit === "lb" ? "lb" : "kg";
  const dUnit = cfg.distanceUnit === "mi" ? "mi" : "km";
  const nav = typeof ut === "function" ? ut() : (p => { window.location.hash = "#" + p; });

  function parseHashParams() {
    try {
      const qIdx = location.hash.indexOf("?");
      const sp = new URLSearchParams(qIdx >= 0 ? location.hash.slice(qIdx + 1) : "");
      return { student: sp.get("student") === "sem_aluno" ? "" : sp.get("student") || "", prescriptionId: sp.get("prescriptionId") || "", explicitStudent: sp.has("student") };
    } catch { return { student: "", prescriptionId: "" }; }
  }
  const initParams = X9.useMemo(() => parseHashParams(), []);

  const [students, setStudents] = X9.useState([]);
  const [selectedStudentId, setSelectedStudentId] = X9.useState(initParams.student || "");
  const [requestedPrescId, setRequestedPrescId] = X9.useState(initParams.prescriptionId || "");
  const [savedList, setSavedList] = X9.useState([]);
  const [customExs, setCustomExs] = X9.useState([]);
  const [doc, setDoc] = X9.useState(() => egProCreateEmptyPrescription(initParams.student || ""));
  const [persistedDoc, setPersistedDoc] = X9.useState(null);
  const [metaOpen,setMetaOpen]=X9.useState(true);
  X9.useEffect(()=>{setMetaOpen(!persistedDoc||window.innerWidth>=768);},[persistedDoc?.id,persistedDoc?.version]);
  const [isDirty, setIsDirty] = X9.useState(false);
  const [activeDayIdx, setActiveDayIdx] = X9.useState(0);
  const [clipboardSets, setClipboardSets] = X9.useState(null);
  const [replaceExerciseIdx,setReplaceExerciseIdx]=X9.useState(null);
  // A biblioteca é exibida sob demanda; o editor mantém a própria largura e seus dados.
  const [catalogOpen,setCatalogOpen]=X9.useState(false);
  const [summaryOpen,setSummaryOpen]=X9.useState(true);
  const catalogToggleRef=X9.useRef(null);
  function toggleCatalog(open) {
    setCatalogOpen(open);
    if (!open) { setReplaceExerciseIdx(null); requestAnimationFrame(()=>catalogToggleRef.current?.focus()); }
  }
  const [undoStack, setUndoStack] = X9.useState([]);
  const [draftBanner, setDraftBanner] = X9.useState(false);
  const [statusMsg, setStatusMsg] = X9.useState("");
  const [statusKind, setStatusKind] = X9.useState("ok");
  const [compareVersionIdx, setCompareVersionIdx] = X9.useState(-1);
  const [cancelModal, setCancelModal] = X9.useState(false);
  const [pendingStudentSwitch, setPendingStudentSwitch] = X9.useState(null);
  const [loadedFor, setLoadedFor] = X9.useState(null);
  const [routeEpoch, setRouteEpoch] = X9.useState(0);
  const [saving, setSaving] = X9.useState(false);
  const savingRef = X9.useRef(false);
  const requestRef = X9.useRef(0);
  const pendingCopyRef = X9.useRef(null);
  const ready = loadedFor === (selectedStudentId || "sem_aluno");

  function getDraftKey(stuId) {
    return EG_PRO_DRAFT_PREFIX + (stuId || "sem_aluno");
  }

  const [draftSync,setDraftSync]=X9.useState("idle");
  const draftSeq=X9.useRef(0);
  function draftWrite(key,raw){
    const seq=++draftSeq.current;
    const show=state=>queueMicrotask(()=>{if(draftSeq.current===seq)setDraftSync(state);});
    show("pending");
    let task;
    try{task=egProQueuePrescriptionDraft(key,raw);}catch(e){task=Promise.reject(e);}
    return task.then(v=>{show(raw===null?"idle":"saved");return v;},e=>{
      show("error");setStatusKind("danger");setStatusMsg("Rascunho não confirmado no disco. "+(e.message||e));throw e;
    });
  }
  X9.useEffect(()=>{
    if(!isDirty || !["pending","error"].includes(draftSync))return;
    const warn=e=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",warn);
    return()=>window.removeEventListener("beforeunload",warn);
  },[isDirty,draftSync]);
  // A entrada por perfil mantém o aluno indicado, sem bloquear a troca por
  // outros alunos do mesmo escopo. Se acesso direto a demo, usa a coorte demo.
  X9.useEffect(()=>{
    let live=true;
    const read=async()=>{
      try{
        const member=selectedStudentId?await egProScopeContext("all",selectedStudentId):null;
        let scope=egProDataScope;
        if(member?.all.length&&scope!=="all"){
          const isDemo=egProIsDemoStudent(selectedStudentId,member.metaMap.get(String(selectedStudentId)));
          scope=isDemo?"demo":"real";
        }
        const context=await egProScopeContext(scope);
        if(live){setStudents(context.active);if(!selectedStudentId&&context.active[0]&&!initParams.prescriptionId&&!initParams.explicitStudent)setSelectedStudentId(context.active[0].id);}
      }catch{}
    };
    read();window.addEventListener("eg-pro-scope",read);const off=egProOnSync(read);
    return()=>{live=false;off();window.removeEventListener("eg-pro-scope",read);};
  },[selectedStudentId]);
  X9.useEffect(()=>{egProGetAll("custom_exercises").then(setCustomExs).catch(()=>{});},[]);
  // Mudanças de query da mesma rota também devem carregar o ID exato.
  X9.useEffect(() => {
    const onHash = () => {
      if (!/^#\/prescricao(?:\?|$)/.test(location.hash)) return;
      const params = parseHashParams();
      setLoadedFor(null); setStatusMsg(""); setRequestedPrescId(params.prescriptionId);
      setSelectedStudentId(params.student || ""); setRouteEpoch(v => v + 1);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function loadStudentPrescriptions(stuId, targetPrescId = "") {
    const keyStu = stuId || "sem_aluno";
    const token = ++requestRef.current;
    setLoadedFor(null);
    egProGetByStudent("prescriptions", keyStu).then(list => {
      if (token !== requestRef.current) return;
      setSavedList(list);
      const rawDraft = localStorage.getItem(getDraftKey(keyStu));
      setDraftBanner(Boolean(rawDraft));
      let chosen = null;
      if (targetPrescId) {
        chosen = list.find(x => x.id === targetPrescId) || null;
      }
      if (!chosen && !targetPrescId && list.length > 0) {
        chosen = list.find(x => x.active) || list[0];
      }
      const pending = pendingCopyRef.current;
      if (pending && pending.studentId === keyStu) {
        pendingCopyRef.current = null; setDoc(pending); setPersistedDoc(null); setIsDirty(true);
        setDraftBanner(false); setUndoStack([]); setActiveDayIdx(0); setLoadedFor(keyStu); return;
      }
      if (targetPrescId && !chosen) { setStatusKind("danger"); setStatusMsg("A ficha indicada não pertence ao aluno ou não existe. Nenhuma outra ficha será usada."); }
      if (chosen) {
        const clone = egProNormalizeTrainingRecord(JSON.parse(JSON.stringify(chosen)));
        if (clone.egSchemaIssues?.length) { setStatusKind("error"); setStatusMsg("Ficha com estrutura incompatível. O registro original foi preservado; revise o backup antes de editar."); }
        setDoc(clone);
        setPersistedDoc(JSON.parse(JSON.stringify(chosen)));
      } else {
        const empty = egProCreateEmptyPrescription(stuId || "");
        setDoc(empty);
        setPersistedDoc(null);
      }
      setIsDirty(false);
      setUndoStack([]);
      setActiveDayIdx(0); setLoadedFor(keyStu);
    }).catch(err => { if (token === requestRef.current) { setStatusKind("danger"); setStatusMsg("Falha ao carregar ficha: " + (err?.message || err)); } });
  }

  X9.useEffect(() => {
    loadStudentPrescriptions(selectedStudentId, requestedPrescId);
    if (requestedPrescId) setRequestedPrescId("");
  }, [selectedStudentId, routeEpoch]);

  // R124/R178 — Salvamento automático de rascunho + marcação dirty
  function updateDoc(updater, saveUndo = false) {
    if (!ready || savingRef.current) return;
    if(draftBanner){setStatusKind("danger");setStatusMsg("Recupere ou descarte o rascunho existente antes de editar.");return;}
    setDoc(prev => {
      if (saveUndo) setUndoStack(u => [...u.slice(-9), JSON.parse(JSON.stringify(prev))]);
      const next = typeof updater === "function" ? updater(prev) : updater;
      try {
        draftWrite(getDraftKey(selectedStudentId), JSON.stringify({ ...next, studentId: selectedStudentId || "sem_aluno", draftSavedAt: new Date().toISOString(),draftBaseUpdatedAt:persistedDoc?.id===next.id?persistedDoc.updatedAt:null,draftBaseVersion:persistedDoc?.id===next.id?persistedDoc.version:null })).catch(()=>{});
      } catch {}
      return next;
    });
    setIsDirty(true);
  }

  function recoverDraft() {
    if (!ready || savingRef.current) return;
    try {
      const parsed = JSON.parse(localStorage.getItem(getDraftKey(selectedStudentId)) || "null");
      if (parsed) {
        if ((parsed.studentId || "sem_aluno") !== (selectedStudentId || "sem_aluno")) { setStatusKind("danger"); setStatusMsg("Rascunho de outro aluno bloqueado."); return; }
        const normalized = egProNormalizeTrainingRecord(parsed);
        if (normalized.egSchemaIssues?.length) { setStatusKind("error"); setStatusMsg("Rascunho incompatível; original preservado."); return; }
        const existing=savedList.find(x=>x.id===normalized.id)||null;
        if(existing && ((parsed.draftBaseVersion!=null && Number(parsed.draftBaseVersion)!==Number(existing.version)) ||
          (parsed.draftBaseUpdatedAt && parsed.draftBaseUpdatedAt!==existing.updatedAt) ||
          (parsed.draftBaseVersion==null && Number(normalized.version||1)!==Number(existing.version||1)))){
          setStatusKind("danger");setStatusMsg("O rascunho pertence a uma versão anterior; não sobrescreva a ficha atual. Exporte um backup antes de descartar.");return;
        }
        setPersistedDoc(existing?JSON.parse(JSON.stringify(existing)):null);
        setActiveDayIdx(0);setUndoStack([]);
        setDoc(normalized);
        setDraftBanner(false);
        setIsDirty(true);
        setDraftSync("saved");
        setStatusKind("ok");
        setStatusMsg("Rascunho recuperado com sucesso.");
      }
    } catch {}
  }

  async function discardDraft(restorePersisted = false) {
    try{await draftWrite(getDraftKey(selectedStudentId),null);}catch{return;}
    setDraftBanner(false);
    if (restorePersisted) {
      if (persistedDoc) {
        setDoc(JSON.parse(JSON.stringify(persistedDoc)));
        setStatusKind("ok");
        setStatusMsg(`Alterações descartadas. Ficha "${persistedDoc.name}" restaurada para a última versão salva.`);
      } else {
        setDoc(egProCreateEmptyPrescription(selectedStudentId || ""));
        setStatusKind("ok");
        setStatusMsg("Rascunho descartado.");
      }
      setIsDirty(false);
      setUndoStack([]);
    }
  }

  // R178 — Desfazer sincronizado com o rascunho salvo em localStorage
  function handleUndo() {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack(u => u.slice(0, -1));
    setDoc(prev);
    try {
      draftWrite(getDraftKey(selectedStudentId), JSON.stringify({ ...prev, studentId: selectedStudentId || "sem_aluno", draftSavedAt: new Date().toISOString() })).catch(()=>{});
    } catch {}
    setStatusKind("ok");
    setStatusMsg("Última alteração desfeita e rascunho sincronizado.");
  }

  function navigateBackAfterCancel() {
    if (selectedStudentId && selectedStudentId !== "sem_aluno") {
      nav(`/personal-local/${encodeURIComponent(selectedStudentId)}`);
    } else {
      nav("/personal-local");
    }
  }

  // R178 — Cancelamento explícito de criação/edição
  function requestCancelPrescription() {
    if (!isDirty) {
      navigateBackAfterCancel();
      return;
    }
    setCancelModal(true);
  }

  async function confirmDiscardAndExit() {
    try{await draftWrite(getDraftKey(selectedStudentId),null);}catch{return;}
    setDraftBanner(false);
    setCancelModal(false);
    if (persistedDoc) {
      setDoc(JSON.parse(JSON.stringify(persistedDoc)));
    } else {
      setDoc(egProCreateEmptyPrescription(selectedStudentId || ""));
    }
    setIsDirty(false);
    setUndoStack([]);
    navigateBackAfterCancel();
  }

  async function confirmRestoreOnly() {
    setCancelModal(false);
    await discardDraft(true);
  }

  async function confirmKeepDraftAndExit() {
    try{await egProPrescriptionDraftChain;}catch{return;}
    setCancelModal(false);
    navigateBackAfterCancel();
  }

  // R178 — Troca segura de aluno durante edição (nunca sobrescreve doc silenciosamente)
  function handleSelectStudentChange(nextId) {
    if (nextId === selectedStudentId || savingRef.current) return;
    if (isDirty) {
      setPendingStudentSwitch(nextId);
      return;
    }
    setSelectedStudentId(nextId);
  }

  async function confirmStudentSwitch(mode) {
    const nextId = pendingStudentSwitch;
    setPendingStudentSwitch(null);
    if (nextId == null) return;
    if (mode === "discard") {
      try{await draftWrite(getDraftKey(selectedStudentId),null);}catch{return;}
      setIsDirty(false);
      setUndoStack([]);
      setSelectedStudentId(nextId);
    } else if (mode === "link_current") {
      // Copia em vez de reatribuir a ficha original; não sobrescrever rascunho de destino.
      const target = nextId || "sem_aluno";
      if (localStorage.getItem(getDraftKey(target))) { setStatusKind("danger"); setStatusMsg("O aluno escolhido já possui rascunho. Recupere ou descarte no contexto dele antes de copiar."); return; }
      const copy = { ...JSON.parse(JSON.stringify(doc)), id: egProUid("ficha"), studentId: target, version: 1, versions: [], active: true,
        days: doc.days.map(d => ({ ...JSON.parse(JSON.stringify(d)), id: egProUid("day"), exercises: d.exercises.map(ex => ({ ...JSON.parse(JSON.stringify(ex)), id: egProUid("ex") })) })) };
      try{await draftWrite(getDraftKey(target),JSON.stringify(copy));}catch{return;}
      pendingCopyRef.current = copy;
      setLoadedFor(null); setSelectedStudentId(nextId);
      setStatusKind("ok");
      setStatusMsg("Cópia independente preparada. A ficha e o rascunho do aluno original permanecem intactos.");
    }
  }

  async function startNewPrescription() {
    if (!ready || savingRef.current) return;
    if ((isDirty||draftBanner) && !window.confirm("Descartar as alterações não salvas e iniciar outra ficha?")) return;
    if (isDirty||draftBanner) try{await draftWrite(getDraftKey(selectedStudentId),null);}catch{return;}
    setDraftBanner(false);
    const empty = egProCreateEmptyPrescription(selectedStudentId || "");
    setDoc(empty);
    setPersistedDoc(null);
    setIsDirty(false);
    setUndoStack([]);
    setActiveDayIdx(0);
    setStatusKind("ok");
    setStatusMsg("Nova ficha em branco iniciada.");
  }

  const currentDay = doc.days[activeDayIdx] || doc.days[0];
  const analysis = egProAnalyzePrescription(doc);

  function addExercisesToDay(items) {
    if (!items.length || !currentDay) return;
    if(replaceExerciseIdx!==null){
      const item=items[0],old=currentDay.exercises[replaceExerciseIdx];
      const sem=egProExerciseSemantics(item),prev=egProExerciseSemantics(old||{});
      const cardio=item.block==="cardiovascular"||egProNormText(item.muscle).includes("cardio");
      if(!old||!item.id||cardio!==(old.block==="cardiovascular")||Boolean(item.unilateral)!==Boolean(old.unilateral)||sem.isometric!==prev.isometric||sem.assisted!==prev.assisted||sem.bodyweight!==prev.bodyweight){setStatusKind("danger");setStatusMsg("Escolha exercício equivalente em modalidade e lateralidade para conservar a prescrição.");return;}
      updateExercise(replaceExerciseIdx,{catalogId:item.id,name:item.name,muscle:item.muscle,secondaryMuscles:item.secondaryMuscles||[],equipment:item.equipment,movement:item.movement||"",...sem});
      toggleCatalog(false);setStatusMsg("Exercício substituído; séries preservadas.");return;
    }
    updateDoc(prev => {
      const days = prev.days.map((d, idx) => idx !== activeDayIdx ? d : {
        ...d,
        exercises: [
          ...d.exercises,
          ...items.map(item => {
            const isCardio = item.block === "cardiovascular" || egProNormText(item.muscle || "").includes("cardio");
            return {
              id: egProUid("ex"),
              catalogId: item.id || null,
              name: item.name,
              block: isCardio ? "cardiovascular" : (item.block || "principal"),
              muscle: item.muscle || "Geral",secondaryMuscles:item.secondaryMuscles||[],
              equipment: item.equipment || "Outro",
              unilateral: Boolean(item.unilateral),
              ...egProExerciseSemantics(item), movement: item.movement || "",
              method: item.isometric ? "isometria" : "tradicional",
              sets:egProDefaultSeries(cfg,{
                type: "trabalho",
                reps: isCardio || item.isometric ? "" : String(cfg.reps || 10),
                weightKg: isCardio || item.bodyweight ? 0 : 20,
                pct1rm: "",
                rir: 2,
                rpe: 8,
                rest: cfg.rest ?? 90,
                cadence: isCardio ? "" : "3-1-1-0",
                durationSec: isCardio ? 1200 : item.isometric ? 30 : 0,
                distanceKm: isCardio ? 3 : 0,
                speedKmh: isCardio ? 9 : 0,
                weightLeftKg: item.bodyweight ? 0 : 10,
                weightRightKg: item.bodyweight ? 0 : 10,
                notes: ""
              },{cardio:isCardio,isometric:item.isometric,externalStrength:!isCardio&&!item.isometric&&!item.bodyweight&&!item.assisted})
            };
          })
        ]
      });
      return { ...prev, days };
    }, true);
  }

  function moveExercise(exIdx, dir) {
    updateDoc(prev => {
      const days = prev.days.map((d, idx) => {
        if (idx !== activeDayIdx) return d;
        const arr = [...d.exercises];
        const target = exIdx + dir;
        if (target < 0 || target >= arr.length) return d;
        [arr[exIdx], arr[target]] = [arr[target], arr[exIdx]];
        return { ...d, exercises: arr };
      });
      return { ...prev, days };
    }, true);
  }

  function removeExercise(exIdx) {
    updateDoc(prev => ({
      ...prev,
      days: prev.days.map((d, idx) => idx !== activeDayIdx ? d : { ...d, exercises: d.exercises.filter((_, i) => i !== exIdx) })
    }), true);
  }

  function duplicateExercise(exIdx) {
    updateDoc(prev => ({
      ...prev,
      days: prev.days.map((d, idx) => {
        if (idx !== activeDayIdx) return d;
        const copy = JSON.parse(JSON.stringify(d.exercises[exIdx]));
        copy.id = egProUid("ex");
        const arr = [...d.exercises];
        arr.splice(exIdx + 1, 0, copy);
        return { ...d, exercises: arr };
      })
    }), true);
  }

  function updateExercise(exIdx, patch) {
    updateDoc(prev => ({
      ...prev,
      days: prev.days.map((d, idx) => idx !== activeDayIdx ? d : {
        ...d,
        exercises: d.exercises.map((ex, i) => i === exIdx ? { ...ex, ...patch } : ex)
      })
    }), true);
  }

  function updateSet(exIdx, setIdx, patch) {
    updateDoc(prev => ({
      ...prev,
      days: prev.days.map((d, idx) => idx !== activeDayIdx ? d : {
        ...d,
        exercises: d.exercises.map((ex, i) => i !== exIdx ? ex : {
          ...ex,
          sets: ex.sets.map((s, si) => si === setIdx ? { ...s, ...patch } : s)
        })
      })
    }));
  }

  function batchApplyRest(exIdx, restSec) {
    updateDoc(prev => ({
      ...prev,
      days: prev.days.map((d, idx) => idx !== activeDayIdx ? d : {
        ...d,
        exercises: d.exercises.map((ex, i) => i !== exIdx ? ex : {
          ...ex,
          sets: ex.sets.map(s => ({ ...s, rest: Number(restSec) }))
        })
      })
    }), true);
  }

  async function savePrescription(asNewVersion = false) {
    if(draftBanner){setStatusKind("danger");setStatusMsg("Recupere ou descarte o rascunho antes de salvar.");return;}
    if (!analysis.valid) {
      setMetaOpen(true);
      setStatusKind("danger");
      setStatusMsg(`Corrija os erros antes de salvar: ${analysis.errors.join(" ")}`);
      return;
    }
    const stuId = selectedStudentId || "sem_aluno";
    if (!ready || savingRef.current || (doc.studentId || "sem_aluno") !== stuId) { setStatusKind("danger"); setStatusMsg("Aguarde o contexto correto antes de salvar."); return; }
    savingRef.current = true; setSaving(true);
    try {
      let record = { ...doc, studentId: stuId };
      delete record.draftSavedAt;delete record.draftBaseUpdatedAt;delete record.draftBaseVersion;
      const previous = persistedDoc && persistedDoc.id === doc.id ? persistedDoc : null;
      const changed = previous && ["name", "startDate", "reviewDate", "notes", "days", "active"].some(field => JSON.stringify(doc[field]) !== JSON.stringify(previous[field]));
      if (previous && (asNewVersion || changed)) {
        const snapshot = { version: previous.version || 1, savedAt: previous.updatedAt || new Date().toISOString(), name: previous.name, days: JSON.parse(JSON.stringify(previous.days)) };
        record.version = (previous.version || 1) + 1;
        record.versions = [...(previous.versions || []), snapshot];
      }
      const saved = await egProSavePrescriptionAtomic(record, previous, EG_PRO_DB_NAME, getDraftKey(stuId));
      localStorage.removeItem(getDraftKey(stuId));
      setDraftBanner(false); setDoc(saved); setPersistedDoc(JSON.parse(JSON.stringify(saved))); setIsDirty(false);
      history.replaceState(history.state,"",`#/prescricao?student=${encodeURIComponent(stuId)}&prescriptionId=${encodeURIComponent(saved.id)}`);
      if (typeof egProNotifySync === "function") egProNotifySync("prescriptions");
      const list = await egProGetByStudent("prescriptions", stuId);
      setSavedList(list); setStatusKind("ok");
      setStatusMsg(stuId === "sem_aluno" ? `Modelo "${saved.name}" (v${saved.version}) salvo sem aluno vinculado. Selecione um aluno para associá-lo.` : `Ficha "${saved.name}" (v${saved.version}) salva neste aparelho com sucesso.`);
    } catch (err) { setStatusKind("danger"); setStatusMsg("Ficha não salva; seus dados anteriores estão preservados. " + (err?.message || err)); }
    finally { savingRef.current = false; setSaving(false); }
  }

  return Z9.jsxs("main", {
    id: "eg-main-content",
    className: "eg-pro-page eg-prescricao-page",
    children: [
      Z9.jsxs("div", {
        className: "eg-pro-header",
        children: [
          Z9.jsxs("div", {
            children: [
              Z9.jsx("h1", { children: "Prescrição" }),
              Z9.jsx("p", { "aria-live":"polite", children: isDirty ? (draftSync==="pending"?"Gravando rascunho… aguarde antes de fechar.":draftSync==="saved"?"Rascunho salvo no aparelho · Ficha ainda não salva.":draftSync==="error"?"Rascunho não confirmado · Não feche antes de salvar.":"Alterações não salvas em edição · Rascunho local ativo.") : "Monte e edite a ficha de treinamento do aluno." })
            ]
          }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx("button", { type: "button", className: "eg-btn", onClick: requestCancelPrescription, children: "← Cancelar / Voltar" }),
              Z9.jsx("button", { type: "button", className: "eg-btn", disabled: !undoStack.length, onClick: handleUndo, children: `↶ Desfazer (${undoStack.length})` }),
              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-primary", disabled: !ready || saving, onClick: () => savePrescription(false), children: "Salvar ficha" }),
              Z9.jsxs("details",{className:"eg-presc-more-actions",children:[
                Z9.jsx("summary",{className:"eg-btn",children:"Mais ações"}),
                Z9.jsxs("div",{className:"eg-pro-actions eg-presc-secondary",children:[
                  Z9.jsx("button", { type: "button", className: "eg-btn", onClick: startNewPrescription, children: "+ Nova ficha" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn", disabled: !ready || saving, onClick: () => savePrescription(true), children: "Salvar nova versão" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => egProOpenPdfReport("ficha", { student: students.find(s => String(s.id) === String(selectedStudentId)), prescription: doc }), children: "PDF A4" }),
                  Z9.jsx("button",{type:"button",className:"eg-btn",onClick:()=>egProShareFicha(students.find(s=>String(s.id)===String(selectedStudentId)),doc),children:"Compartilhar ficha de treino"}), Z9.jsx("button",{type:"button",className:"eg-btn",onClick:()=>egProDownloadCsv(egProCsvPrescription(doc),"EvoluGym-Ficha.csv"),children:"CSV da ficha"})
                ]})
              ]})
            ]
          })
        ]
      }),

      cancelModal && Z9.jsx("div", {
        className: "eg-pro-drawer-backdrop",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": "Confirmar cancelamento da edição da ficha",
        children: Z9.jsxs("div", {
          className: "eg-card",
          style: { width: "min(94vw, 480px)", margin: "auto" },
          children: [
            Z9.jsx("h2", { style: { marginTop: 0 }, children: "Alterações não salvas na ficha" }),
            Z9.jsx("p", { style: { fontSize: "0.86rem", color: "var(--label-2)" }, children: persistedDoc
              ? `Você editou "${persistedDoc.name}". Deseja descartar as alterações (restaurando a versão salva v${persistedDoc.version || 1}) ou manter o rascunho?`
              : "Esta nova ficha ainda não foi salva. Deseja descartar o rascunho ou mantê-lo para continuar depois?"
            }),
            Z9.jsxs("div", {
              className: "eg-pro-actions",
              children: [
                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-primary", onClick: () => setCancelModal(false), children: "Continuar editando" }),
                persistedDoc && Z9.jsx("button", { type: "button", className: "eg-btn", onClick: confirmRestoreOnly, children: "Restaurar versão salva" }),
                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-danger", onClick: confirmDiscardAndExit, children: "Descartar e sair" }),
                Z9.jsx("button", { type: "button", className: "eg-btn", onClick: confirmKeepDraftAndExit, children: "Manter rascunho e sair" })
              ]
            })
          ]
        })
      }),

      pendingStudentSwitch !== null && Z9.jsx("div", {
        className: "eg-pro-drawer-backdrop",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": "Confirmar troca de aluno com alterações não salvas",
        children: Z9.jsxs("div", {
          className: "eg-card",
          style: { width: "min(94vw, 480px)", margin: "auto" },
          children: [
            Z9.jsx("h2", { style: { marginTop: 0 }, children: "Trocar aluno com edição em andamento?" }),
            Z9.jsx("p", { style: { fontSize: "0.86rem", color: "var(--label-2)" }, children: "Existem alterações não salvas na ficha atual. Escolha se deseja vincular este rascunho ao aluno escolhido ou descartar e carregar a ficha do outro aluno." }),
            Z9.jsxs("div", {
              className: "eg-pro-actions",
              children: [
                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-primary", onClick: () => confirmStudentSwitch("link_current"), children: "Vincular esta ficha ao aluno" }),
                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-danger", onClick: () => confirmStudentSwitch("discard"), children: "Descartar e trocar aluno" }),
                Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => setPendingStudentSwitch(null), children: "Continuar editando" })
              ]
            })
          ]
        })
      }),

      draftBanner && Z9.jsxs("div", {
        className: "eg-alert eg-alert-warn",
        style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" },
        children: [
          Z9.jsx("span", { children: "Há um rascunho salvo automaticamente para este contexto." }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: recoverDraft, children: "Recuperar rascunho" }),
              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => discardDraft(true), children: "Descartar" })
            ]
          })
        ]
      }),

      !selectedStudentId && Z9.jsx("div", {
        className: "eg-alert",
        children: "Modo modelo sem aluno vinculado: você pode estruturar a ficha e selecionar um aluno acima antes de salvar."
      }),

      statusMsg && Z9.jsx("div", { role: "status", className: `eg-alert ${statusKind === "danger" || !analysis.valid ? "eg-alert-danger" : "eg-alert-ok"}`, children: statusMsg }),

      // Identidade da ficha: recolher em telas pequenas depois de restaurar uma ficha salva.
      Z9.jsxs("section", {
        className: "eg-card eg-presc-identity",
        style: { marginBottom: 16 },
        children: [
          Z9.jsx("button",{className:"eg-btn",type:"button","aria-expanded":metaOpen,"aria-controls":"eg-presc-identity-fields",onClick:()=>setMetaOpen(v=>!v),children:metaOpen?"Recolher dados da ficha":"Editar dados da ficha · "+(doc.name||"Sem nome")}),
          Z9.jsxs("div", {
            id:"eg-presc-identity-fields",hidden:!metaOpen,
            className: "eg-grid-4",
            children: [
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-presc-stu", children: "Aluno vinculado" }),
                  Z9.jsxs("select", {
                    id: "eg-presc-stu",
                    className: "eg-select",
                    value: selectedStudentId,
                    onChange: e => handleSelectStudentChange(e.target.value),
                    children: [
                      Z9.jsx("option", { value: "", children: "Modelo sem aluno vinculado…" }),
                      students.map(s => Z9.jsx("option", { value: s.id, children: egProStudentLabel(s, students) }, s.id))
                    ]
                  })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-presc-name", children: "Nome da ficha" }),
                  Z9.jsx("input", { id: "eg-presc-name", className: "eg-input", value: doc.name, onChange: e => updateDoc({ ...doc, name: e.target.value }) })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-presc-start", children: "Início" }),
                  Z9.jsx("input", { id: "eg-presc-start", type: "date", className: "eg-input", value: doc.startDate || "", onChange: e => updateDoc({ ...doc, startDate: e.target.value }) })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-presc-rev", children: "Próxima revisão" }),
                  Z9.jsx("input", { id: "eg-presc-rev", type: "date", className: "eg-input", value: doc.reviewDate || "", onChange: e => updateDoc({ ...doc, reviewDate: e.target.value }) })
                ]
              })
            ]
          })
        ]
      }),

      // Editor principal, catálogo sob demanda e resumo independente.
      Z9.jsxs("div", {
        className: "eg-builder-grid",
        children: [
          // Dias da ficha e editor de séries (motor existente).
          Z9.jsxs("section", {
            className: "eg-card eg-presc-editor",
            children: [
              Z9.jsxs("div", {
                className: "eg-tablist eg-r243-divisions",
                children: [
                  doc.days.map((d, i) => Z9.jsx("button", {
                    type: "button",
                    className: "eg-tab-btn",
                    "aria-pressed": i === activeDayIdx,
                    onClick: () => {setActiveDayIdx(i);setReplaceExerciseIdx(null);},
                    title:d.name,"aria-label":d.name,
                    children:Z9.jsxs(Z9.Fragment,{children:[Z9.jsx("span",{className:"eg-r243-day-letter",children:i<26?String.fromCharCode(65+i):i+1}),Z9.jsx("span",{className:"eg-r243-day-name",children:d.name})]})
                  }, d.id)),
                  Z9.jsx("button", {
                    type: "button",
                    className: "eg-btn eg-btn-sm",
                    onClick: () => {
                      const nextIdx = doc.days.length;
                      const letter = String.fromCharCode(65 + (nextIdx % 26));
                      updateDoc(prev => ({ ...prev, days: [...prev.days, { id: egProUid("day"), name: `Treino ${letter}`, exercises: [] }] }), true);
                      setActiveDayIdx(nextIdx);
                    },
                    children: "+ Dia"
                  }),
                  currentDay && Z9.jsx("button", {
                    type: "button",
                    className: "eg-btn eg-btn-sm",
                    onClick: () => {
                      const copy = JSON.parse(JSON.stringify(currentDay));
                      copy.id = egProUid("day");
                      copy.exercises=copy.exercises.map(ex=>({...ex,id:egProUid("ex")}));
                      copy.name = `${currentDay.name} (cópia)`;
                      updateDoc(prev => ({ ...prev, days: [...prev.days, copy] }), true);
                    },
                    children: "Duplicar dia"
                  })
                ]
              }),

              currentDay && Z9.jsxs("div",{className:"eg-pro-actions",style:{margin:"8px 0"},children:[
                Z9.jsx("input",{className:"eg-input","aria-label":"Nome do dia",value:currentDay.name,onChange:e=>updateDoc(prev=>({...prev,days:prev.days.map((d,i)=>i===activeDayIdx?{...d,name:e.target.value}:d)}),true)}),
                ...[-1,1].map(delta=>Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:activeDayIdx+delta<0||activeDayIdx+delta>=doc.days.length,onClick:()=>{const next=activeDayIdx+delta;updateDoc(prev=>{const days=[...prev.days];[days[activeDayIdx],days[next]]=[days[next],days[activeDayIdx]];return {...prev,days};},true);setActiveDayIdx(next);setReplaceExerciseIdx(null);},children:delta<0?"Mover dia ←":"Mover dia →"},delta)),
                Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm eg-btn-danger",disabled:doc.days.length<=1,onClick:()=>{if(!window.confirm("Remover o dia selecionado e suas séries?"))return;updateDoc(prev=>({...prev,days:prev.days.filter((_,i)=>i!==activeDayIdx)}),true);setActiveDayIdx(Math.max(0,activeDayIdx-1));setReplaceExerciseIdx(null);},children:"Remover dia"})
              ]}),
              replaceExerciseIdx!==null&&Z9.jsxs("div",{role:"status",className:"eg-alert",children:["Escolha o substituto equivalente na biblioteca.",Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>toggleCatalog(false),children:"Cancelar substituição"})]}),
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-primary eg-catalog-toggle",ref:catalogToggleRef,"aria-expanded":catalogOpen,"aria-controls":"eg-presc-catalog",onClick:()=>toggleCatalog(!catalogOpen),children:catalogOpen?"Fechar biblioteca":"+ Exercício"}),
          Z9.jsxs("div", {
            className: "eg-presc-catalog", id: "eg-presc-catalog", hidden: !catalogOpen,
            children: [Z9.jsx(EgProCatalogPicker, {
              context: "prescricao",
              customExs,
              multiSelect: true,
              onAddExercises: addExercisesToDay,
              onAddCustomName: (nm, msc) => addExercisesToDay([{ id: null, name: nm, muscle: msc, equipment: "Outro", block: "principal" }])
            }), Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-primary",onClick:()=>toggleCatalog(false),children:"Concluir seleção de exercícios"})]
          }),


              currentDay && currentDay.exercises.length === 0 && Z9.jsx("div", { className: "eg-empty", children: "Nenhum exercício neste dia. Use + Exercício para montar o treino." }),

              currentDay && currentDay.exercises.map((ex, exIdx) => Z9.jsxs("article", {
                style: { padding: 12, borderRadius: 12, border: "1px solid var(--sep-op)", background: "var(--bg-el)", marginBottom: 12 },
                children: [
                  Z9.jsxs("div", {
                    style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 },
                    children: [
                      Z9.jsx("strong", { style: { fontSize: "0.95rem" }, children: `${exIdx + 1}. ${ex.name}` }),
                      Z9.jsxs("div", {
                        className: "eg-pro-actions",
                        children: [
                          Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: exIdx === 0, onClick: () => moveExercise(exIdx, -1), "aria-label": "Mover para cima", children: "↑" }),
                          Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: exIdx === currentDay.exercises.length - 1, onClick: () => moveExercise(exIdx, 1), "aria-label": "Mover para baixo", children: "↓" }),
                          Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setClipboardSets(JSON.parse(JSON.stringify(ex.sets))), children: "Copiar séries" }),
                          ex.block!=="cardiovascular"&&!egProExerciseSemantics(ex).isometric&&Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>{if(!ex.sets.length)return;if(!confirm("Aplicar pirâmide com aquecimento? Revise as cargas."))return;try{updateExercise(exIdx,{sets:egR243ApplyProtocol(ex,egR243BuiltinProtocols().find(p=>p.id==="serie_piramide"))});}catch(e){setStatusKind("danger");setStatusMsg(e.message);}},children:"Preset 12-10-8"}),
                          clipboardSets && Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => updateExercise(exIdx, { sets: JSON.parse(JSON.stringify(clipboardSets)) }), children: "Colar séries" }),
                          Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => duplicateExercise(exIdx), children: "Duplicar" }),
                          Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>{setReplaceExerciseIdx(exIdx);setCatalogOpen(true);requestAnimationFrame(()=>document.getElementById("eg-presc-catalog")?.scrollIntoView({block:"start"}));},children:"Substituir exercício"}),
                          Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-danger", onClick: () => removeExercise(exIdx), children: "Remover" })
                        ]
                      })
                    ]
                  }),

                  Z9.jsx(EgR242Media,{item:ex},ex.catalogId||ex.id),
                  Z9.jsx(EgR244MapPanel,{exercise:ex}),
                  Z9.jsx(EgR243ProtocolPanel,{exercise:ex,onApply:sets=>updateExercise(exIdx,{sets})}),
                  Z9.jsxs("div", {
                    className: "eg-builder-meta-grid",
                    style: { marginBottom: 10 },
                    children: [
                      Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Bloco" }), Z9.jsx("select", { className: "eg-select", "aria-label": "Bloco", value: ex.block, onChange: e => updateExercise(exIdx, { block: e.target.value }), children: EG_PRO_BLOCKS.map(([v, l]) => Z9.jsx("option", { value: v, children: l }, v)) })] }),
                      Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Método" }), Z9.jsx("select", { className: "eg-select", "aria-label": "Método", value: ex.method || "tradicional", onChange: e => updateExercise(exIdx, egProMethodPatch(e.target.value)), children: EG_PRO_METHODS.map(([v, l]) => Z9.jsx("option", { value: v, children: l }, v)) })] }),
                      egProMethodFields(ex,patch=>updateExercise(exIdx,patch)),
                      Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Descanso em lote (s)" }), Z9.jsx("input", { type: "number", min: 0, max: 900, className: "eg-input", placeholder: "Aplicar a todas", "aria-label":"Descanso em lote (s)", onBlur: e => e.target.value && batchApplyRest(exIdx, e.target.value) })] }),
                      Z9.jsxs("label", { style: { display: "flex", alignItems: "center", gap: 6, fontSize: "0.82rem", alignSelf: "end", minHeight: 40 }, children: [Z9.jsx("input", { type: "checkbox", checked: Boolean(ex.unilateral), onChange: e => updateExercise(exIdx, { unilateral: e.target.checked }) }), "Unilateral (E/D)"] })
                    ]
                  }),

                  Z9.jsx("div", {
                    className: "eg-table-wrap eg-presc-series",
                    children: Z9.jsxs("table", {
                      className: "eg-table",
                      children: [
                        Z9.jsx("thead", {
                          children: Z9.jsxs("tr", {
                            children: [
                              Z9.jsx("th", { children: "#" }),
                              Z9.jsx("th", { children: "Tipo" }),
                              ex.block === "cardiovascular"
                                ? Z9.jsxs(Z9.Fragment, { children: [Z9.jsx("th", { children: `Dist. (${dUnit})` }), Z9.jsx("th", { children: "Duração (s)" }), Z9.jsx("th", { children: dUnit === "mi" ? "Vel. (mph)" : "Vel. (km/h)" })] })
                                : Z9.jsxs(Z9.Fragment, { children: [Z9.jsx("th", { children: egProExerciseSemantics(ex).isometric ? "Duração (s)" : "Reps" }), Z9.jsx("th", { children: ex.unilateral ? `E / D (${wUnit})` : egProExerciseSemantics(ex).assisted ? `Assistência (${wUnit})` : egProExerciseSemantics(ex).bodyweight ? `Carga adicional (${wUnit})` : `Carga (${wUnit})` }), Z9.jsx("th", { children: "RIR/RPE" }), Z9.jsx("th", { children: "Cadência / TUT" })] }),
                              Z9.jsx("th", { children: "Desc.(s)" }),
                              Z9.jsx("th", { children: "Observações da série" }),
                              Z9.jsx("th", { children: "" })
                            ]
                          })
                        }),
                        Z9.jsx("tbody", {
                          children: ex.sets.map((s, sIdx) => {
                            const timed=egR244IsTimed(ex,s);
                            const tut = egProCalcTUT(s.cadence, s.reps);
                            return Z9.jsxs("tr", {
                              children: [
                                Z9.jsx("td", { "data-label":"Série",className:"eg-series-number", children: sIdx + 1 }),
                                Z9.jsx("td", { "data-label":"Tipo", children: Z9.jsx("select", { className: "eg-select", style: { minHeight: 32, minWidth: 104, padding: "4px 6px", fontSize: "0.78rem" }, "aria-label": "Tipo da série", value: s.type || "trabalho", onChange: e => updateSet(exIdx, sIdx, { type: e.target.value }), children: EG_PRO_SET_TYPES.map(([v, l]) => Z9.jsx("option", { value: v, children: l }, v)) }) }),
                                ex.block === "cardiovascular"
                                  ? Z9.jsxs(Z9.Fragment, {
                                      children: [
                                        Z9.jsx("td", { "data-label":"Distância", children: Z9.jsx("input", { type: "number", min:0,max:egFromKm(1000,dUnit),step: "0.1", className: "eg-input", style: { minHeight: 32, width: 76 }, "aria-label": "Distância", value: egFromKm(s.distanceKm || 0, dUnit), onChange: e => { const v = Number(e.target.value) || 0; updateSet(exIdx, sIdx, { distanceKm: dUnit === "mi" ? v / 0.621371 : v }); } }) }),
                                        Z9.jsx("td", { "data-label":"Duração (s)", children: Z9.jsx("input", { type: "number", min:1,max:86400,step:1,className: "eg-input", style: { minHeight: 32, width: 78 }, "aria-label": "Duração (s)", value: s.durationSec || 0, onChange: e => updateSet(exIdx, sIdx, { durationSec: Number(e.target.value) || 0 }) }) }),
                                        Z9.jsx("td", { "data-label":"Velocidade", children: Z9.jsx("input", { type: "number", min:0,max:egFromKm(1000,dUnit),step: "0.5", className: "eg-input", style: { minHeight: 32, width: 72 }, "aria-label": "Velocidade média", value: egFromKm(s.speedKmh || 0, dUnit), onChange: e => { const v = Number(e.target.value) || 0; updateSet(exIdx, sIdx, { speedKmh: dUnit === "mi" ? v / 0.621371 : v }); } }) })
                                      ]
                                    })
                                  : Z9.jsxs(Z9.Fragment, {
                                      children: [
                                        Z9.jsx("td", { "data-label":"Repetições / tempo", children: Z9.jsxs("div",{className:"eg-r244-set-mode",children:[Z9.jsx(EgR244SetMode,{exercise:ex,set:s,onChange:patch=>updateSet(exIdx,sIdx,patch)}),Z9.jsx("input", { className: "eg-input", style: { minHeight: 32, width: 68 }, type: timed ? "number" : "text", min:timed?1:undefined,max:timed?86400:undefined,maxLength:timed?undefined:9,pattern:timed?undefined:"[0-9]{1,3}( *[-–] *[0-9]{1,3})?",inputMode:timed?"numeric":"text", "aria-label": "Repetições ou tempo", value: timed ? (s.durationSec || "") : (s.reps || ""), onChange: e => updateSet(exIdx, sIdx, timed ? {durationSec:Number(e.target.value)||0} : { reps: e.target.value }) })]}) }),
                                        Z9.jsx("td", { "data-label":"Carga",
                                          children: ex.unilateral
                                            ? Z9.jsxs("div", { style: { display: "flex", gap: 4 }, children: [
                                                Z9.jsx("input", { type: "number", min:0,max:egFromKg(1000,wUnit),step: "0.5", className: "eg-input", style: { minHeight: 32, width: 58 }, "aria-label": "Carga esquerda", value: s.weightLeftKg==null?"":egFromKg(s.weightLeftKg, wUnit), onChange: e => updateSet(exIdx, sIdx, { weightLeftKg: e.target.value===""?null:egToKg(e.target.value, wUnit) }) }),
                                                Z9.jsx("input", { type: "number", min:0,max:egFromKg(1000,wUnit),step: "0.5", className: "eg-input", style: { minHeight: 32, width: 58 }, "aria-label": "Carga direita", value: s.weightRightKg==null?"":egFromKg(s.weightRightKg, wUnit), onChange: e => updateSet(exIdx, sIdx, { weightRightKg: e.target.value===""?null:egToKg(e.target.value, wUnit) }) })
                                              ] })
                                            : Z9.jsx("input", { type: "number", min:0,max:egFromKg(1000,wUnit),step: "0.5", className: "eg-input", style: { minHeight: 32, width: 74 }, "aria-label": "Carga", value: s.weightKg==null?"":egFromKg(s.weightKg, wUnit), onChange: e => updateSet(exIdx, sIdx, { weightKg: e.target.value===""?null:egToKg(e.target.value, wUnit) }) })
                                        }),
                                        Z9.jsx("td", { "data-label":"RIR / RPE", children: Z9.jsxs("div", { style: { display: "flex", gap: 4 }, children: [
                                          Z9.jsx("input", { type: "number", min: 0, max: 10, className: "eg-input", style: { minHeight: 32, width: 48 }, "aria-label": "RIR", value: s.rir ?? "", placeholder: "RIR", onChange: e => updateSet(exIdx, sIdx, { rir: e.target.value }) }),
                                          Z9.jsx("input", { type: "number", min: 1, max: 10, className: "eg-input", style: { minHeight: 32, width: 48 }, "aria-label": "RPE", value: s.rpe ?? "", placeholder: "RPE", onChange: e => updateSet(exIdx, sIdx, { rpe: e.target.value }) })
                                        ] }) }),
                                        Z9.jsx("td", { "data-label":"Cadência / TUT", children: Z9.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 4 }, children: [
                                          Z9.jsx("input", { className: "eg-input", style: { minHeight: 32, width: 94 }, "aria-label": "Cadência", value: s.cadence || "", placeholder: "3-1-1-0", onChange: e => updateSet(exIdx, sIdx, { cadence: e.target.value }) }),
                                          tut ? Z9.jsx("small", { style: { color: "var(--label-2)" }, children: `${tut}s` }) : null
                                        ] }) })
                                      ]
                                    }),
                                Z9.jsx("td", { "data-label":"Descanso (s)", children: Z9.jsx("input", { type: "number", min: 0, max: 900, className: "eg-input", style: { minHeight: 32, width: 64 }, "aria-label": "Descanso (s)", value: s.rest ?? "", placeholder:"Padrão", onChange: e => updateSet(exIdx, sIdx, { rest: e.target.value===""?null:Number(e.target.value) }) }) }),
                                Z9.jsx("td",{"data-label":"Observações",children:Z9.jsx("input",{className:"eg-input",placeholder:"Observações da série","aria-label":"Observações da série",maxLength:500,value:s.notes||"",onChange:e=>updateSet(exIdx,sIdx,{notes:e.target.value})})}),
                                Z9.jsx("td", { "data-label":"Ação", children: Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => updateExercise(exIdx, { sets: ex.sets.filter((_, i) => i !== sIdx) }), "aria-label": "Remover série", children: "×" }) })
                              ]
                            }, sIdx);
                          })
                        })
                      ]
                    })
                  }),

                  Z9.jsx("div", {
                    style: { marginTop: 8 },
                    children: Z9.jsx("button", {
                      type: "button",
                      className: "eg-btn eg-btn-sm",
                      onClick: () => {
                        const last = ex.sets[ex.sets.length - 1] || { type: "trabalho", reps: "10", weightKg: 20, rest: 90, cadence: "3-1-1-0", rir: 2, rpe: 8 };
                        updateExercise(exIdx, { sets: [...ex.sets, { ...last }] });
                      },
                      children: "+ Adicionar série"
                    })
                  })
                ]
              }, ex.id))
            ]
          }),

          // Coluna 3: Resumo, Validação (R123) e Versões (R124)
          Z9.jsxs("aside", {
            className: "eg-card",
            children: [
              Z9.jsx("button",{type:"button",className:"eg-btn eg-summary-toggle","aria-expanded":summaryOpen,"aria-controls":"eg-presc-summary",onClick:()=>setSummaryOpen(v=>!v),children:summaryOpen?"Recolher resumo e validação":"Mostrar resumo e validação"}),
              !summaryOpen && analysis.errors.length>0 && Z9.jsx("div",{className:"eg-alert eg-alert-danger",role:"alert",children:analysis.errors.join(" ")}),
              Z9.jsxs("div",{id:"eg-presc-summary",hidden:!summaryOpen,children:[
              Z9.jsx("h2",{style:{fontSize:"1rem",margin:"0 0 10px"},children:"Resumo e validação"}),
              Z9.jsx("div", {
                style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 },
                children: [
                  ["Exercícios", analysis.exerciseCount],
                  ["Séries trabalho", `${analysis.workingSets} / ${analysis.totalSets}`],
                  ["Duração est.", `~${analysis.estDurationMin} min`],
                  ["Vol. força", egFmtWeight(analysis.strengthVolumeKg, wUnit)],
                  ["Cardio dist.", egFmtDist(analysis.cardioDistanceKm, dUnit)],
                  ["Cardio tempo", `${analysis.cardioDurationMin} min`]
                ].map(([l, v]) => Z9.jsxs("div", {
                  style: { padding: "8px 10px", borderRadius: 10, background: "var(--bg-el)", border: "1px solid var(--sep-op)" },
                  children: [
                    Z9.jsx("div", { style: { fontSize: "0.72rem", color: "var(--label-2)" }, children: l }),
                    Z9.jsx("strong", { style: { fontSize: "0.92rem" }, children: String(v) })
                  ]
                }, l))
              }),

              analysis.errors.length > 0 && Z9.jsx("div", { className: "eg-alert eg-alert-danger", children: analysis.errors.join(" ") }),
              analysis.warnings.length > 0 && Z9.jsx("div", { className: "eg-alert eg-alert-warn", children: analysis.warnings.join(" ") }),

              Object.keys(analysis.muscles).length > 0 && Z9.jsxs("div", {
                style: { marginBottom: 14 },
                children: [
                  Z9.jsx("h3", { style: { fontSize: "0.85rem", margin: "0 0 6px" }, children: "Distribuição muscular (séries de trabalho)" }),
                  Object.entries(analysis.muscles).map(([m, count]) => Z9.jsxs("div", {
                    style: { display: "flex", justifyContent: "space-between", fontSize: "0.82rem", padding: "3px 0", borderBottom: "1px solid var(--sep-op)" },
                    children: [Z9.jsx("span", { children: m }), Z9.jsx("strong", { children: `${count} séries` })]
                  }, m))
                ]
              }),

              Z9.jsx(EgR243MuscleSummary,{doc}),
              Z9.jsxs("div", {
                children: [
                  Z9.jsx("h3", { style: { fontSize: "0.85rem", margin: "0 0 6px" }, children: `Versões da ficha (atual: v${doc.version || 1})` }),
                  (doc.versions || []).length === 0
                    ? Z9.jsx("p", { style: { fontSize: "0.8rem", color: "var(--label-2)" }, children: "Use \"Salvar nova versão\" para manter histórico imutável." })
                    : Z9.jsx("ul", {
                        style: { listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 },
                        children: (doc.versions || []).map((v, i) => Z9.jsxs("li", {
                          style: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", padding: "6px 8px", borderRadius: 8, background: "var(--bg-el)" },
                          children: [
                            Z9.jsx("span", { children: `v${v.version} · ${String(v.savedAt || "").slice(0, 10)}` }),
                            Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setCompareVersionIdx(compareVersionIdx === i ? -1 : i), children: compareVersionIdx === i ? "Fechar" : "Comparar" })
                          ]
                        }, i))
                      }),
                  compareVersionIdx >= 0 && doc.versions && doc.versions[compareVersionIdx] && Z9.jsxs("div", {
                    className: "eg-alert",
                    style: { marginTop: 8, fontSize: "0.78rem" },
                    children: [
                      Z9.jsx("strong", { children: `Comparação v${doc.versions[compareVersionIdx].version} vs v${doc.version}: ` }),
                      `Dias: ${doc.versions[compareVersionIdx].days.length} → ${doc.days.length} · Exercícios: ${doc.versions[compareVersionIdx].days.reduce((s, d) => s + d.exercises.length, 0)} → ${analysis.exerciseCount}`
                    ]
                  })
                ]
              }),

              savedList.length > 1 && Z9.jsxs("div", {
                style: { marginTop: 14 },
                children: [
                  Z9.jsx("h3", { style: { fontSize: "0.85rem", margin: "0 0 6px" }, children: "Outras fichas do aluno" }),
                  savedList.map(p => Z9.jsx("button", {
                    key: p.id,
                    type: "button",
                    className: "eg-btn eg-btn-sm",
                    style: { width: "100%", justifyContent: "space-between", marginBottom: 4 },
                    onClick: () => { if (!ready || savingRef.current || (p.studentId || "sem_aluno") !== (selectedStudentId || "sem_aluno")) return; setDoc(JSON.parse(JSON.stringify(p))); setPersistedDoc(JSON.parse(JSON.stringify(p))); setIsDirty(false); setUndoStack([]); setActiveDayIdx(0); },
                    children: `${p.name} (v${p.version || 1})`
                  }))
                ]
              })
            ]})
            ]
          })
        ]
      })
    ]
  });
}

/**
 * R125–R127 — Biblioteca Central de Programas, Aplicação Individualizada por Aluno
 * e Ciclos/Periodização com sugestões sujeitas à aprovação profissional.
 */
function EgProgramasModule() {
  const scope=egProUseScope();
  const cfg=typeof W6==="function"?W6():{};
  const [tab, setTab] = X9.useState("biblioteca");
  const [programs, setPrograms] = X9.useState([]);
  const [students, setStudents] = X9.useState([]);
  const [cycles, setCycles] = X9.useState([]);
  const [cycleSessions,setCycleSessions]=X9.useState([]);
  const [search, setSearch] = X9.useState("");
  const [showArchived, setShowArchived] = X9.useState(false);
  const [applyModal, setApplyModal] = X9.useState(null);
  const [additionalStudents,setAdditionalStudents]=X9.useState([]);
  const [allowProgramCopy,setAllowProgramCopy]=X9.useState(false);
  X9.useEffect(()=>{setAdditionalStudents([]);setAllowProgramCopy(false);},[applyModal?.id]);
  const [applyForm, setApplyForm] = X9.useState({ studentId: "", startDate: egProLocalDateIso(), reviewDate: egProShiftCivilDate(egProLocalDateIso(), 42), frequency: 3 });
  const [newProgName, setNewProgName] = X9.useState("");
  const [newProgSplit, setNewProgSplit] = X9.useState("Personalizado");
  const blankCycle = () => ({ studentId: "", programId: "", name: "Mesociclo Hipertrofia", phase: "Acumulação", weeks: 6, startDate: egProLocalDateIso(), model: "dupla", incrementKg: 2.5 });
  const [cycleForm, setCycleForm] = X9.useState(blankCycle);
  const [editCycle, setEditCycle] = X9.useState(null);
  const [cycleArchived, setCycleArchived] = X9.useState(false);
  const [comparisonIds, setComparisonIds] = X9.useState([]);
  const [cycleComparison, setCycleComparison] = X9.useState(null);
  const [cycleBusy, setCycleBusy] = X9.useState(false);
  const cycleBusyRef = X9.useRef(false);
  const [msg, setMsg] = X9.useState("");
  // R144 — Editor completo de Programas e divisões (dias A/B/C/D/E... e exercícios)
  const [editProg, setEditProg] = X9.useState(null);
  const [editDirty, setEditDirty] = X9.useState(false);
  const [editDayIdx, setEditDayIdx] = X9.useState(0);
  const [editExQuery, setEditExQuery] = X9.useState("");
  const [editExGroup, setEditExGroup] = X9.useState("");
  const [editExLimit, setEditExLimit] = X9.useState(18);
  const [progCustomExs, setProgCustomExs] = X9.useState([]);
  const [confirmDiscard, setConfirmDiscard] = X9.useState(false);
  const [confirmDelDay, setConfirmDelDay] = X9.useState(null);
  const [applyingProg, setApplyingProg] = X9.useState(false);
  const [applyError, setApplyError] = X9.useState("");
  const [lastAppliedInfo, setLastAppliedInfo] = X9.useState(null);
  const applyingRef = X9.useRef(false);

  function openEditProgram(prog) {
    const clone = JSON.parse(JSON.stringify(prog));
    if (!Array.isArray(clone.days) || !clone.days.length) {
      clone.days = [{ id: egProUid("day"), name: "Treino A", exercises: [] }];
    }
    clone.days = clone.days.map(d => ({
      ...d,
      id: d.id || egProUid("day"),
      exercises: (d.exercises || []).map(ex => ({
        ...ex,
        id: ex.id || egProUid("ex"),
        catalogId: ex.catalogId || null,
        name: ex.name || "Exercício",
        muscle: ex.muscle || "Geral",
        block: ex.block || (egProNormText(ex.muscle || "").includes("cardio") ? "cardiovascular" : "principal"),
        equipment: ex.equipment || "Outro",
        unilateral: Boolean(ex.unilateral),
        method: ex.method || "tradicional",
        restSec: ex.restSec==null?90:Number(ex.restSec),
        cadence: ex.cadence || "2-0-2-0",
        rir: ex.rir != null ? ex.rir : 2,
        rpe: ex.rpe != null ? ex.rpe : 8,
        notes: ex.notes || "",
        sets: Array.isArray(ex.sets) && ex.sets.length
          ? ex.sets
          : Array.from({ length: Number(ex.setsCount || 3) }, () => ({ type: "trabalho", reps: String(ex.reps || "8-12"), weightKg: Number(ex.weightKg || 0), rir: 2 }))
      }))
    }));
    // Preserva referência original imutável nos modelos predefinidos (R144)
    if (clone.isTemplate && !clone.originalSnapshot) {
      clone.originalSnapshot = JSON.parse(JSON.stringify({
        name: clone.name, split: clone.split, frequency: clone.frequency, weeks: clone.weeks, notes: clone.notes, days: clone.days
      }));
    }
    setEditProg(clone);
    setEditDayIdx(0);
    setEditDirty(false);
    setConfirmDiscard(false);
    setConfirmDelDay(null);
    setMsg("");
  }

  function mutateEdit(fn) {
    setEditProg(prev => {
      if (!prev) return prev;
      const next = fn(JSON.parse(JSON.stringify(prev)));
      return next;
    });
    setEditDirty(true);
  }

  function addEditDay() {
    const letters = "ABCDEFGHIJ";
    mutateEdit(p => {
      const idx = p.days.length;
      const label = letters[idx] || String(idx + 1);
      p.days.push({ id: egProUid("day"), name: `Treino ${label}`, exercises: [] });
      return p;
    });
    setEditDayIdx((editProg?.days?.length || 0));
  }

  function duplicateEditDay(idx) {
    mutateEdit(p => {
      const srcDay = p.days[idx];
      if (!srcDay) return p;
      const copy = JSON.parse(JSON.stringify(srcDay));
      copy.id = egProUid("day");
      copy.name = `${srcDay.name} (cópia)`;
      copy.exercises = (copy.exercises || []).map(ex => ({ ...ex, id: egProUid("ex") }));
      p.days.splice(idx + 1, 0, copy);
      return p;
    });
    setEditDayIdx(idx + 1);
  }

  function moveEditDay(idx, dir) {
    const target = idx + dir;
    if (!editProg || target < 0 || target >= editProg.days.length) return;
    mutateEdit(p => {
      const [item] = p.days.splice(idx, 1);
      p.days.splice(target, 0, item);
      return p;
    });
    setEditDayIdx(target);
  }

  function removeEditDay(idx) {
    if (!editProg || editProg.days.length <= 1) {
      setMsg("O programa precisa manter pelo menos 1 dia de treino.");
      return;
    }
    mutateEdit(p => {
      p.days.splice(idx, 1);
      return p;
    });
    setEditDayIdx(Math.max(0, idx - 1));
    setConfirmDelDay(null);
  }

  function addExerciseToEditDay(exOrName, muscle = "Geral") {
    const isObj = exOrName && typeof exOrName === "object";
    const cleanName = String(isObj ? exOrName.name : exOrName || "").trim();
    const resolvedMuscle = isObj ? (exOrName.muscle || muscle) : muscle;
    const resolvedCatalogId = isObj ? (exOrName.id || null) : null;
    const resolvedEquip = isObj ? (exOrName.equipment || "Outro") : "Outro";
    const isCardio = (isObj && exOrName.block === "cardiovascular") || egProNormText(resolvedMuscle).includes("cardio");
    const resolvedBlock = isCardio ? "cardiovascular" : ((isObj && exOrName.block) || "principal");
    const resolvedUnilateral = Boolean(isObj && exOrName.unilateral);
    const sem = egProExerciseSemantics(isObj ? exOrName : {name:cleanName,equipment:resolvedEquip});
    if (!cleanName) return;
    mutateEdit(p => {
      const d = p.days[editDayIdx];
      if (!d) return p;
      d.exercises.push({
        id: egProUid("ex"),
        catalogId: resolvedCatalogId,
        name: cleanName,
        muscle: resolvedMuscle,...(isObj&&Array.isArray(exOrName.secondaryMuscles)?{secondaryMuscles:exOrName.secondaryMuscles}:{}),
        block: resolvedBlock,
        equipment: resolvedEquip,
        unilateral: resolvedUnilateral,
        ...sem, movement: isObj ? exOrName.movement : "",
        method: sem.isometric ? "isometria" : "tradicional",
        restSec: cfg.rest??90,
        cadence: isCardio ? "" : cfg.cadence||"2-0-2-0",
        rir: 2,
        rpe: 8,
        notes: "",
        sets:egProDefaultSeries(cfg,{type:"trabalho",reps:isCardio||sem.isometric?"":String(cfg.reps||10),weightKg:0,rir:2,rest:cfg.rest??90,cadence:cfg.cadence||"2-0-2-0",...(isCardio?{distanceKm:3,durationSec:1200,speedKmh:9}:sem.isometric?{durationSec:30}:{})},{cardio:isCardio,isometric:sem.isometric,singleCardio:true,externalStrength:!isCardio&&!sem.isometric&&!sem.bodyweight&&!sem.assisted})
      });
      return p;
    });
  }

  async function saveEditProgram(e) {
    e.preventDefault();
    if (!editProg || !editProg.name.trim()) {
      setMsg("Informe um nome válido para o programa.");
      return;
    }
    if (!editProg.days || !editProg.days.length) {
      setMsg("Adicione pelo menos um dia de treino.");
      return;
    }
    const methodErrors=editProg.days.flatMap(d=>egProMethodErrors(d.exercises||[]));
    if(methodErrors.length){setMsg(methodErrors.join(" "));return;}
    if(editProg.days.some(d=>d.exercises?.length)){
      const analyzed=egProAnalyzePrescription({...editProg,days:editProg.days.filter(d=>d.exercises?.length)});
      if(!analyzed.valid){setMsg(analyzed.errors.join(" "));return;}
    }
    let toSave;
    try{
      toSave=await egProSaveProgramVersion({...editProg,name:editProg.name.trim(),frequency:Math.max(1,Math.min(7,Math.trunc(Number(editProg.frequency)||editProg.days.length))),weeks:Math.max(1,Math.min(52,Math.trunc(Number(editProg.weeks)||6)))},editProg.updatedAt);
    }catch(err){setMsg(err.message);return;}
    if (typeof egProNotifySync === "function") egProNotifySync("programs", "update");
    setEditProg(null);
    setEditDirty(false);
    setConfirmDiscard(false);
    setMsg(`Programa "${toSave.name}" salvo (v${toSave.version}). Fichas já aplicadas a alunos não foram alteradas.`);
    reload();
  }

  function openPreviousProgramVersion(snapshot){
    if(!snapshot)return;
    if(!window.confirm("Carregar a versão anterior no editor? As fichas de alunos permanecem intactas."))return;
    mutateEdit(p=>({...p,...structuredClone(snapshot),id:p.id,version:p.version,versions:p.versions,updatedAt:p.updatedAt}));
    setEditDayIdx(0);
  }
  function restoreOriginalTemplate() {
    if (!editProg?.originalSnapshot) return;
    const snap = JSON.parse(JSON.stringify(editProg.originalSnapshot));
    mutateEdit(p => ({ ...p, ...snap }));
    setEditDayIdx(0);
    setMsg("Modelo original restaurado no editor. Clique em Salvar para confirmar.");
  }

  function requestCancelEdit() {
    if (editDirty) setConfirmDiscard(true);
    else { setEditProg(null); setConfirmDiscard(false); }
  }

  async function reload() {
    const [progs, scoped, cycs,sess] = await Promise.all([
      egProSeedProgramsIfEmpty(),
      egProScopeContext(scope),
      egProGetAll("cycles").catch(() => []),egProGetAll("sessions").catch(()=>[])
    ]);
    const stus=scoped.active;
    setPrograms(progs.filter(p=>p.demoDataset===EG_DEMO_TAG?scope!=="real"&&scoped.ids.has(String(p.demoOwner)):true));
    setStudents(stus);
    setCycles(egProScopeRows(cycs,scoped.ids));setCycleSessions(egProScopeRows(sess,scoped.ids));
    if (stus[0]) {
      setApplyForm(f => f.studentId ? f : { ...f, studentId: stus[0].id });
      setCycleForm(f => f.studentId ? f : { ...f, studentId: stus[0].id });
    }
  }

  X9.useEffect(() => { reload(); egProGetAll("custom_exercises").then(setProgCustomExs).catch(() => {}); }, [scope]);

  async function createProgram(e) {
    e.preventDefault();
    if (!newProgName.trim()) return;
    await egProPut("programs", {
      id: egProUid("prog"),
      name: newProgName.trim(),
      split: newProgSplit,
      category: "Personalizado",
      frequency: 3,
      weeks: 6,
      archived: false,
      isTemplate: false,
      notes: "Programa personalizado do profissional.",
      days: [{ id: egProUid("day"), name: "Treino A", exercises: [] }]
    });
    setNewProgName("");
    setMsg("Programa criado na biblioteca.");
    reload();
  }

  async function duplicateProgram(p) {
    const copy = JSON.parse(JSON.stringify(p));
    copy.id = egProUid("prog");
    copy.days=copy.days.map(d=>({...d,id:egProUid("day"),exercises:d.exercises.map(ex=>({...ex,id:egProUid("ex")}))}));
    copy.name = `${p.name} (cópia)`;
    copy.isTemplate = false;
    copy.version=1;copy.versions=[];
    await egProPut("programs", copy);
    setMsg(`Programa "${copy.name}" duplicado.`);
    reload();
  }

  async function toggleArchiveProgram(p) {
    await egProPut("programs", { ...p, archived: !p.archived });
    reload();
  }

  /**
   * R126 — Cria cópia independente por aluno; alterações futuras no modelo não modificam a ficha aplicada.
   */
  async function confirmApplyProgram(e) {
    e.preventDefault();
    if (applyingRef.current) return;
    setApplyError("");
    if (!applyModal || !applyForm.studentId) {
      setApplyError("Selecione um aluno para aplicar o programa.");
      return;
    }
    const stuObj = students.find(s => String(s.id) === String(applyForm.studentId));
    if (!stuObj) {
      setApplyError("Aluno selecionado não encontrado no cadastro.");
      return;
    }
    applyingRef.current = true;
    setApplyingProg(true);
    try {
      const selected=[stuObj,...students.filter(s=>additionalStudents.includes(s.id)&&s.id!==stuObj.id)];
      const copies = await egProApplyProgramBatchAtomic(applyModal, selected, {startDate:applyForm.startDate,reviewDate:applyForm.reviewDate,allowCopy:allowProgramCopy});
      const created=copies[0];
      setApplyModal(null);
      setLastAppliedInfo({ studentId: stuObj.id, studentName: stuObj.name, prescriptionId: created.id, prescriptionName: created.name });
      setMsg(copies.length===1?`Programa "${applyModal.name}" aplicado como ficha vigente para ${stuObj.name} (cópia independente gravada atomicamente).`:`${copies.length} fichas independentes associadas atomicamente.`);
    } catch (err) {
      setApplyError(err?.message || "Falha ao aplicar programa. Nenhuma ficha anterior foi alterada.");
    } finally {
      applyingRef.current = false;
      setApplyingProg(false);
    }
  }

  // Ciclos são planejamento; aprovação nunca modifica a ficha ou o histórico de treino.
  async function writeCycle(action, record, previous = null) {
    if(cycleBusyRef.current) return;
    cycleBusyRef.current = true; setCycleBusy(true);
    try {
      await egProSaveCycleAtomic(record, previous);
      setMsg(action); setComparisonIds([]); setCycleComparison(null);
      await reload();
      if(editCycle?.id === record.id || !previous) {setEditCycle(null);setCycleForm({...blankCycle(),studentId:record.studentId});}
    } catch(err) {setMsg("Não foi possível salvar ciclo: "+err.message);}
    finally {cycleBusyRef.current=false;setCycleBusy(false);}
  }
  async function createCycle(e) {
    e.preventDefault();
    const weeks=Number(cycleForm.weeks), incrementKg=Number(cycleForm.incrementKg);
    const student=students.find(x=>x.id===cycleForm.studentId);
    const program=programs.find(x=>x.id===cycleForm.programId);
    const startDate=cycleForm.startDate;
    if(!student || !cycleForm.name.trim() || !Number.isInteger(weeks) || weeks<1 || weeks>52 ||
      !Number.isFinite(incrementKg) || incrementKg<0 || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !Number.isFinite(Date.parse(startDate+"T00:00:00Z")) || egProShiftCivilDate(startDate,0)!==startDate ||
      (cycleForm.programId && (!program || (program.archived && editCycle?.programId!==program.id)))) {setMsg("Preencha aluno, nome, data, semanas e incremento válidos.");return;}
    let periodPlan;try{periodPlan=egPerfCyclePlan(cycleForm.periodPlan||{},weeks);}catch(err){setMsg(err.message);return;}
    const history=editCycle ? [...(editCycle.history||[]), {version:editCycle.version||1,name:editCycle.name,phase:editCycle.phase,weeks:editCycle.weeks,startDate:editCycle.startDate||null,endDate:editCycle.endDate||null,programId:editCycle.programId||null,programName:editCycle.programName||null,incrementKg:editCycle.incrementKg,model:editCycle.model,suggestion:editCycle.suggestion,suggestionApproved:!!editCycle.suggestionApproved,approvedAt:editCycle.approvedAt||null,periodPlan:editCycle.periodPlan?structuredClone(editCycle.periodPlan):null}] : [];
    const record={...(editCycle||{}), ...cycleForm, id:editCycle?.id||egProUid("cyc"), name:cycleForm.name.trim(), weeks, incrementKg,
      programId:program?.id||null, programName:program?.name||null, startDate, endDate:egProShiftCivilDate(startDate,weeks*7-1),
      version:(editCycle?.version||0)+1, history,periodPlan,
      suggestion:incrementKg>0 ? `Sugestão para revisão profissional: considerar +${incrementKg} kg após atingir o topo da faixa com RIR ≥ 2; não altera a ficha.` : "Sem incremento de carga sugerido.",
      suggestionApproved:false, approvedAt:null};
    await writeCycle("Ciclo de periodização salvo.",record,editCycle);
  }
  function openCycleEdit(c) {
    setEditCycle(c); setCycleForm({...blankCycle(),...c,programId:c.programId||"",startDate:c.startDate||egProLocalDateIso()});
  }
  async function approveCycleSuggestion(c) {
    if(c.archived) return;
    await writeCycle(`Sugestão do ciclo "${c.name}" aprovada explicitamente pelo profissional.`,{...c,suggestionApproved:true,approvedAt:new Date().toISOString()},c);
  }
  async function toggleCycleArchive(c) {
    await writeCycle(c.archived?"Ciclo restaurado.":"Ciclo arquivado; histórico preservado.",{...c,archived:!c.archived},c);
  }
  async function compareCycles() {
    const selected=comparisonIds.map(id=>cycles.find(c=>c.id===id)).filter(Boolean);
    if(selected.length!==2 || selected[0].studentId!==selected[1].studentId || selected.some(c=>!c.startDate||!c.endDate)) {
      setMsg("Selecione dois ciclos datados do mesmo aluno.");return;
    }
    try {
      const sessions=await egProGetByStudent("sessions",selected[0].studentId);
      setCycleComparison(selected.map(c=>{
        const rows=sessions.filter(x=>x.status==="completed" && x.date>=c.startDate && x.date<=c.endDate);
        return {id:c.id,studentId:c.studentId,name:c.name,phase:c.phase,start:c.startDate,end:c.endDate,weeks:c.weeks,sessions:rows.length,
          volume:rows.reduce((n,x)=>n+(Number(x.totalVolumeKg)||0),0), cardio:rows.reduce((n,x)=>n+(Number(x.totalCardioDistanceKm)||0),0)};
      }));
    } catch(err) {setMsg("Falha na comparação: "+err.message);}
  }
  const visiblePrograms = programs.filter(p => (showArchived ? true : !p.archived) && (!search || p.name.toLowerCase().includes(search.toLowerCase()) || String(p.split || "").toLowerCase().includes(search.toLowerCase())));

  return Z9.jsxs("main", {
    id: "eg-main-content",
    className: "eg-pro-page",
    children: [
      Z9.jsxs("div", {
        className: "eg-pro-header",
        children: [
          Z9.jsxs("div", {
            children: [
              Z9.jsx("h1", { children: "Programas e Periodização" }),
              Z9.jsx("p", { children: "Modelos reutilizáveis editáveis, aplicação individualizada por aluno (cópia isolada) e controle de ciclos." })
            ]
          })
        ]
      }),

      Z9.jsx("div", { className: "eg-alert", children: "Nota técnica: os modelos desta biblioteca são estruturas editáveis de apoio e não constituem prescrições universais." }),
      msg && Z9.jsxs("div", {
        role: "status",
        className: "eg-alert eg-alert-ok",
        style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" },
        children: [
          Z9.jsx("span", { children: msg }),
          lastAppliedInfo && Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/personal-local/${encodeURIComponent(lastAppliedInfo.studentId)}`, children: `Abrir perfil de ${lastAppliedInfo.studentName}` }),
              Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: `/prescricao?student=${encodeURIComponent(lastAppliedInfo.studentId)}&prescriptionId=${encodeURIComponent(lastAppliedInfo.prescriptionId)}`, children: "Editar ficha aplicada" })
            ]
          })
        ]
      }),

      Z9.jsxs("div", {
        className: "eg-tablist",
        children: [
          Z9.jsx("button", { type: "button", className: "eg-tab-btn", "aria-pressed": tab === "biblioteca", onClick: () => setTab("biblioteca"), children: `Biblioteca (${programs.length})` }),
          Z9.jsx("button", { type: "button", className: "eg-tab-btn", "aria-pressed": tab === "ciclos", onClick: () => setTab("ciclos"), children: `Ciclos e Periodização (${cycles.length})` })
        ]
      }),

      tab === "biblioteca" && Z9.jsxs("div", {
        children: [
          Z9.jsxs("form", {
            className: "eg-card",
            style: { marginBottom: 16 },
            onSubmit: createProgram,
            children: [
              Z9.jsxs("div", {
                className: "eg-grid-4",
                children: [
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Pesquisar programas" }), Z9.jsx("input", { className: "eg-input", "aria-label":"Pesquisar programas", value: search, onChange: e => setSearch(e.target.value), placeholder: "Full Body, PPL, ABC…" })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Novo programa" }), Z9.jsx("input", { className: "eg-input", "aria-label":"Novo programa",value: newProgName, onChange: e => setNewProgName(e.target.value), placeholder: "Ex.: Hipertrofia 4x Intermediário" })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Divisão" }), Z9.jsxs("select", { className: "eg-select", "aria-label": "Divisão do programa", value: newProgSplit, onChange: e => setNewProgSplit(e.target.value), children: ["Full Body", "Upper/Lower", "Upper/Lower/Arms", "Push/Pull/Legs", "ABC", "ABCD", "ABCDE", "Personalizado"].map(s => Z9.jsx("option", { value: s, children: s }, s)) })] }),
                  Z9.jsxs("div", { style: { display: "flex", gap: 8, alignItems: "end" }, children: [
                    Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-primary", children: "+ Criar" }),
                    Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => setShowArchived(v => !v), children: showArchived ? "Ocultar arquivados" : "Ver arquivados" })
                  ] })
                ]
              })
            ]
          }),

          Z9.jsx("div", {
            className: "eg-grid-3",
            children: visiblePrograms.map(p => Z9.jsxs("article", {
              className: "eg-card",
              children: [
                Z9.jsxs("div", {
                  className: "eg-card-head",
                  children: [
                    Z9.jsx("h2", { children: p.name }),
                    Z9.jsx("span", { className: `eg-badge ${p.archived ? "eg-badge-neutral" : "eg-badge-info"}`, children: p.split || "Modelo" })
                  ]
                }),
                Z9.jsx("p", { style: { fontSize: "0.84rem", color: "var(--label-2)", margin: "0 0 10px" }, children: p.notes || `${p.frequency || 3}x/sem · ${p.weeks || 6} semanas · ${(p.days || []).length} dia(s)` }),
                Z9.jsxs("div", {
                  className: "eg-pro-actions eg-prog-actions",
                  children: [
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: () => setApplyModal(p), children: "Aplicar a aluno" }),
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => openEditProgram(p), children: "Editar" }),
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => duplicateProgram(p), children: "Duplicar" }),
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => toggleArchiveProgram(p), children: p.archived ? "Restaurar" : "Arquivar" })
                  ]
                })
              ]
            }, p.id))
          }),

          editProg && (() => {
            const curDay = editProg.days[editDayIdx] || editProg.days[0];

            return Z9.jsxs("form", {
              className: "eg-card eg-prog-editor",
              style: { marginTop: 18, borderColor: "var(--acc-line)" },
              onSubmit: saveEditProgram,
              children: [
                Array.isArray(editProg.versions)&&editProg.versions.some(v=>v.snapshot)&&Z9.jsxs("details",{children:[Z9.jsx("summary",{children:"Versões anteriores do programa"}),...editProg.versions.filter(v=>v.snapshot).map((v,i)=>Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>openPreviousProgramVersion(v.snapshot),children:"Carregar versão "+v.version},i))]}),

                Z9.jsxs("div", {
                  className: "eg-card-head",
                  children: [
                    Z9.jsxs("div", {
                      children: [
                        Z9.jsx("h2", { children: `Editar programa: ${editProg.name}` }),
                        Z9.jsx("p", { style: { margin: "2px 0 0", fontSize: "0.82rem", color: "var(--label-2)" }, children: `ID preservado · Versão atual v${editProg.version || 1} · Alterações não afetam fichas já aplicadas a alunos.` })
                      ]
                    }),
                    Z9.jsxs("div", {
                      className: "eg-pro-actions",
                      children: [
                        editProg.isTemplate && editProg.originalSnapshot && Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: restoreOriginalTemplate, children: "Restaurar modelo original" }),
                        Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-sm eg-btn-primary", children: "Salvar programa" }),
                        Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: requestCancelEdit, children: "Cancelar" })
                      ]
                    })
                  ]
                }),
                confirmDiscard && Z9.jsxs("div", {
                  className: "eg-alert",
                  role: "alert",
                  style: { display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 },
                  children: [
                    Z9.jsx("span", { children: "Existem alterações não salvas neste programa. Deseja descartar?" }),
                    Z9.jsxs("div", {
                      className: "eg-pro-actions",
                      children: [
                        Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: () => { setEditProg(null); setEditDirty(false); setConfirmDiscard(false); }, children: "Descartar alterações" }),
                        Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setConfirmDiscard(false), children: "Continuar editando" })
                      ]
                    })
                  ]
                }),
                Z9.jsxs("div", {
                  className: "eg-grid-4",
                  style: { marginBottom: 12 },
                  children: [
                    Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Nome do programa" }), Z9.jsx("input", { className: "eg-input", "aria-label":"Nome do programa",required: true, maxLength: 100, value: editProg.name, onChange: e => mutateEdit(p => { p.name = e.target.value; return p; }) })] }),
                    Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Divisão" }), Z9.jsxs("select", { className: "eg-select", "aria-label":"Divisão do programa em edição",value: editProg.split || "Personalizado", onChange: e => mutateEdit(p => { p.split = e.target.value; return p; }), children: ["ABC", "ABCD", "ABCDE", "Full Body", "Upper/Lower", "Upper/Lower/Arms", "PPL", "Personalizado"].map(sp => Z9.jsx("option", { value: sp, children: sp }, sp)) })] }),
                    Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Frequência semanal" }), Z9.jsx("input", { className: "eg-input", type: "number", min: 1, max: 7, "aria-label":"Frequência semanal",value: editProg.frequency || editProg.days.length, onChange: e => mutateEdit(p => { p.frequency = Number(e.target.value); return p; }) })] }),
                    Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Duração (semanas)" }), Z9.jsx("input", { className: "eg-input", type: "number", min: 1, max: 52, "aria-label":"Duração (semanas)",value: editProg.weeks || 6, onChange: e => mutateEdit(p => { p.weeks = Number(e.target.value); return p; }) })] })
                  ]
                }),
                Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 14 }, children: [Z9.jsx("label", { children: "Descrição / Observações do programa" }), Z9.jsx("input", { className: "eg-input", maxLength: 300, "aria-label":"Descrição / Observações do programa",value: editProg.notes || "", onChange: e => mutateEdit(p => { p.notes = e.target.value; return p; }) })] }),

                // Gerenciador de Dias (A/B/C/D/E...)
                Z9.jsxs("div", {
                  className: "eg-pro-actions",
                  style: { marginBottom: 12 },
                  children: [
                    editProg.days.map((d, idx) => Z9.jsx("button", {
                      type: "button",
                      className: `eg-btn eg-btn-sm ${idx === editDayIdx ? "eg-btn-primary" : ""}`,
                      onClick: () => { setEditDayIdx(idx); setConfirmDelDay(null); },
                      children: `${d.name} (${(d.exercises || []).length})`
                    }, d.id)),
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: addEditDay, children: "+ Adicionar dia" })
                  ]
                }),

                curDay && Z9.jsxs("div", {
                  style: { padding: 14, borderRadius: 12, background: "var(--bg-el)", border: "1px solid var(--sep-op)" },
                  children: [
                    Z9.jsxs("div", {
                      className: "eg-pro-actions",
                      style: { justifyContent: "space-between", marginBottom: 12 },
                      children: [
                        Z9.jsxs("div", { className: "eg-field", style: { flex: 1, minWidth: 180 }, children: [Z9.jsx("label", { children: "Nome do dia" }), Z9.jsx("input", { className: "eg-input", value: curDay.name, onChange: e => mutateEdit(p => { p.days[editDayIdx].name = e.target.value; return p; }) })] }),
                        Z9.jsxs("div", {
                          className: "eg-pro-actions",
                          style: { alignSelf: "flex-end" },
                          children: [
                            Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: editDayIdx === 0, onClick: () => moveEditDay(editDayIdx, -1), children: "← Mover" }),
                            Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: editDayIdx >= editProg.days.length - 1, onClick: () => moveEditDay(editDayIdx, 1), children: "Mover →" }),
                            Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => duplicateEditDay(editDayIdx), children: "Duplicar dia" }),
                            confirmDelDay === editDayIdx
                              ? Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: () => removeEditDay(editDayIdx), children: "Confirmar exclusão do dia" })
                              : Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: editProg.days.length <= 1, onClick: () => setConfirmDelDay(editDayIdx), children: "Remover dia" })
                          ]
                        })
                      ]
                    }),

                    // R177 — Seletor unificado do catálogo completo (532+ exercícios)
                    Z9.jsx("div", {
                      style: { marginBottom: 14, padding: 12, borderRadius: 10, background: "var(--surface)", border: "1px solid var(--sep-op)" },
                      children: Z9.jsx(EgProCatalogPicker, {
                        context: "programas",
                        customExs: progCustomExs,
                        multiSelect: false,
                        onAddExercises: items => items.forEach(cx => addExerciseToEditDay(cx)),
                        onAddCustomName: (nm, msc) => addExerciseToEditDay(nm, msc)
                      })
                    }),

                    // Lista de exercícios do dia
                    !(curDay.exercises || []).length
                      ? Z9.jsx("p", { style: { fontSize: "0.86rem", color: "var(--label-2)" }, children: "Nenhum exercício neste dia. Use a busca acima para adicionar." })
                      : curDay.exercises.map((ex, exIdx) => {
                          const sCount = (ex.sets || []).length || 3;
                          const firstReps = ex.sets?.[0]?.reps || "8-12";
                          const firstKg = ex.sets?.[0]?.weightKg ?? 0;
                          const tut = typeof egCalcTUT === "function" ? egCalcTUT(ex.cadence, parseInt(firstReps, 10) || 10) : null;
                          return Z9.jsxs("div", {
                            style: { padding: 12, marginBottom: 10, borderRadius: 10, background: "var(--surface)", border: "1px solid var(--sep-op)" },
                            children: [
                              Z9.jsx(EgR242Media,{item:ex},ex.catalogId||ex.id),
                              Z9.jsx(EgR244MapPanel,{exercise:ex}),
                              Z9.jsx(EgR243ProtocolPanel,{exercise:ex,onApply:sets=>mutateEdit(p=>{p.days[editDayIdx].exercises[exIdx].sets=sets;return p;})}),
                              (egR244CanMix(ex)||(ex.sets||[]).some(s=>s.trackingMode==="time"))&&Z9.jsxs("details",{className:"eg-r244-map-panel",children:[Z9.jsx("summary",{children:"Registro individual por série"}),...(ex.sets||[]).map((s,si)=>Z9.jsxs("div",{className:"eg-r244-set-mode",children:[Z9.jsx("span",{children:"Série "+(si+1)}),Z9.jsx(EgR244SetMode,{exercise:ex,set:s,onChange:patch=>mutateEdit(p=>{Object.assign(p.days[editDayIdx].exercises[exIdx].sets[si],patch);return p;})}),Z9.jsx("input",{className:"eg-input","aria-label":"Repetições ou tempo da série "+(si+1),type:s.trackingMode==="time"?"number":"text",min:1,max:86400,value:s.trackingMode==="time"?s.durationSec:s.reps,onChange:e=>mutateEdit(p=>{Object.assign(p.days[editDayIdx].exercises[exIdx].sets[si],s.trackingMode==="time"?{durationSec:Number(e.target.value)||0}:{reps:e.target.value});return p;})})]},si))]}),
                              Z9.jsxs("div", {
                                className: "eg-pro-actions",
                                style: { justifyContent: "space-between", marginBottom: 8 },
                                children: [
                                  Z9.jsx("input", {
                                    className: "eg-input", style: { flex: 1, minWidth: 180, fontWeight: 700 },
                                    "aria-label": `Nome do exercício ${exIdx + 1}`,
                                    value: ex.name,
                                    onChange: e => mutateEdit(p => { p.days[editDayIdx].exercises[exIdx].name = e.target.value; return p; })
                                  }),
                                  Z9.jsxs("div", {
                                    className: "eg-pro-actions",
                                    children: [
                                      Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: exIdx === 0, onClick: () => mutateEdit(p => { const a = p.days[editDayIdx].exercises; [a[exIdx - 1], a[exIdx]] = [a[exIdx], a[exIdx - 1]]; return p; }), children: "↑" }),
                                      Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled: exIdx >= curDay.exercises.length - 1, onClick: () => mutateEdit(p => { const a = p.days[editDayIdx].exercises; [a[exIdx + 1], a[exIdx]] = [a[exIdx], a[exIdx + 1]]; return p; }), children: "↓" }),
                                      Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => mutateEdit(p => { p.days[editDayIdx].exercises.splice(exIdx, 1); return p; }), children: "Remover" })
                                    ]
                                  })
                                ]
                              }),
                              Z9.jsxs("div", {
                                className: "eg-grid-4",
                                children: [
                                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Grupo muscular" }), Z9.jsx("input", { className: "eg-input", value: ex.muscle || "", onChange: e => mutateEdit(p => { p.days[editDayIdx].exercises[exIdx].muscle = e.target.value; return p; }) })] }),
                                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Séries" }), Z9.jsx("input", { className: "eg-input", type: "number", min: 1, max: 15, value: sCount, onChange: e => mutateEdit(p => { const n = Math.max(1, Math.min(15, Number(e.target.value) || 1)); const targetEx = p.days[editDayIdx].exercises[exIdx]; const cur = targetEx.sets || []; while (cur.length < n) cur.push(cur.length?{...cur[cur.length-1]}:{ type:"trabalho",reps:firstReps,weightKg:firstKg,rir:targetEx.rir??2,rest:targetEx.restSec??90,cadence:targetEx.cadence||"2-0-2-0"}); targetEx.sets = cur.slice(0, n); return p; }) })] }),
                                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: egProExerciseSemantics(ex).isometric ? "Duração (s)" : "Repetições" }), Z9.jsx("input", { className: "eg-input", value: egProExerciseSemantics(ex).isometric ? (ex.sets?.[0]?.durationSec || "") : firstReps, onChange: e => mutateEdit(p => { p.days[editDayIdx].exercises[exIdx].sets = (p.days[editDayIdx].exercises[exIdx].sets || []).map(s => ({ ...s, ...(egProExerciseSemantics(ex).isometric ? {durationSec:Number(e.target.value)||0} : s.trackingMode==="time"?{}:{reps:e.target.value}) })); return p; }) })] }),
                                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Carga (kg)" }), Z9.jsx("input", { className: "eg-input", type: "number", min: 0, step: 0.5, value: firstKg, onChange: e => mutateEdit(p => { const w = Math.max(0, Number(e.target.value) || 0); p.days[editDayIdx].exercises[exIdx].sets = (p.days[editDayIdx].exercises[exIdx].sets || []).map(s => ({ ...s, weightKg: w })); return p; }) })] }),
                                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Descanso (s)" }), Z9.jsx("input", { className: "eg-input", type: "number", min: 0, max: 600, value: ex.restSec ?? 90, onChange: e => mutateEdit(p => { const t=p.days[editDayIdx].exercises[exIdx];t.restSec=Number(e.target.value)||0;t.sets=t.sets.map(s=>({...s,rest:t.restSec}));return p; }) })] }),
                                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: tut ? `Cadência (TUT ${tut} s)` : "Cadência" }), Z9.jsx("input", { className: "eg-input", value: ex.cadence || "", placeholder: "3-1-2-0", onChange: e => mutateEdit(p => { const t=p.days[editDayIdx].exercises[exIdx];t.cadence=e.target.value;t.sets=t.sets.map(s=>({...s,cadence:t.cadence}));return p; }) })] }),
                                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "RIR" }), Z9.jsx("input", { className: "eg-input", type: "number", min: 0, max: 6, value: ex.rir ?? 2, onChange: e => mutateEdit(p => { const t=p.days[editDayIdx].exercises[exIdx];t.rir=Number(e.target.value);t.sets=t.sets.map(s=>({...s,rir:t.rir}));return p; }) })] }),
                                  ex.block==="cardiovascular"&&Z9.jsxs(Z9.Fragment,{children:[
                                    ...[["Distância (km)","distanceKm"],["Duração cardiovascular (s)","durationSec"],["Velocidade (km/h)","speedKmh"]].map(([label,key])=>Z9.jsxs("div",{className:"eg-field",children:[Z9.jsx("label",{children:label}),Z9.jsx("input",{type:"number",min:0,step:"0.1",className:"eg-input",value:ex.sets?.[0]?.[key]??0,onChange:e=>mutateEdit(p=>{const t=p.days[editDayIdx].exercises[exIdx];t.sets=t.sets.map(x=>({...x,[key]:Number(e.target.value)}));return p;})})]},key))
                                  ]}),
                                  ex.block!=="cardiovascular"&&Z9.jsxs("label",{children:[Z9.jsx("input",{type:"checkbox",checked:Boolean(ex.unilateral),onChange:e=>mutateEdit(p=>{const t=p.days[editDayIdx].exercises[exIdx];t.unilateral=e.target.checked;return p;})}),"Unilateral (E/D)"]}),
                                  ex.unilateral&&ex.block!=="cardiovascular"&&["weightLeftKg","weightRightKg"].map((key,i)=>Z9.jsxs("div",{className:"eg-field",children:[Z9.jsx("label",{children:i?"Carga direita (kg)":"Carga esquerda (kg)"}),Z9.jsx("input",{type:"number",min:0,step:"0.5",className:"eg-input",value:ex.sets?.[0]?.[key]??0,onChange:e=>mutateEdit(p=>{const t=p.days[editDayIdx].exercises[exIdx];t.sets=t.sets.map(x=>({...x,[key]:Number(e.target.value)}));return p;})})]},key)),
                                  Z9.jsxs("div",{className:"eg-field",children:[Z9.jsx("label",{children:"Observações"}),Z9.jsx("input",{maxLength:500,className:"eg-input",value:ex.notes||"",onChange:e=>mutateEdit(p=>{const t=p.days[editDayIdx].exercises[exIdx];t.notes=e.target.value;t.sets=t.sets.map(x=>({...x,notes:t.notes}));return p;})})]}),
                                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Método" }), Z9.jsxs("select", { className: "eg-select", value: ex.method || "tradicional", onChange: e => mutateEdit(p => { Object.assign(p.days[editDayIdx].exercises[exIdx],egProMethodPatch(e.target.value)); return p; }), children: EG_PRO_METHODS.map(([mk, ml]) => Z9.jsx("option", { value: mk, children: ml }, mk)) })] }),
                                  egProMethodFields(ex,patch=>mutateEdit(p=>{Object.assign(p.days[editDayIdx].exercises[exIdx],patch);return p;}))
                                ]
                              })
                            ]
                          }, ex.id);
                        })
                  ]
                })
              ]
            });
          })(),

          applyModal && Z9.jsx("div", {
            className: "eg-pro-drawer-backdrop",
            role:"dialog", "aria-modal":"true", "aria-label":"Aplicar programa a aluno",
            children: Z9.jsxs("form", {
              className: "eg-card",
              style: { width: "min(94vw, 480px)", margin: "auto" },
              onSubmit: confirmApplyProgram,
              children: [
                Z9.jsx("h2", { style: { marginTop: 0 }, children: `Aplicar "${applyModal.name}"` }),
                Z9.jsx("p", { style: { fontSize: "0.84rem", color: "var(--label-2)" }, children: "Será criada uma cópia independente vinculada exclusivamente ao aluno escolhido." }),
                Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 10 }, children: [Z9.jsx("label", { children: "Aluno" }), Z9.jsxs("select", { className: "eg-select", value: applyForm.studentId, onChange: e => setApplyForm({ ...applyForm, studentId: e.target.value }), children: [Z9.jsx("option", { value: "", children: "Selecione…" }), students.map(s => Z9.jsx("option", { value: s.id, children: egProStudentLabel(s, students) }, s.id))] })] }),
                Z9.jsxs("details",{children:[Z9.jsx("summary",{children:"Associar também a outros alunos"}),...students.filter(s=>s.id!==applyForm.studentId).map(s=>Z9.jsxs("label",{className:"eg-pro-actions",children:[Z9.jsx("input",{type:"checkbox",checked:additionalStudents.includes(s.id),onChange:e=>setAdditionalStudents(old=>e.target.checked?[...old,s.id]:old.filter(id=>id!==s.id))}),egProStudentLabel(s,students)]},s.id))]}),
                Z9.jsxs("label",{className:"eg-pro-actions",children:[Z9.jsx("input",{type:"checkbox",checked:allowProgramCopy,onChange:e=>setAllowProgramCopy(e.target.checked)}),"Confirmo criar outra cópia se esta versão já estiver associada"]}),
                Z9.jsxs("div", { className: "eg-grid-2", style: { marginBottom: 12 }, children: [
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Início" }), Z9.jsx("input", { type: "date", className: "eg-input", value: applyForm.startDate, onChange: e => setApplyForm({ ...applyForm, startDate: e.target.value }) })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Revisão" }), Z9.jsx("input", { type: "date", className: "eg-input", value: applyForm.reviewDate, onChange: e => setApplyForm({ ...applyForm, reviewDate: e.target.value }) })] })
                ] }),
                applyError && Z9.jsx("div", { role: "alert", className: "eg-alert eg-alert-danger", style: { marginBottom: 10 }, children: applyError }),
                Z9.jsxs("div", { className: "eg-pro-actions", children: [
                  Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-primary", disabled: applyingProg, children: applyingProg ? "Aplicando…" : "Confirmar aplicação individualizada" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn", disabled: applyingProg, onClick: () => { setApplyModal(null); setApplyError(""); }, children: "Cancelar" })
                ] })
              ]
            })
          })
        ]
      }),

      tab === "ciclos" && Z9.jsxs("div", {
        className: "eg-grid-2",
        children: [
          Z9.jsxs("form", {
            className: "eg-card",
            onSubmit: createCycle,
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: editCycle ? "Editar ciclo / mesociclo" : "Novo ciclo / mesociclo" }),
              Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 10 }, children: [Z9.jsx("label", { children: "Aluno" }), Z9.jsxs("select", { className: "eg-select", value: cycleForm.studentId, disabled:!!editCycle || cycleBusy, onChange: e => setCycleForm({ ...cycleForm, studentId: e.target.value }), children: [Z9.jsx("option", { value: "", children: "Selecione…" }), students.map(s => Z9.jsx("option", { value: s.id, children: egProStudentLabel(s, students) }, s.id))] })] }),
              Z9.jsxs("div", { className:"eg-field", children:[Z9.jsx("label",{children:"Programa"}),Z9.jsxs("select",{className:"eg-select",value:cycleForm.programId,onChange:e=>setCycleForm({...cycleForm,programId:e.target.value}),children:[Z9.jsx("option",{value:"",children:"Sem vínculo com programa"}),programs.filter(p=>!p.archived||p.id===cycleForm.programId).map(p=>Z9.jsx("option",{value:p.id,children:p.name},p.id))]})]}),
              Z9.jsxs("div", { className:"eg-field",children:[Z9.jsx("label",{children:"Início do ciclo"}),Z9.jsx("input",{type:"date",className:"eg-input",required:true,value:cycleForm.startDate,onChange:e=>setCycleForm({...cycleForm,startDate:e.target.value})}),Z9.jsx("small",{children:"O fim do ciclo é calculado a partir das semanas selecionadas."})]}),
              Z9.jsxs("div", { className: "eg-field", style: { marginBottom: 10 }, children: [Z9.jsx("label", { children: "Nome do ciclo" }), Z9.jsx("input", { className: "eg-input", value: cycleForm.name, onChange: e => setCycleForm({ ...cycleForm, name: e.target.value }) })] }),
              Z9.jsxs("div", { className: "eg-grid-3", style: { marginBottom: 12 }, children: [
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Fase" }), Z9.jsxs("select", { className: "eg-select", value: cycleForm.phase, onChange: e => setCycleForm({ ...cycleForm, phase: e.target.value }), children: ["Acumulação", "Intensificação", "Realização", "Deload"].map(p => Z9.jsx("option", { value: p, children: p }, p)) })] }),
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Semanas" }), Z9.jsx("input", { type: "number", min: 1, max: 52, className: "eg-input", value: cycleForm.weeks, onChange: e => setCycleForm({ ...cycleForm, weeks: e.target.value }) })] }),
                Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Incremento (kg)" }), Z9.jsx("input", { type: "number", step: "0.5", className: "eg-input", value: cycleForm.incrementKg, onChange: e => setCycleForm({ ...cycleForm, incrementKg: e.target.value }) })] })
              ] }),
              Z9.jsx(EgPerfCyclePlanEditor,{value:cycleForm.periodPlan||{},weeks:cycleForm.weeks,onChange:periodPlan=>setCycleForm(f=>({...f,periodPlan}))}),
              Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-primary", disabled:cycleBusy, children: editCycle ? "Salvar alterações do ciclo" : "Criar ciclo" }),
              editCycle && Z9.jsx("button",{type:"button",className:"eg-btn",disabled:cycleBusy,onClick:()=>{setEditCycle(null);setCycleForm({...blankCycle(),studentId:cycleForm.studentId});},children:"Cancelar edição do ciclo"})
            ]
          }),
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsx("h2", { style: { marginTop: 0 }, children: "Ciclos e sugestões de progressão" }),
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>setCycleArchived(v=>!v),children:cycleArchived?"Ocultar arquivados":"Mostrar arquivados"}),
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:comparisonIds.length!==2,onClick:compareCycles,children:"Comparar ciclos"}),
              cycleComparison && Z9.jsxs("section",{className:"eg-card","aria-label":"Comparação dos ciclos",children:[Z9.jsx("h3",{children:"Comparação de sessões do aluno nas datas dos ciclos"}),cycleComparison.map(c=>Z9.jsxs("p",{"data-cycle-result":c.id,children:[Z9.jsx("strong",{children:c.name}),`: ${c.start} a ${c.end} · ${c.sessions} sessões · ${c.volume.toFixed(2)} kg de volume · ${c.cardio.toFixed(2)} km cardio`]},c.id)),Z9.jsx("small",{children:"Períodos sobrepostos podem conter as mesmas sessões; programa vinculado é referência de planejamento, não filtro de execução."}),Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>egProOpenPdfReport("comparacao",{student:students.find(s=>String(s.id)===String(cycleComparison[0]?.studentId)),cycles:cycleComparison}),children:"PDF da comparação de ciclos"})]}),
              cycles.filter(c=>cycleArchived||!c.archived).length === 0
                ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum ciclo cadastrado. Crie um mesociclo para acompanhar fases e sugestões de progressão." })
                : cycles.filter(c=>cycleArchived||!c.archived).map(c => Z9.jsxs("article", {
                    style: { padding: 12, borderRadius: 10, border: "1px solid var(--sep-op)", background: "var(--bg-el)", marginBottom: 10 },
                    children: [
                      Z9.jsxs("div", { style: { display: "flex", justifyContent: "space-between", gap: 8 }, children: [Z9.jsx("strong", { children: c.name }), Z9.jsx("span", { className: "eg-badge eg-badge-info", children: `${c.phase} · ${c.weeks} sem` })] }),
                      Z9.jsx("p", { style: { fontSize: "0.82rem", color: "var(--label-2)", margin: "6px 0" }, children: c.suggestion }),
                      Z9.jsx("p",{children:`${c.programName||"Sem programa vinculado"} · ${c.startDate||"Sem data"} a ${c.endDate||"Sem data"} · v${c.version||1}${c.archived?" · Arquivado":""}`}),
                      Z9.jsxs("label",{children:[Z9.jsx("input",{type:"checkbox",checked:comparisonIds.includes(c.id),onChange:e=>{setCycleComparison(null);setComparisonIds(v=>e.target.checked?[...v.filter(x=>x!==c.id),c.id].slice(-2):v.filter(x=>x!==c.id));}})," Selecionar para comparação"]}),
                      Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:cycleBusy||c.archived,onClick:()=>openCycleEdit(c),children:"Editar ciclo"}),
                      Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:cycleBusy,onClick:()=>{setEditCycle(null);setCycleForm({...blankCycle(),...structuredClone(c),id:undefined,history:[],archived:false,name:c.name+" (cópia)"});setMsg("Cópia aberta no editor; salve para criar novo ciclo.");},children:"Duplicar ciclo"}),
                      Z9.jsx(EgPerfCycleTimeline,{cycle:c,sessions:cycleSessions}),
                      Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:cycleBusy,onClick:()=>toggleCycleArchive(c),children:c.archived?"Restaurar ciclo":"Arquivar ciclo"}),
                      c.history?.length>0 && Z9.jsxs("details",{children:[Z9.jsx("summary",{children:"Histórico de versões"}),c.history.map(h=>Z9.jsx("p",{children:`v${h.version} · ${h.name} · ${h.phase} · ${h.weeks} sem · ${h.startDate||"Sem data"} a ${h.endDate||"Sem data"}${h.suggestionApproved?" · Aprovada":""}`},h.version))]}),
                      c.suggestionApproved
                        ? Z9.jsx("span", { className: "eg-badge eg-badge-ok", children: "✓ Aprovada pelo profissional" })
                        : Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", disabled:cycleBusy||c.archived, onClick: () => approveCycleSuggestion(c), children: "Aprovar sugestão" })
                    ]
                  }, c.id))
            ]
          })
        ]
      })
    ]
  });
}



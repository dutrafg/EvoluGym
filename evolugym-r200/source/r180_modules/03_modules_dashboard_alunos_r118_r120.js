/* ==========================================================================
   EvoluGym Professional 2.0 — Módulos R118 (Dashboard), R119 (Perfil Unificado)
   e R120 (Gestão Avançada de Alunos)
   ========================================================================== */

/**
 * R118 — Dashboard Profissional com indicadores reais, agenda diária,
 * alunos que precisam de atenção, atividades recentes e atalhos rápidos.
 */
function EgProDashboard() {
  const { rows:rawRows, loading, error } = F9();
  const scope=egProUseScope();
  const [rawNativeStudents, setNativeStudents] = X9.useState([]);
  const [rawAgenda, setAgenda] = X9.useState([]);
  const [rawPrescriptions, setPrescriptions] = X9.useState([]);
  const [rawFeedbacks, setFeedbacks] = X9.useState([]);
  const [rawProSessions, setProSessions] = X9.useState([]);
  const [metaMap, setMetaMap] = X9.useState({});
  const [showConfig, setShowConfig] = X9.useState(false);
  const [showGuide,setShowGuide]=X9.useState(()=>localStorage.getItem("eg_pro_first_use_dismissed")!=="1");
  const [visibleKpis, setVisibleKpis] = X9.useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("eg_pro_dash_kpis") || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return ["activeStudents", "todayWorkouts", "reviewsDue", "adherence", "sessions30d", "prs"];
  });

  X9.useEffect(() => {
    let alive = true;
    const load=()=>Promise.all([
      egProGetAll("agenda").catch(() => []),
      egProGetAll("prescriptions").catch(() => []),
      egProGetAll("feedbacks").catch(() => []),
      egProGetAll("student_meta"),
      egProGetAll("sessions"),egProListAllStudents()
    ]).then(([ag, pr, fb, meta, sess, stus]) => {
      if (!alive) return;
      setAgenda(ag);
      setPrescriptions(pr);
      setFeedbacks(fb); setProSessions(sess);
      const map = {};
      for (const m of meta) map[m.studentId || m.id] = m;
      setMetaMap(map);setNativeStudents(stus);
    }).catch(()=>{if(alive){setNativeStudents([]);setMetaMap({});}});
    load();const unsub=egProOnSync(load);
    return () => { alive = false;unsub(); };
  }, []);

  const ids=egProScopedStudentIds(rawNativeStudents,metaMap,scope);
  const nativeStudents=rawNativeStudents.filter(s=>ids.has(String(s.id)));
  const rows=rawRows.filter(s=>ids.has(String(s.id)));
  const agenda=egProScopeRows(rawAgenda,ids);
  const prescriptions=egProScopeRows(rawPrescriptions,ids);
  const feedbacks=egProScopeRows(rawFeedbacks,ids);
  const proSessions=egProScopeRows(rawProSessions,ids);
  const todayIso = egProLocalDateIso();
  const activeStudents=rows.filter(r=>egProStudentStatus(r,metaMap[r.id])==="ativo");
  const archivedStudents=nativeStudents.filter(r=>egProStudentStatus(r,metaMap[r.id])!=="ativo");
  const blockedCount=archivedStudents.filter(r=>egProStudentStatus(r,metaMap[r.id])==="bloqueado").length;
  const todayAgenda = agenda.filter(a => a.date === todayIso);
  const validPro = proSessions.filter(s => (!s.status || s.status === "completed") && s.totalSetsDone > 0);
  const start30 = egProCalendarWindow(30, todayIso).fromDate;
  const recentPro = validPro.filter(s => s.date >= start30 && s.date <= todayIso);
  const completedToday = rows.reduce((s, r) => s + (r.todayCompleted || 0), 0) + validPro.filter(s => s.date === todayIso).length;
  const pendingToday = todayAgenda.filter(a => a.status === "scheduled").length;
  const sessions30d = rows.reduce((s, r) => s + (r.sessions || 0), 0) + recentPro.length;
  const adherence = egProCalcAdherence(agenda, 30);

  // Fichas vencidas ou próximas da revisão (próximos 7 dias)
  // Comparar datas civis: uma revisão em sete dias não muda ao longo do dia.
  const reviewOffset = date => egProValidCivilDate(date) ? (Date.parse(date+"T00:00:00Z")-Date.parse(todayIso+"T00:00:00Z"))/86400000 : NaN;
  const activeIds=new Set(activeStudents.map(s=>s.id));
  const reviewsDue = prescriptions.filter(p => {
    if (!p.active || !p.reviewDate || !activeIds.has(p.studentId)) return false;
    const diffDays = reviewOffset(p.reviewDate);
    return Number.isFinite(diffDays) && diffDays <= 7;
  });

  // Alunos que precisam de atenção (revisão vencida/próxima, falta recente ou desconforto informado)
  const attentionList = [];
  for (const r of activeStudents) {
    const reasons = [];
    const stuPresc = prescriptions.find(p => p.studentId === r.id && p.active);
    if (stuPresc && stuPresc.reviewDate) {
      const d = reviewOffset(stuPresc.reviewDate);
      if (d < 0) reasons.push(`Ficha vencida há ${Math.abs(d)}d`);
      else if (d <= 7) reasons.push(`Revisão em ${d}d`);
    }
    const recentMissed = agenda.filter(a => a.studentId === r.id && a.status === "missed").length;
    if (recentMissed > 0) reasons.push(`${recentMissed} falta(s) registrada(s)`);
    const recentDiscomfort = feedbacks.find(f => f.studentId === r.id && f.discomfort && Number(f.discomfortIntensity || 0) >= 5);
    if (recentDiscomfort) reasons.push(`Desconforto informado (${recentDiscomfort.discomfortLocation || "geral"})`);
    if (reasons.length) attentionList.push({ student: r, reasons });
  }

  const allKpis = [
    { id: "activeStudents", label: "Alunos ativos", value: loading ? "—" : String(activeStudents.length), sub: `${archivedStudents.length-blockedCount} inativo(s) · ${blockedCount} bloqueado(s)` },
    { id: "todayWorkouts", label: "Treinos de hoje", value: loading ? "—" : `${completedToday} / ${completedToday + pendingToday}`, sub: `${pendingToday} pendente(s) na agenda` },
    { id: "reviewsDue", label: "Revisões próximas / vencidas", value: String(reviewsDue.length), sub: "Janela de 7 dias" },
    { id: "adherence", label: "Aderência (30 dias)", value: adherence.adherencePct != null ? `${egProPctBr(adherence.adherencePct)}` : "Sem dados", sub: `${adherence.completed} concluído(s) de ${adherence.effectiveDenominator}` },
    { id: "sessions30d", label: "Sessões (30 dias)", value: loading ? "—" : String(sessions30d), sub: "Histórico consolidado" },
    { id: "prs", label: "Feedbacks registrados", value: String(feedbacks.length), sub: "Pós-treino e check-ins" }
  ];

  function toggleKpi(id) {
    setVisibleKpis(prev => {
      const next = prev.includes(id) ? (prev.length > 1 ? prev.filter(x => x !== id) : prev) : [...prev, id];
      localStorage.setItem("eg_pro_dash_kpis", JSON.stringify(next));
      return next;
    });
  }

  return Z9.jsxs("main", {
    id: "eg-main-content",
    className: "eg-pro-page",
    children: [
      Z9.jsxs("div", {
        className: "eg-pro-header",
        children: [
          Z9.jsxs("div", {
            children: [
              Z9.jsx("h1", { children: "Dashboard Operacional" }),
              Z9.jsx("p", { children: "Visão consolidada dos alunos, agenda do dia, revisões de ficha e aderência real." })
            ]
          }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx(hr, { className: "eg-btn eg-btn-primary", to: "/personal-local", children: "Ver alunos" }),
              Z9.jsx(hr, { className: "eg-btn", to: "/prescricao", children: "Nova ficha" }),
              Z9.jsx(hr, { className: "eg-btn", to: "/treinos", children: "Iniciar treino" }),
              Z9.jsx(hr, { className: "eg-btn", to: "/agenda", children: "Agenda" }),
              Z9.jsx("button", {
                type: "button",
                className: "eg-btn",
                onClick: () => setShowConfig(v => !v),
                "aria-expanded": showConfig,
                children: showConfig ? "Fechar indicadores" : "Personalizar"
              })
            ]
          })
        ]
      }),

      scope==="real"&&!loading&&!activeStudents.length&&showGuide&&Z9.jsxs("section",{className:"eg-card eg-first-use-guide",children:[
        Z9.jsx("h2",{children:"Comece em três passos"}),
        Z9.jsxs("ol",{children:[Z9.jsx("li",{children:Z9.jsx(hr,{to:"/personal-local",children:"Cadastrar aluno"})}),Z9.jsx("li",{children:Z9.jsx(hr,{to:"/prescricao",children:"Criar ou associar ficha"})}),Z9.jsx("li",{children:Z9.jsx(hr,{to:"/treinos",children:"Iniciar treinamento"})})]}),
        Z9.jsx("button",{className:"eg-btn eg-btn-sm",onClick:()=>{localStorage.setItem("eg_pro_first_use_dismissed","1");setShowGuide(false);},children:"Dispensar orientação"})
      ]}),
      error && Z9.jsx("div", { role: "alert", className: "eg-alert eg-alert-danger", children: "Não foi possível consultar os alunos no armazenamento local." }),

      showConfig && Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 16 },
        children: [
          Z9.jsx("h2", { style: { margin: "0 0 8px", fontSize: "0.95rem" }, children: "Indicadores exibidos no Dashboard" }),
          Z9.jsx("div", {
            className: "eg-pro-actions",
            children: allKpis.map(k => Z9.jsxs("label", {
              className: "eg-btn eg-btn-sm",
              style: { cursor: "pointer" },
              children: [
                Z9.jsx("input", {
                  type: "checkbox",
                  checked: visibleKpis.includes(k.id),
                  onChange: () => toggleKpi(k.id)
                }),
                k.label
              ]
            }, k.id))
          })
        ]
      }),

      Z9.jsx("section", {
        className: "eg-kpi-grid eg-dashboard-kpis",
        "aria-label": "Indicadores operacionais",
        children: allKpis.filter(k => visibleKpis.includes(k.id)).map(k => Z9.jsxs("article", {
          className: "eg-kpi-card",
          children: [
            Z9.jsx("span", { className: "eg-kpi-label", children: k.label }),
            Z9.jsx("strong", { className: "eg-kpi-value", children: k.value }),
            Z9.jsx("span", { className: "eg-kpi-sub", children: k.sub })
          ]
        }, k.id))
      }),

      Z9.jsxs("div", {
        className: "eg-grid-2",
        children: [
          // Agenda de hoje
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsxs("div", {
                className: "eg-card-head",
                children: [
                  Z9.jsx("h2", { children: `Agenda de hoje (${todayIso.split("-").reverse().join("/")})` }),
                  Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: "/agenda", children: "Abrir agenda" })
                ]
              }),
              todayAgenda.length === 0
                ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum atendimento agendado para hoje. Use a Agenda para programar sessões recorrentes ou avulsas." })
                : Z9.jsx("div", {
                    className: "eg-table-wrap",
                    children: Z9.jsxs("table", {
                      className: "eg-table",
                      children: [
                        Z9.jsx("thead", { children: Z9.jsxs("tr", { children: [Z9.jsx("th", { children: "Hora" }), Z9.jsx("th", { children: "Aluno" }), Z9.jsx("th", { children: "Situação" }), Z9.jsx("th", { children: "Ação" })] }) }),
                        Z9.jsx("tbody", {
                          children: todayAgenda.sort((a, b) => String(a.time || "").localeCompare(String(b.time || ""))).map(a => Z9.jsxs("tr", {
                            children: [
                              Z9.jsx("td", { children: a.time || "—" }),
                              Z9.jsx("td", { children: rows.find(r => r.id === a.studentId) ? egProStudentLabel(rows.find(r => r.id === a.studentId), rows) : (a.studentName || "Aluno não localizado") }),
                              Z9.jsx("td", { children: Z9.jsx("span", { className: `eg-badge ${a.status === "completed" ? "eg-badge-ok" : a.status === "missed" ? "eg-badge-danger" : "eg-badge-info"}`, children: a.status === "completed" ? "✓ Concluído" : a.status === "missed" ? "✕ Falta" : a.status === "canceled" ? "○ Cancelado" : a.status === "justified" ? "◐ Falta justificada" : "● Agendado" }) }),
                              Z9.jsx("td", { children: a.status==="scheduled" && activeIds.has(a.studentId) ? Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/aluno/${encodeURIComponent(a.studentId)}?appt=${encodeURIComponent(a.id)}`, children: "Iniciar atendimento" }) : "—" })
                            ]
                          }, a.id))
                        })
                      ]
                    })
                  })
            ]
          }),

          // Alunos que precisam de atenção
          Z9.jsxs("section", {
            className: "eg-card",
            children: [
              Z9.jsxs("div", {
                className: "eg-card-head",
                children: [
                  Z9.jsx("h2", { children: "Alunos que precisam de atenção" }),
                  Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: "/personal-local", children: "Ver todos" })
                ]
              }),
              attentionList.length === 0
                ? Z9.jsx("div", { className: "eg-empty", children: activeStudents.length ? "Nenhum alerta pendente para os alunos ativos." : "Cadastre seu primeiro aluno para acompanhar revisões, frequência e feedbacks." })
                : Z9.jsx("ul", {
                    style: { listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 },
                    children: attentionList.slice(0, 6).map(({ student, reasons }) => Z9.jsxs("li", {
                      style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 10, background: "var(--bg-el)", border: "1px solid var(--sep-op)" },
                      children: [
                        Z9.jsxs("div", {
                          children: [
                            Z9.jsx("strong", { children: student.name }),
                            Z9.jsx("div", { style: { fontSize: "0.8rem", color: "var(--label-2)" }, children: reasons.join(" · ") })
                          ]
                        }),
                        Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: `/alunos/${student.id}`, children: "Abrir perfil" })
                      ]
                    }, student.id))
                  })
            ]
          })
        ]
      }),

      // Acesso rápido aos alunos ativos (preservando dados reais do motor R111)
      Z9.jsxs("section", {
        className: "eg-card",
        style: { marginTop: 16 },
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h2", { children: "Atividades recentes e acesso rápido" }),
              Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: "/evolucao", children: "Evolução e Estatísticas" })
            ]
          }),
          activeStudents.length === 0
            ? Z9.jsx("div", { className: "eg-empty", children: "Sem alunos ativos cadastrados. Use Ver alunos para iniciar." })
            : Z9.jsx("div", {
                className: "eg-grid-3",
                children: activeStudents.slice(0, 6).map(r => {
                  const m = metaMap[r.id] || {};
                  return Z9.jsxs("article", {
                    style: { padding: 12, borderRadius: 12, border: "1px solid var(--sep-op)", background: "var(--bg-el)", display: "flex", flexDirection: "column", gap: 8 },
                    children: [
                      Z9.jsxs("div", {
                        style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 },
                        children: [
                          Z9.jsx("strong", { children: egProStudentLabel(r, rows) }),
                          Z9.jsx("span", { className: `eg-badge ${r.active ? "eg-badge-ok" : "eg-badge-neutral"}`, children: r.active ? "● Em treino" : `${(r.sessions || 0) + recentPro.filter(s => s.studentId === r.id).length} sessões/30d` })
                        ]
                      }),
                      m.reviewDate && Z9.jsx("div", { style: { fontSize: "0.78rem", color: "var(--label-2)" }, children: `Próxima revisão: ${m.reviewDate.split("-").reverse().join("/")}` }),
                      Z9.jsxs("div", {
                        className: "eg-pro-actions",
                        children: [
                          Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/treinos/${r.id}`, children: "Treinar" }),
                          Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: `/alunos/${r.id}`, children: "Perfil" }),
                          Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: `/evolucao/${r.id}`, children: "Evolução" })
                        ]
                      })
                    ]
                  }, r.id);
                })
              })
        ]
      })
    ]
  });
}

/**
 * R120 — Painel de gestão avançada de alunos (filtros, ordenação, datas de revisão
 * e arquivamento seguro) integrado ao módulo Alunos nativo da R111.
 */
function EgProStudentsPage() {
  const scope=egProUseScope();
  const { rows, loading } = F9();
  const [search, setSearch] = X9.useState("");
  const [statusFilter, setStatusFilter] = X9.useState("active");
  const [sortBy, setSortBy] = X9.useState("name");
  const [metaMap, setMetaMap] = X9.useState({});
  const [prescMap, setPrescMap] = X9.useState({});
  const [studentSessions, setStudentSessions] = X9.useState({});
  const [showCreate, setShowCreate] = X9.useState(false);
  const [newStu, setNewStu] = X9.useState({ name: "", goals: "", restrictions: "", notes: "" });
  const [stuMsg, setStuMsg] = X9.useState("");
  const [nameError,setNameError]=X9.useState("");
  const [busyStu, setBusyStu] = X9.useState(false);
  const busyStuRef=X9.useRef(false);
  const [extraRows, setExtraRows] = X9.useState([]);

  async function refreshStuList() {
    try {
      const list = await egProListAllStudents();
      setExtraRows(Array.isArray(list) ? list : []);
    } catch {}
  }

  X9.useEffect(() => { refreshStuList(); return egProOnSync(refreshStuList); }, []);

  function cancelNewStudent(){
    if(busyStuRef.current)return;
    if(Object.values(newStu).some(Boolean)&&!window.confirm("Descartar cadastro não salvo?"))return;
    setNewStu({name:"",goals:"",restrictions:"",notes:""});setNameError("");setShowCreate(false);requestAnimationFrame(()=>document.getElementById("eg-create-student-trigger")?.focus());
  }
  async function handleCreateStudent(e) {
    e.preventDefault();
    if (busyStuRef.current) return;
    const name=newStu.name.trim();
    const invalid=egProValidateNewStudentName(name);
    if(invalid){setNameError(invalid);document.getElementById("eg-new-stu-name")?.focus();return;}
    setNameError("");
    busyStuRef.current=true;setBusyStu(true);
    setStuMsg("");
    try {
      // Confirmar homônimo sem utilizar o nome como identidade, inclusive em cadastros arquivados.
      const existing=await egProListAllStudents();
      if(egProFindHomonyms(name,existing).length>0&&!window.confirm("Já existe um aluno com nome semelhante. Cadastrar outra pessoa com identidade própria?")){document.getElementById("eg-new-stu-name")?.focus();return;}
      await dCe({ name, goals: newStu.goals.trim(), restrictions: newStu.restrictions.trim(), notes: newStu.notes.trim() });
      setNewStu({ name: "", goals: "", restrictions: "", notes: "" });
      setShowCreate(false);
      setStuMsg("Aluno cadastrado com sucesso.");
      await refreshStuList();
    } catch (err) {
      setStuMsg(err?.message || "Erro ao cadastrar aluno.");
    } finally {
      busyStuRef.current=false;setBusyStu(false);
    }
  }

  async function handleArchiveStudent(stu) {
    if (!stu?.id || busyStu) return;
    setBusyStu(true);
    try {
      await i5(stu.id);
      setStuMsg(`Aluno "${stu.name}" arquivado.`);
      await refreshStuList();
    } catch (err) {
      setStuMsg(err?.message || "Erro ao arquivar aluno.");
    } finally {
      setBusyStu(false);
    }
  }

  X9.useEffect(() => {
    let alive = true;
    const load=()=>Promise.all([
      egProGetAll("student_meta").catch(() => []),
      egProGetAll("prescriptions").catch(() => []), egProGetAll("sessions").catch(() => [])
    ]).then(([metas, prescs, sess]) => {
      if (!alive) return;
      const mm = {};
      for (const m of metas) mm[m.studentId || m.id] = m;
      setMetaMap(mm);
      const pm = {};
      for (const p of prescs) if (p.active) pm[p.studentId] = p;
      setPrescMap(pm);
      const cutoff = egProCalendarWindow(30).fromDate, today = egProLocalDateIso();
      const counts = {}; for (const s of sess) if ((!s.status || s.status === "completed") && s.totalSetsDone > 0 && s.date >= cutoff && s.date <= today) counts[s.studentId] = (counts[s.studentId] || 0) + 1;
      setStudentSessions(counts);
    });
    load();const unsub=egProOnSync(load);
    return () => { alive = false;unsub(); };
  }, []);

  const nowMs = Date.now();
  const mergedRows = X9.useMemo(() => {
    const map = new Map();
    for (const r of rows || []) map.set(r.id, r);
    for (const s of extraRows || []) map.set(s.id, { ...(map.get(s.id)||{sessions:0}), id:s.id, name:s.name, goal:s.goals||s.goal||"", archived:egProStudentStatus(s,metaMap[s.id])!=="ativo",operationalStatus:egProStudentStatus(s,metaMap[s.id]) });
    return Array.from(map.values()).map(r => ({ ...r, sessions: (r.sessions || 0) + (studentSessions[r.id] || 0) }));
  }, [rows, extraRows, studentSessions,metaMap]);
  const scopedIds=egProScopedStudentIds(mergedRows,metaMap,scope);
  const filtered = mergedRows.filter(r=>scopedIds.has(String(r.id)))
    .filter(r => {
      if (search && !egProNormText(r.name).includes(egProNormText(search))) return false;
      const status=r.operationalStatus||egProStudentStatus(r,metaMap[r.id]);
      if(statusFilter==="active"&&status!=="ativo")return false;
      if(statusFilter==="inactive"&&status!=="inativo")return false;
      if(statusFilter==="blocked"&&status!=="bloqueado")return false;
      if (statusFilter === "review_due") {
        if(r.archived) return false;
        const rd = prescMap[r.id]?.reviewDate || metaMap[r.id]?.reviewDate;
        if (!rd) return false;
        return egProValidCivilDate(rd) && rd <= egProShiftCivilDate(egProLocalDateIso(),7);
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "sessions") return (b.sessions || 0) - (a.sessions || 0);
      if (sortBy === "review") {
        const ra = prescMap[a.id]?.reviewDate || metaMap[a.id]?.reviewDate || "9999-12-31";
        const rb = prescMap[b.id]?.reviewDate || metaMap[b.id]?.reviewDate || "9999-12-31";
        return ra.localeCompare(rb);
      }
      if (sortBy === "status") return Number(Boolean(a.archived)) - Number(Boolean(b.archived));
      return String(a.name || "").localeCompare(String(b.name || ""), "pt-BR");
    });

  return Z9.jsxs("div", {
    id: "eg-main-content",
    className: "eg-pro-page",
    children: [
      Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 18 },
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h1", { style: { fontSize: "1.28rem", margin: 0 }, children: "Alunos" }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx("span", { className: "eg-badge eg-badge-info", children: `${filtered.length} exibido(s)` }),
                  Z9.jsx("button", { type: "button", id:"eg-create-student-trigger",className: "eg-btn eg-btn-sm eg-btn-primary", disabled:busyStu,onClick: () => showCreate?cancelNewStudent():setShowCreate(true), "aria-expanded": showCreate, children: showCreate ? "Fechar" : "+ Novo aluno" })
                ]
              })
            ]
          }),
          stuMsg && Z9.jsx("div", { role: "status", className: "eg-alert eg-alert-ok", children: stuMsg }),
          showCreate && Z9.jsxs("form", {
            onSubmit: handleCreateStudent,noValidate:true,onKeyDown:e=>{if(e.key==="Escape"){e.preventDefault();cancelNewStudent();}},
            style: { padding: 12, marginBottom: 14, borderRadius: 12, border: "1px solid var(--acc-line)", background: "var(--bg-el)" },
            children: [
              Z9.jsxs("div", {
                className: "eg-grid-3",
                style: { marginBottom: 10 },
                children: [
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { htmlFor: "eg-new-stu-name", children: "Nome completo" }), Z9.jsx("input", { id: "eg-new-stu-name", autoFocus:true, className: "eg-input", required: true, maxLength:100, "aria-invalid":Boolean(nameError),"aria-describedby":nameError?"eg-new-stu-name-error":undefined,value: newStu.name, onChange: e => {setNewStu({ ...newStu, name: e.target.value });setNameError("");}, placeholder: "Nome do aluno" }), nameError&&Z9.jsx("span",{id:"eg-new-stu-name-error",role:"alert",className:"eg-field-error",children:nameError})] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { htmlFor: "eg-new-stu-goal", children: "Objetivo" }), Z9.jsx("input", { id: "eg-new-stu-goal", className: "eg-input", value: newStu.goals, onChange: e => setNewStu({ ...newStu, goals: e.target.value }), placeholder: "Ex.: Hipertrofia, força, saúde" })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { htmlFor: "eg-new-stu-rest", children: "Restrições" }), Z9.jsx("input", { id: "eg-new-stu-rest", className: "eg-input", value: newStu.restrictions, onChange: e => setNewStu({ ...newStu, restrictions: e.target.value }), placeholder: "Opcional" })] })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-sm eg-btn-primary", disabled: busyStu, children: busyStu ? "Salvando…" : "Cadastrar aluno" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", disabled:busyStu,onClick: cancelNewStudent, children: "Cancelar" })
                ]
              })
            ]
          }),
          Z9.jsxs("div", {
            className: "eg-grid-3",
            style: { marginBottom: 12 },
            children: [
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-stu-search", children: "Buscar aluno" }),
                  Z9.jsx("input", { id: "eg-stu-search", className: "eg-input", value: search, onChange: e => setSearch(e.target.value), placeholder: "Nome do aluno…" })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-stu-filter", children: "Filtro" }),
                  Z9.jsxs("select", {
                    id: "eg-stu-filter",
                    className: "eg-select",
                    value: statusFilter,
                    onChange: e => setStatusFilter(e.target.value),
                    children: [
                      Z9.jsx("option", { value: "active", children: "Ativos" }),
                      Z9.jsx("option", { value: "all", children: "Todos" }),
                      Z9.jsx("option",{value:"inactive",children:"Inativos"}),
                      Z9.jsx("option",{value:"blocked",children:"Bloqueados"}),
                      Z9.jsx("option", { value: "review_due", children: "Fichas vencidas ou revisão em 7d" })
                    ]
                  })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-stu-sort", children: "Ordenar por" }),
                  Z9.jsxs("select", {
                    id: "eg-stu-sort",
                    className: "eg-select",
                    value: sortBy,
                    onChange: e => setSortBy(e.target.value),
                    children: [
                      Z9.jsx("option", { value: "name", children: "Nome (A–Z)" }),
                      Z9.jsx("option", { value: "sessions", children: "Frequência (30 dias)" }),
                      Z9.jsx("option", { value: "review", children: "Próxima revisão" }),
                      Z9.jsx("option", { value: "status", children: "Status (ativos primeiro)" })
                    ]
                  })
                ]
              })
            ]
          }),
          !loading && filtered.length === 0 && Z9.jsxs("div",{className:"eg-empty",children:[Z9.jsx("p",{role:"status",children:"Nenhum aluno exibido. Ajuste os filtros ou cadastre um aluno."}),!showCreate&&Z9.jsx("button",{type:"button",className:"eg-btn",onClick:()=>setShowCreate(true),children:"Cadastrar primeiro aluno"})]}),
          !loading && filtered.length > 0 && Z9.jsx("div", {
            className:"eg-table-wrap eg-students-list",
            children: Z9.jsxs("table", {
              className: "eg-table",
              children: [
                Z9.jsx("thead", {
                  children: Z9.jsxs("tr", {
                    children: [
                      Z9.jsx("th", { children: "Aluno" }),
                      Z9.jsx("th", { children: "Status" }),
                      Z9.jsx("th", { children: "Ficha vigente" }),
                      Z9.jsx("th", { children: "Revisão" }),
                      Z9.jsx("th", { children: "Sessões / 30d" }),
                      Z9.jsx("th", { children: "Ações" })
                    ]
                  })
                }),
                Z9.jsx("tbody", {
                  children: filtered.map(r => {
                    const p = prescMap[r.id];
                    const rd = p?.reviewDate || metaMap[r.id]?.reviewDate || "";
                    const overdue = rd && Date.parse(rd) < nowMs;
                    return Z9.jsxs("tr", {
                      children: [
                        Z9.jsxs("td", {"data-label":"Aluno", children: [Z9.jsx("strong", { children: egProStudentLabel(r, mergedRows) }),egProIsDemoStudent(r.id,metaMap[r.id])&&Z9.jsx("span",{className:"eg-badge eg-badge-info eg-demo-badge",children:"Demonstrativo"})] }),
                        Z9.jsx("td", {"data-label":"Status", children: Z9.jsx("span", { className:`eg-badge ${r.operationalStatus==="bloqueado"?"eg-badge-danger":r.archived?"eg-badge-neutral":"eg-badge-ok"}`,children:egProStudentStatusLabel(r.operationalStatus||egProStudentStatus(r,metaMap[r.id])) }) }),
                        Z9.jsx("td", {"data-label":"Ficha vigente", children: p ? p.name : "Nativa / não vinculada" }),
                        Z9.jsx("td", {"data-label":"Revisão", children: rd ? Z9.jsx("span", { className: `eg-badge ${overdue ? "eg-badge-danger" : "eg-badge-info"}`, children: `${overdue ? "⚠ " : ""}${rd.split("-").reverse().join("/")}` }) : "—" }),
                        Z9.jsx("td", {"data-label":"Sessões / 30d", children: String(r.sessions || 0) }),
                        Z9.jsx("td", {"data-label":"Ações",
                          children: Z9.jsxs("div", {
                            className: "eg-pro-actions",
                            children: [
                              Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/alunos/${r.id}`, children: "Perfil unificado" }),
                              !r.archived && Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: `/treinos/${r.id}`, children: "Treinar" })
                            ]
                          })
                        })
                      ]
                    }, r.id);
                  })
                })
              ]
            })
          })
        ]
      }),
      /* R169 — Removida renderização duplicada da tela legada dTe */
    ]
  });
}

/**
 * R119 — Perfil Unificado do Aluno com 7 abas:
 * Resumo, Fichas, Agenda, Histórico, Evolução, Feedbacks e Dados pessoais.
 * Isolamento absoluto por student.id imutável.
 */
function EgUnifiedProfilePage() {
  const { id, area } = ft();
  const [tab, setTab] = X9.useState(() => (area === "treinos" || area === "aluno" ? "historico" : area === "evolucao" ? "evolucao" : "resumo"));
  const [student, setStudent] = X9.useState(null);
  const [loaded, setLoaded] = X9.useState(false);
  const defaultMeta = () => ({ frequencyTarget: 3, experience: "intermediario", reviewDate: "", restrictions: "", quickNotes: "" });
  const [meta, setMeta] = X9.useState(defaultMeta);
  const [metaLoadedId, setMetaLoadedId] = X9.useState(null);
  const [reportNoteDraft,setReportNoteDraft]=X9.useState("");
  const reportContextRef=X9.useRef(id);reportContextRef.current=id;
  const reportNoteBusy=X9.useRef(false);
  const [prescriptions, setPrescriptions] = X9.useState([]);
  const [agenda, setAgenda] = X9.useState([]);
  const [feedbacks, setFeedbacks] = X9.useState([]);
  const [checkins, setCheckins] = X9.useState([]);
  const [historyPro, setHistoryPro] = X9.useState([]);
  const [historyLimit, setHistoryLimit] = X9.useState(20);
  const [agendaLimit,setAgendaLimit]=X9.useState(15);
  const [showLegacy,setShowLegacy]=X9.useState(false);
  const [savedMsg, setSavedMsg] = X9.useState("");

  X9.useEffect(() => {
    let alive = true;
    setLoaded(false);
    // R194: nunca carregar o contexto do aluno anterior enquanto outro ID está em trânsito.
    setStudent(null); setMeta(defaultMeta()); setMetaLoadedId(null);setReportNoteDraft("");
    setPrescriptions([]); setAgenda([]); setFeedbacks([]); setCheckins([]); setHistoryPro([]); setHistoryLimit(20);setAgendaLimit(15);setShowLegacy(false); setSavedMsg("");
    egProListAllStudents().then(list => {
      if (!alive) return;
      setStudent(list.find(s => s.id === id) || null);
      setLoaded(true);
    }).catch(() => { if (alive) setLoaded(true); });
    Promise.all([
      egProGetAll("student_meta").catch(() => []),
      egProGetByStudent("prescriptions", id).catch(() => []),
      egProGetByStudent("agenda", id).catch(() => []),
      egProGetByStudent("feedbacks", id).catch(() => []),
      egProGetByStudent("checkins", id).catch(() => []),
      egProReadHistory(id).catch(() => [])
    ]).then(([metas, pr, ag, fb, ck, sess]) => {
      if (!alive) return;
      const found = metas.find(m => (m.studentId || m.id) === id);
      setMeta({ ...defaultMeta(), ...(found || {}) });
      setReportNoteDraft(String(found?.reportNote||""));
      setMetaLoadedId(id);
      setPrescriptions(pr);
      setAgenda(ag);
      setFeedbacks(fb.filter(f=>f.kind!==EG_PERF_PSE));
      setCheckins(ck.filter(c=>![EG_PERF_READY,EG_PERF_REST].includes(c.kind)));
      setHistoryPro(sess.filter(s => s.studentId === id && (!s.status || s.status === "completed") && s.totalSetsDone > 0).sort((a,b)=>String(b.finishedAt||b.date).localeCompare(String(a.finishedAt||a.date))));
    });
    return () => { alive = false; };
  }, [id]);

  // Histórico é consultado ao abrir sua subseção: a ferramenta legada pode
  // importar dentro do mesmo perfil sem alterar o ID ou a rota.
  X9.useEffect(()=>{
    if(tab!=="historico"||!id)return;
    let current=true;
    egProReadHistory(id).then(sess=>{
      if(current)setHistoryPro(sess.filter(s=>s.studentId===id&&(!s.status||s.status==="completed")&&s.totalSetsDone>0).sort((a,b)=>String(b.finishedAt||b.date).localeCompare(String(a.finishedAt||a.date))));
    }).catch(()=>{if(current)setSavedMsg("Não foi possível consultar o histórico. Reabra o perfil para tentar novamente.");});
    return()=>{current=false;};
  },[id,tab]);

  async function saveMeta(e) {
    e.preventDefault();
    if (metaLoadedId !== id || student?.id !== id) return;
    await egProPut("student_meta", { ...meta, id, studentId: id });
    setSavedMsg("Metadados do perfil salvos com segurança.");
    setTimeout(() => setSavedMsg(""), 3000);
  }

  // Parecer individual: atualizar somente a chave do aluno, sem sobrescrever outros dados do cadastro.
  async function saveReportNote(clear=false) {
    if(metaLoadedId!==id||student?.id!==id||reportNoteBusy.current)return;
    const targetId=id,value=clear?"":String(reportNoteDraft||"").trim().slice(0,1200);
    reportNoteBusy.current=true;
    try{
      await egProTx("student_meta","readwrite",store=>{
        const req=store.get(targetId);
        req.onsuccess=()=>{const prev=req.result;if(prev&&String(prev.studentId||prev.id)!==String(targetId)){store.transaction.abort();return;}store.put({...prev,id:targetId,studentId:targetId,reportNote:value,updatedAt:new Date().toISOString()});};
      });
      if(reportContextRef.current===targetId){setMeta(m=>({...m,reportNote:value}));setReportNoteDraft(value);setSavedMsg(clear?"Parecer individual limpo.":"Parecer individual salvo.");}
      egProNotifySync("student_meta");
    }catch(err){if(reportContextRef.current===targetId)setSavedMsg("Não foi possível salvar o parecer: "+err.message);}
    finally{reportNoteBusy.current=false;}
  }

  // No modo aluno restrito ou execução direta em /treinos/:id, exibe o motor nativo + barra de retorno
  if (area === "aluno") {
    return Z9.jsx(EgModoAlunoPage, {});
  }
  if ((!loaded || metaLoadedId !== id || (student && student.id !== id))) {
    return Z9.jsx("p", { role: "status", children: "Carregando perfil…" });
  }
  if (loaded && !student) {
    return Z9.jsx("div", { id: "eg-main-content", className: "eg-pro-page", children: Z9.jsxs("section", { className: "eg-card", role: "alert", children: [Z9.jsx("h1", { style: { marginTop: 0 }, children: "Aluno não encontrado" }), Z9.jsx("p", { style: { color: "var(--label-2)" }, children: "Nenhum aluno corresponde ao identificador informado na rota." }), Z9.jsx(hr, { className: "eg-btn eg-btn-primary", to: "/personal-local", children: "← Voltar para Alunos" })] }) });
  }

  const adherence = egProCalcAdherence(agenda, 30);
  const activePresc = prescriptions.find(p => p.active);
  const profileSections = [
    {
      id: "visao_geral",
      label: "Visão geral",
      subtabs: [
        ["resumo", "Resumo"],
        ["dados", "Dados pessoais"]
      ]
    },
    {
      id: "treinos",
      label: "Treinos",
      subtabs: [
        ["fichas", `Fichas (${prescriptions.length})`],
        ["programas", "Programas e ciclos"],
        ["agenda", `Agenda (${agenda.length})`]
      ]
    },
    {
      id: "evolucao_sec",
      label: "Evolução",
      subtabs: [
        ["evolucao", "Evolução"],
        ["estatisticas", "Estatísticas"],
        ["performance","Performance"],
        ["historico", "Histórico"]
      ]
    },
    {
      id: "mais",
      label: "Mais",
      subtabs: [
        ["feedbacks", `Feedbacks (${feedbacks.length + checkins.length})`],
        ["relatorios", "Relatórios PDF"]
      ]
    }
  ];
  const activeSection = profileSections.find(s => s.subtabs.some(([tid]) => tid === tab)) || profileSections[0];

  return Z9.jsxs("div", {
    id: "eg-main-content",
    className: "eg-pro-page",
    children: [
      Z9.jsxs("div", {
        className: "eg-pro-header",
        children: [
          Z9.jsxs("div", {
            children: [
              Z9.jsx("h1", { children: student ? student.name : "Perfil do Aluno" }),
              egProIsDemoStudent(id,meta)&&Z9.jsx("span",{className:"eg-badge eg-badge-info",children:"Demonstrativo"}),
              student&&egProStudentStatus(student,meta)!=="ativo"&&Z9.jsx("p",{className:"eg-muted",children:"Aluno "+egProStudentStatus(student,meta)+" — histórico preservado"}),
              Z9.jsx("p", { children: student ? `Objetivo: ${student.goals || student.goal || "Não informado"} · Experiência: ${meta.experience || "—"} · Frequência planejada: ${meta.frequencyTarget || 3}x/sem` : "Carregando contexto isolado do aluno…" })
            ]
          }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx("span",{className:`eg-badge ${egProStudentStatus(student,meta)==="bloqueado"?"eg-badge-danger":egProStudentStatus(student,meta)==="inativo"?"eg-badge-neutral":"eg-badge-ok"}`,children:egProStudentStatusLabel(egProStudentStatus(student,meta))}),
              Z9.jsx("button",{type:"button",className:"eg-btn",onClick:()=>setTab("dados"),children:"Alterar situação"}),
              egProStudentStatus(student,meta)==="ativo"&&Z9.jsx(hr,{className:"eg-btn eg-btn-primary",to:`/aluno/${encodeURIComponent(id)}`,children:"Iniciar atendimento"}),
              egProStudentStatus(student,meta)==="ativo" && Z9.jsx(hr, { className: "eg-btn", to: `/prescricao?student=${encodeURIComponent(id)}`, children: "Abrir no Construtor 3.0" }),
              Z9.jsx(hr, { className: "eg-btn", to: "/personal-local", children: "← Alunos" })
            ]
          })
        ]
      }),

      Z9.jsx("div", {
        className: "eg-tablist",
        role: "tablist",
        "aria-label": "Seções principais do perfil do aluno",
        "data-eg-profile-sections": "4",
        children: profileSections.map(sec => Z9.jsx("button", {
          type: "button",
          role: "tab",
          className: "eg-tab-btn",
          "aria-selected": activeSection.id === sec.id,
          onClick: () => setTab(sec.subtabs[0][0]),
          children: sec.label
        }, sec.id))
      }),
      activeSection.subtabs.length > 1 && Z9.jsx("div", {
        className: "eg-subtabs",
        role: "tablist",
        "aria-label": `Subseções de ${activeSection.label}`,
        children: activeSection.subtabs.map(([tid, label]) => Z9.jsx("button", {
          type: "button",
          role: "tab",
          className: `eg-btn eg-btn-sm ${tab === tid ? "eg-btn-primary" : ""}`,
          "aria-selected": tab === tid,
          onClick: () => setTab(tid),
          children: label
        }, tid))
      }),

      tab === "resumo" && Z9.jsxs("div", {
        children: [
          Z9.jsxs("section", {
            className: "eg-kpi-grid",
            children: [
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Ficha vigente" }), Z9.jsx("strong", { className: "eg-kpi-value", style: { fontSize: "1.05rem" }, children: activePresc ? activePresc.name : "Sem ficha Pro" }), Z9.jsx("span", { className: "eg-kpi-sub", children: activePresc?.reviewDate ? `Revisão: ${activePresc.reviewDate.split("-").reverse().join("/")}` : "Sem data de revisão" })] }),
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Aderência (30d)" }), Z9.jsx("strong", { className: "eg-kpi-value", children: adherence.adherencePct != null ? `${egProPctBr(adherence.adherencePct)}` : "—" }), Z9.jsx("span", { className: "eg-kpi-sub", children: `${adherence.completed} de ${adherence.effectiveDenominator} sessões` })] }),
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Frequência planejada" }), Z9.jsx("strong", { className: "eg-kpi-value", children: `${meta.frequencyTarget || 3}x/sem` }), Z9.jsx("span", { className: "eg-kpi-sub", children: `Realizada: ${egProNumberBr(adherence.weeklyFreq)}x/sem` })] }),
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Feedbacks / Check-ins" }), Z9.jsx("strong", { className: "eg-kpi-value", children: String(feedbacks.length + checkins.length) }), Z9.jsx("span", { className: "eg-kpi-sub", children: "Acompanhamento individual" })] })
            ]
          }),
          Z9.jsxs("form", {
            className: "eg-card",
            onSubmit: saveMeta,
            children: [
              Z9.jsx("h2", { style: { margin: "0 0 12px", fontSize: "1rem" }, children: "Contexto operacional, revisão e restrições" }),
              savedMsg && Z9.jsx("div", { className: "eg-alert eg-alert-ok", role: "status", children: savedMsg }),
              Z9.jsxs("div", {
                className: "eg-grid-3",
                children: [
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Experiência" }), Z9.jsxs("select", { className: "eg-select", value: meta.experience || "intermediario", onChange: e => setMeta({ ...meta, experience: e.target.value }), children: [Z9.jsx("option", { value: "iniciante", children: "Iniciante" }), Z9.jsx("option", { value: "intermediario", children: "Intermediário" }), Z9.jsx("option", { value: "avancado", children: "Avançado" })] })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Frequência planejada (x/sem)" }), Z9.jsx("input", { type: "number", min: 1, max: 14, className: "eg-input", value: meta.frequencyTarget || 3, onChange: e => setMeta({ ...meta, frequencyTarget: Number(e.target.value) || 1 }) })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Próxima revisão da ficha" }), Z9.jsx("input", { type: "date", className: "eg-input", value: meta.reviewDate || "", onChange: e => setMeta({ ...meta, reviewDate: e.target.value }) })] })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-grid-2",
                style: { marginTop: 12 },
                children: [
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Restrições e cuidados" }), Z9.jsx("textarea", { className: "eg-textarea", value: meta.restrictions || "", onChange: e => setMeta({ ...meta, restrictions: e.target.value }), placeholder: "Limitações articulares, adaptações de equipamento…" })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Observações rápidas do profissional" }), Z9.jsx("textarea", { className: "eg-textarea", value: meta.quickNotes || "", onChange: e => setMeta({ ...meta, quickNotes: e.target.value }), placeholder: "Preferências de horário, foco do ciclo atual…" })] })
                ]
              }),
              Z9.jsx("div", { style: { marginTop: 12 }, children: Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-primary", disabled: metaLoadedId !== id, children: "Salvar contexto do aluno" }) })
            ]
          })
        ]
      }),

      tab === "fichas" && Z9.jsxs("section", {
        className: "eg-card",
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h2", { children: "Fichas prescritas e versões" }),
              Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/prescricao?student=${encodeURIComponent(id)}`, children: "+ Nova / editar ficha" })
            ]
          }),
          prescriptions.length === 0
            ? Z9.jsx("div", { className: "eg-empty", children: "Nenhuma ficha criada no Construtor 3.0 para este aluno ainda." })
            : Z9.jsx("div", {
                className: "eg-grid-2",
                children: prescriptions.map(p => {
                  const summary = egProAnalyzePrescription(p);
                  return Z9.jsxs("article", {
                    style: { padding: 12, borderRadius: 12, border: "1px solid var(--sep-op)", background: "var(--bg-el)" },
                    children: [
                      Z9.jsxs("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }, children: [Z9.jsx("strong", { children: p.name }), Z9.jsx("span", { className: `eg-badge ${p.active ? "eg-badge-ok" : "eg-badge-neutral"}`, children: p.active ? "● Vigente" : `Histórico · v${p.version || 1}` })] }),
                      Z9.jsx("p", { style: { fontSize: "0.82rem", color: "var(--label-2)", margin: "6px 0" }, children: `${(p.days || []).length} dia(s) · ${summary.exerciseCount} exercícios · ${summary.workingSets} séries de trabalho · ~${summary.estDurationMin} min${p.sourceProgramName ? ` · Origem: ${p.sourceProgramName}` : ""}` }),
                      Z9.jsxs("div", {
                        className: "eg-pro-actions",
                        children: [
                          Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/prescricao?student=${encodeURIComponent(id)}&prescriptionId=${encodeURIComponent(p.id)}`, children: "Editar ficha" }),
                          egProStudentStatus(student,meta)==="ativo" && Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: `/aluno/${encodeURIComponent(id)}?prescriptionId=${encodeURIComponent(p.id)}`, children: "Iniciar atendimento" }),
                          !p.active && Z9.jsx("button", {
                            type: "button",
                            className: "eg-btn eg-btn-sm",
                            onClick: async () => {
                              await egProSetActivePrescriptionAtomic(id, p.id);
                              setSavedMsg(`Ficha "${p.name}" definida como vigente.`);
                              const fresh = await egProGetByStudent("prescriptions", id).catch(() => []);
                              setPrescriptions(fresh);
                            },
                            children: "Tornar vigente"
                          }),
                          Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => egProOpenPdfReport("ficha", { student, prescription: p }), children: "PDF da ficha" }),
                          Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>egProShareFicha(student,p),children:"Compartilhar ficha de treino"}),
                          Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>egProDownloadCsv(egProCsvPrescription(p),"EvoluGym-Ficha.csv"),children:"CSV da ficha"})
                        ]
                      })
                    ]
                  }, p.id);
                })
              })
        ]
      }),

      tab === "agenda" && Z9.jsxs("section", {
        className: "eg-card",
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h2", { children: "Agenda e frequência do aluno" }),
              Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: "/agenda?student="+encodeURIComponent(id), children: "Gerenciar na Agenda" })
            ]
          }),
          agenda.length === 0
            ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum agendamento vinculado a este aluno." })
            : Z9.jsx("ul", {
                style: { listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 },
                children: [...agenda].sort((a,b)=>(a.date+" "+(a.time||"")).localeCompare(b.date+" "+(b.time||""))).slice(0, agendaLimit).map(a => Z9.jsxs("li", {
                  "data-profile-appointment-id":a.id,
                  style: { display: "flex", justifyContent: "space-between", padding: "8px 10px", borderRadius: 8, background: "var(--bg-el)", border: "1px solid var(--sep-op)" },
                  children: [
                    Z9.jsx("span", { children: `${egProFmtDateBr(a.date)} ${a.time || ""} · ${a.title || "Sessão"}` }),
                    Z9.jsx("span", { className: "eg-badge eg-badge-info", children: a.status })
                  ]
                }, a.id))
              }),
          agenda.length>agendaLimit && Z9.jsx("button",{type:"button",className:"eg-btn",onClick:()=>setAgendaLimit(v=>v+15),children:"Mostrar mais agendamentos"})
        ]
      }),

      tab === "historico" && Z9.jsxs("section", { className: "eg-card", "data-eg-pro-history": true,
        children: [
          Z9.jsx("h2", { children: "Histórico de atendimentos presenciais e importações" }),
          Z9.jsxs("div",{className:"eg-pro-actions",children:[Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>egProDownloadCsv(egProCsvSeries(historyPro),"EvoluGym-Historico.csv"),children:"CSV Histórico"}),Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>egProOpenPdfReport("historico",{student,sessions:historyPro}),children:"PDF Histórico"})]}),
          Z9.jsx("p", { className: "eg-muted", children: `${historyPro.length} sessão(ões) concluída(s) deste aluno. Abra uma sessão para ver os registros reais.` }),
          ...historyPro.slice(0, historyLimit).map(sess => Z9.jsxs("details", { style: { borderBottom: "1px solid var(--sep-op)", padding: "10px 0" }, "data-session-id": sess.id, children: [
            Z9.jsx("summary", { children: `${egProFmtDateBr(sess.date)} · ${sess.dayLabel || "Treino"} · ${sess.totalSetsDone} séries · ${egFmtWeight(sess.totalVolumeKg || 0, W6().weightUnit)}` }),
            Z9.jsx("p", { className: "eg-muted", children: sess.source==="legacy-import"?"Histórico importado · sem ficha ou compromisso vinculado":`${sess.prescriptionName || "Ficha"} · v${sess.prescriptionVersion || 1}` }),
            Z9.jsx("button", {type:"button", className:"eg-btn eg-btn-sm", onClick:()=>egProOpenPdfReport("sessao", {student, session:sess}), children:"PDF da sessão executada"}),
            sess.source!=="legacy-import"&&egPerfValidSession(sess)&&Z9.jsx(EgPerfPseForm,{studentId:id,session:sess}),
            ...(sess.exercises || []).filter(ex => (ex.sets || []).some(st => st.done)).map(ex => Z9.jsxs("div", { style: { padding: 6 }, children: [
              Z9.jsx("strong", { children: ex.executedName || ex.originalName || ex.name || "Exercício" }),
              Z9.jsx("p", { children: ex.sets.filter(st => st.done).map(st => egProHistorySetText(ex,st,W6().weightUnit,W6().distanceUnit)).join(" · ") })
            ] }, ex.exerciseId || ex.id || ex.name))
          ] }, sess.id)),
          historyLimit < historyPro.length && Z9.jsx("button", { type:"button", className:"eg-btn", onClick:()=>setHistoryLimit(v=>v+20), children:"Mostrar mais sessões" })
        ] }),
      tab === "dados" && Z9.jsxs("div", {style:{display:"grid",gap:14},children:[
        Z9.jsxs("details",{className:"eg-card",children:[Z9.jsx("summary",{children:`Avaliações externas EDX (${(meta.externalAssessments||[]).length})`}),...(meta.externalAssessments||[]).map(r=>Z9.jsxs("details",{children:[Z9.jsx("summary",{children:r.sourceApp+" · "+egProFmtDateBr(r.date)}),Z9.jsx("ul",{children:Object.entries(r.measures||{}).map(([k,v])=>Z9.jsx("li",{children:`${k}: ${v} ${r.units?.[k]||""}`},k))})]},r.id)),Z9.jsx(hr,{className:"eg-btn eg-btn-sm",to:"/settings",children:"Importar avaliação nas Configurações"})]}),
        Z9.jsx(EgProStudentProForm,{studentId:id,student,meta,onSaved:(updated,native)=>{
          setMeta(updated);if(native)setStudent(native);setSavedMsg("Cadastro profissional atualizado e sincronizado.");egProNotifySync("student_meta");
        }}),
        egProStudentStatus(student,meta)==="ativo" && Z9.jsxs("section",{className:"eg-card",children:[
          Z9.jsx("h2",{children:"Ferramentas de histórico legado"}),
          Z9.jsx("p",{className:"eg-muted",children:"Use estas ferramentas somente para importar ou exportar registros antigos e backup individual. As sessões profissionais e o histórico importado ficam nas abas Histórico e Evolução."}),
          Z9.jsx("button",{type:"button",className:"eg-btn","aria-expanded":showLegacy,onClick:()=>setShowLegacy(v=>!v),children:showLegacy?"Ocultar ferramentas legadas":"Abrir ferramentas legadas"}),
          showLegacy && Z9.jsx(ZTe,{})
        ]})
      ]}),
      tab==="performance"&&Z9.jsx(EgPerfPanel,{key:id,student,meta}),
      (tab==="evolucao" || tab==="estatisticas") && Z9.jsx(EgProEvolutionPage,{key:id+"-"+tab,lockedStudentId:id,view:tab,profileStudent:student,profileMeta:meta}),

      tab === "programas" && Z9.jsxs("section", {
        className: "eg-card",
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h2", { children: "Programas e ciclos vinculados" }),
              Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: "/programas", children: "Abrir biblioteca de programas" })
            ]
          }),
          prescriptions.length === 0
            ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum programa ou ficha atribuída a este aluno." })
            : prescriptions.map(p => Z9.jsxs("div", {
                style: { padding: 10, borderRadius: 10, border: "1px solid var(--sep-op)", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" },
                children: [
                  Z9.jsxs("div", {
                    children: [
                      Z9.jsx("strong", { children: `${p.name} (v${p.version || 1})` }),
                      Z9.jsx("div", { className: "eg-muted", style: { fontSize: "0.82rem" }, children: `${(p.days || []).length} dia(s) · Início: ${p.startDate || "—"} · Revisão: ${p.reviewDate || "—"}` })
                    ]
                  }),
                  Z9.jsxs("div", {
                    className: "eg-pro-actions",
                    children: [
                      Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: `/prescricao?student=${encodeURIComponent(id)}&prescriptionId=${encodeURIComponent(p.id)}`, children: "Editar prescrição" }),
                      Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: `/treinos?student=${encodeURIComponent(id)}&prescriptionId=${encodeURIComponent(p.id)}`, children: "Iniciar treino" })
                    ]
                  })
                ]
              }, p.id))
        ]
      }),


      tab === "relatorios" && Z9.jsxs("section", {
        className: "eg-card",
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h2", { children: "Relatórios profissionais em PDF (A4 · 2–4 páginas)" }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx("button", {
                    type: "button", className: "eg-btn eg-btn-sm eg-btn-primary",
                    onClick: async () => {
                      const period = (typeof W6 === "function" ? W6().statsPeriod : 30) || 30;
                      const stuSess = await egProReadHistory(id).catch(() => []);
                      egProOpenPdfReport("evolucao", {
                        student: student || { id, name: meta.fullName || "Aluno" },
                        meta,
                        periodDays: period,
                        adherence: egProCalcAdherence(agenda, period),
                        sessions: stuSess
                      });
                    },
                    children: "Gerar PDF de Evolução (A4)"
                  }),
                  Z9.jsx("button", {
                    type: "button", className: "eg-btn eg-btn-sm",
                    onClick: () => {
                      const period = (typeof W6 === "function" ? W6().statsPeriod : 30) || 30;
                      egProOpenPdfReport("aderencia", {
                        student: student || { id, name: meta.fullName || "Aluno" },
                        periodDays: period,
                        adherence: egProCalcAdherence(agenda, period),
                        agenda
                      });
                    },
                    children: "Gerar PDF de Aderência"
                  })
                ]
              })
            ]
          }),
          Z9.jsxs("div",{className:"eg-field",children:[
            Z9.jsx("label",{htmlFor:"eg-pro-report-note",children:"Parecer individual do aluno"}),
            Z9.jsx("textarea",{id:"eg-pro-report-note",className:"eg-input",rows:4,maxLength:1200,disabled:metaLoadedId!==id,value:reportNoteDraft,onChange:e=>setReportNoteDraft(e.target.value),placeholder:"Observações profissionais para o relatório deste aluno"}),
            Z9.jsx("p",{className:"eg-muted",children:"Salve para usar no PDF deste aluno. Sem parecer individual, vale o parecer padrão das configurações; a privacidade sempre prevalece."}),
            Z9.jsxs("div",{className:"eg-pro-actions",children:[Z9.jsx("button",{type:"button",className:"eg-btn",disabled:metaLoadedId!==id,onClick:()=>saveReportNote(),children:"Salvar parecer individual"}),Z9.jsx("button",{type:"button",className:"eg-btn",disabled:metaLoadedId!==id,onClick:()=>saveReportNote(true),children:"Limpar parecer individual"})]})
          ]}),
          savedMsg&&Z9.jsx("p",{role:"status",className:"eg-alert",children:savedMsg}),
          Z9.jsx("p", { className: "eg-muted", children: "Gera o relatório visual resumido em fundo branco (2 a 4 páginas A4) com gráficos vetoriais SVG, evolução por divisão, distribuição muscular, parecer técnico e critérios de cálculo." })
        ]
      }),

      tab === "feedbacks" && Z9.jsxs("section", {
        className: "eg-card",
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h2", { children: "Feedbacks pós-treino e check-ins periódicos" }),
              Z9.jsx(hr, { className: "eg-btn eg-btn-sm eg-btn-primary", to: "/agenda", children: "Registrar feedback / check-in" })
            ]
          }),
          feedbacks.length === 0 && checkins.length === 0
            ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum feedback ou check-in registrado para este aluno." })
            : Z9.jsxs("div", {
                className: "eg-grid-2",
                children: [
                  Z9.jsxs("div", {
                    children: [
                      Z9.jsx("h3", { style: { fontSize: "0.92rem", marginTop: 0 }, children: `Pós-treino (${feedbacks.length})` }),
                      feedbacks.map(f => Z9.jsxs("article", {
                        style: { padding: 10, borderRadius: 10, border: "1px solid var(--sep-op)", background: "var(--bg-el)", marginBottom: 8 },
                        children: [
                          Z9.jsx("strong", { children: `${f.date || "—"} · Esforço ${f.effort}/10 · Disposição ${f.disposition}/10` }),
                          f.discomfort && Z9.jsx("div", { style: { fontSize: "0.8rem", color: "var(--eg-warn)" }, children: `Desconforto informado: ${f.discomfortLocation || "não especificado"} (intensidade ${f.discomfortIntensity || "—"}/10)` }),
                          f.notes && Z9.jsx("p", { style: { fontSize: "0.82rem", margin: "4px 0 0", color: "var(--label-2)" }, children: f.notes })
                        ]
                      }, f.id))
                    ]
                  }),
                  Z9.jsxs("div", {
                    children: [
                      Z9.jsx("h3", { style: { fontSize: "0.92rem", marginTop: 0 }, children: `Check-ins periódicos (${checkins.length})` }),
                      checkins.map(c => Z9.jsxs("article", {
                        style: { padding: 10, borderRadius: 10, border: "1px solid var(--sep-op)", background: "var(--bg-el)", marginBottom: 8 },
                        children: [
                          Z9.jsx("strong", { children: `${c.date || "—"} · Recuperação ${c.recovery}/10 · Aderência ${c.adherence}/10` }),
                          c.difficulties && Z9.jsx("div", { style: { fontSize: "0.82rem", color: "var(--label-2)" }, children: `Dificuldades: ${c.difficulties}` }),
                          c.notes && Z9.jsx("p", { style: { fontSize: "0.82rem", margin: "4px 0 0", color: "var(--label-2)" }, children: c.notes })
                        ]
                      }, c.id))
                    ]
                  })
                ]
              })
        ]
      })
    ]
  });
}


/**
 * R153 — Formulário de Cadastro Profissional de Alunos em 3 seções compactas:
 * 1) Dados pessoais (idade calculada automaticamente, bloqueio de datas futuras)
 * 2) Informações físicas básicas (peso corporal com histórico por data sem sobrescrever)
 * 3) Perfil de treinamento (objetivo, nível, frequência, tempo, equipamentos, restrições)
 * Somente o nome é obrigatório.
 */
function EgProStudentProForm({ studentId, student, meta, onSaved }) {
  const loadForm=()=>({...egProNormalizeStudentMeta(meta,student),fullName:student?.name||meta.fullName||"",status:egProStudentStatus(student,meta)});
  const [form, setForm] = X9.useState(loadForm);
  const [newW, setNewW] = X9.useState("");
  const [newWDate, setNewWDate] = X9.useState(() => egProLocalDateIso());
  const [newWNote, setNewWNote] = X9.useState("");
  const [err, setErr] = X9.useState("");
  const [ok, setOk] = X9.useState("");
  const [busyProfile,setBusyProfile]=X9.useState(false);
  const busyProfileRef=X9.useRef(false);
  const cfg = typeof W6 === "function" ? W6() : {};
  const wUnit = cfg.weightUnit === "lb" ? "lb" : "kg";

  X9.useEffect(() => {
    setForm(loadForm());
  }, [studentId, meta, student]);

  const age = egProCalcAge(form.birthDate);
  function discardForm() {
    if(busyProfileRef.current)return;
    const original=loadForm();
    const dirty=JSON.stringify(form)!==JSON.stringify(original)||Boolean(newW||newWNote);
    if(dirty&&!window.confirm("Descartar alterações não salvas?"))return;
    setForm(original);setNewW("");setNewWNote("");setErr("");setOk(dirty?"Alterações descartadas.":"Nenhuma alteração pendente.");
  }

  async function handleSave(ev) {
    ev.preventDefault();
    if(busyProfileRef.current)return;
    setErr(""); setOk("");
    const normalized = egProNormalizeStudentMeta({ ...form, id: studentId, studentId }, student);
    const errs = egProValidateStudentMeta(normalized);
    if(!String(form.fullName||"").trim() || String(form.fullName).trim().length>100) errs.push("Informe um nome completo de até 100 caracteres.");
    if(form.heightCm!==null && form.heightCm!=="" && (!Number.isFinite(Number(form.heightCm))||Number(form.heightCm)<90||Number(form.heightCm)>250))errs.push("Altura deve estar entre 90 cm e 250 cm.");
    if (errs.length) { setErr(errs.join(" ")); return; }
    try {
      if(egProStudentStatus(student,meta)!==normalized.status&&!window.confirm(normalized.status==="ativo"?"Reativar ou desbloquear aluno? Histórico e ID mantidos.":"Alterar situação para "+egProStudentStatusLabel(normalized.status)+"? Fichas, agenda e histórico serão preservados. Não será possível iniciar novo atendimento."))return;
      busyProfileRef.current=true;setBusyProfile(true);
      const result=await egProSaveStudentProfile(normalized);
      setOk("Dados profissionais salvos localmente.");
      onSaved && onSaved(result.meta,result.student);
    } catch (e) {
      setErr(e?.message || "Erro ao salvar cadastro profissional.");
    }finally{busyProfileRef.current=false;setBusyProfile(false);}
  }

  async function handleAddWeight() {
    if(busyProfileRef.current)return;
    setErr(""); setOk("");
    try {
      if(JSON.stringify(form)!==JSON.stringify(loadForm()))throw new Error("Salve ou cancele as alterações do cadastro antes de registrar a pesagem.");
      busyProfileRef.current=true;setBusyProfile(true);
      const updated = egProAppendBodyweight(loadForm(), newW, wUnit, newWDate, newWNote);
      updated.id = studentId;
      updated.studentId = studentId;
      await egProPut("student_meta", updated);
      setForm(updated);
      setNewW(""); setNewWNote("");
      setOk("Nova pesagem registrada no histórico sem sobrescrever medições anteriores.");
      onSaved && onSaved(updated);
    } catch (e) {
      setErr(e?.message || "Não foi possível registrar o peso corporal.");
    }finally{busyProfileRef.current=false;setBusyProfile(false);}
  }

  const upd = (k2, v2) => setForm(prev => ({ ...prev, [k2]: v2 }));

  return Z9.jsxs("form", {
    className: "eg-card eg-student-professional-form",
    onSubmit: handleSave,
    style: { display: "grid", gap: 14 },
    children: [
      Z9.jsxs("div", {
        className: "eg-card-head",
        children: [
          Z9.jsx("h2", { children: "Cadastro Profissional do Aluno (R153)" }),
          Z9.jsx("span", { className: "eg-muted", style: { fontSize: "0.8rem" }, children: "Somente o nome é obrigatório · UUID imutável preservado" })
        ]
      }),
      Z9.jsxs("fieldset", {
        style: { border: "1px solid var(--sep-op)", borderRadius: 10, padding: 12, display: "grid", gap: 10 },
        children: [
          Z9.jsx("legend", { style: { fontWeight: 700, padding: "0 6px" }, children: "1. Dados pessoais" }),
          Z9.jsxs("div", {
            className: "eg-fields",
            children: [
              Z9.jsxs("label", { children: ["Nome completo", Z9.jsx("input", { required:true,maxLength:100,value:form.fullName,onChange:e=>upd("fullName",e.target.value) })] }),
              Z9.jsxs("label", { children: ["Nome preferencial", Z9.jsx("input", { maxLength: 80, value: form.preferredName, onChange: e => upd("preferredName", e.target.value), placeholder: "Como prefere ser chamado" })] }),
              Z9.jsxs("label", { children: [`Data de nascimento${age != null ? ` (${age} anos)` : ""}`, Z9.jsx("input", { type: "date", max: egProLocalDateIso(), value: form.birthDate, onChange: e => upd("birthDate", e.target.value) })] }),
              Z9.jsxs("label", {
                children: [
                  "Sexo (opcional)",
                  Z9.jsxs("select", {
                    value: form.sex, onChange: e => upd("sex", e.target.value),
                    children: [
                      Z9.jsx("option", { value: "", children: "Não informado" }),
                      Z9.jsx("option", { value: "Feminino", children: "Feminino" }),
                      Z9.jsx("option", { value: "Masculino", children: "Masculino" }),
                      Z9.jsx("option", { value: "Outro", children: "Outro" })
                    ]
                  })
                ]
              }),
              Z9.jsxs("label", { children: ["Telefone", Z9.jsx("input", { maxLength: 30, value: form.phone, onChange: e => upd("phone", e.target.value), placeholder: "(00) 00000-0000" })] }),
              Z9.jsxs("label", { children: ["E-mail", Z9.jsx("input", { type: "email", maxLength: 100, value: form.email, onChange: e => upd("email", e.target.value), placeholder: "aluno@email.com" })] }),
              Z9.jsxs("label", { children: ["Início do acompanhamento", Z9.jsx("input", { type: "date", max: egProLocalDateIso(), value: form.startDate, onChange: e => upd("startDate", e.target.value) })] }),
              Z9.jsxs("label", {
                children: [
                  "Situação",
                  Z9.jsx("select", {
                    "aria-label":"Situação", value: form.status, onChange: e => setForm(prev=>({...prev,status:e.target.value,statusReason:""})),
                    children: EG_PRO_STATUS_OPTIONS.map(o => Z9.jsx("option", { value: o.id, children: o.label }, o.id))
                  })
                ]
              }),
              Z9.jsxs("label",{children:["Motivo da alteração (opcional)",Z9.jsx("input",{maxLength:300,value:form.statusReason||"",onChange:e=>upd("statusReason",e.target.value)})]}),
              Z9.jsx("p",{className:"eg-muted",children:form.statusChangedAt?"Última alteração da situação: "+new Date(form.statusChangedAt).toLocaleString("pt-BR"):"Última alteração da situação: não registrada"})
            ]
          })
        ]
      }),
      Z9.jsxs("fieldset", {
        style: { border: "1px solid var(--sep-op)", borderRadius: 10, padding: 12, display: "grid", gap: 10 },
        children: [
          Z9.jsx("legend", { style: { fontWeight: 700, padding: "0 6px" }, children: "2. Informações físicas básicas e histórico de peso" }),
          Z9.jsxs("div", {
            className: "eg-fields",
            children: [
              Z9.jsxs("label", { children: ["Altura (cm)", Z9.jsx("input", { type: "number", min: 90, max: 250, step: "0.5", value: form.heightCm ?? "", onChange: e => upd("heightCm", e.target.value ? Number(e.target.value) : null) })] }),
              Z9.jsxs("div", { children: [Z9.jsx("span", { className: "eg-muted", style: { fontSize: "0.82rem" }, children: "Peso corporal atual" }), Z9.jsx("div", { style: { fontSize: "1.15rem", fontWeight: 700, marginTop: 4 }, children: form.bodyweightKg != null ? egFmtWeight(form.bodyweightKg, wUnit) : "Não registrado" })] })
            ]
          }),
          Z9.jsxs("div", {
            className: "eg-actions",
            children: [
              Z9.jsx("input", { type: "number", step: "0.1", placeholder: `Novo peso (${wUnit})`, value: newW, onChange: e => setNewW(e.target.value), style: { maxWidth: 160 } }),
              Z9.jsx("input", { type: "date", max: egProLocalDateIso(), value: newWDate, onChange: e => setNewWDate(e.target.value), style: { maxWidth: 160 } }),
              Z9.jsx("input", { placeholder: "Observação opcional", value: newWNote, onChange: e => setNewWNote(e.target.value), style: { flex: 1, minWidth: 140 } }),
              Z9.jsx("button", { type: "button", className: "eg-secondary", disabled: !newW||busyProfile, onClick: handleAddWeight, children: "Registrar pesagem" })
            ]
          }),
          form.weightHistory.length > 0 && Z9.jsx("div", {
            className: "eg-muted",
            style: { fontSize: "0.8rem" },
            children: `Histórico (${form.weightHistory.length}): ` + form.weightHistory.slice(-5).map(h => `${egProFmtDateBr(h.date)}: ${egFmtWeight(h.weightKg, wUnit)}`).join(" · ")
          })
        ]
      }),
      Z9.jsxs("fieldset", {
        style: { border: "1px solid var(--sep-op)", borderRadius: 10, padding: 12, display: "grid", gap: 10 },
        children: [
          Z9.jsx("legend", { style: { fontWeight: 700, padding: "0 6px" }, children: "3. Perfil de treinamento" }),
          Z9.jsxs("div", {
            className: "eg-fields",
            children: [
              Z9.jsxs("label", {
                children: [
                  "Objetivo principal",
                  Z9.jsxs("select", {
                    value: EG_PRO_GOAL_OPTIONS.includes(form.primaryGoal) ? form.primaryGoal : (form.primaryGoal ? "Outro" : ""),
                    onChange: e => upd("primaryGoal", e.target.value),
                    children: [
                      Z9.jsx("option", { value: "", children: "Selecione" }),
                      EG_PRO_GOAL_OPTIONS.map(g => Z9.jsx("option", { value: g, children: g }, g))
                    ]
                  })
                ]
              }),
              Z9.jsxs("label", {
                children: [
                  "Nível de experiência",
                  Z9.jsx("select", {
                    value: form.experience, onChange: e => upd("experience", e.target.value),
                    children: EG_PRO_LEVEL_OPTIONS.map(l => Z9.jsx("option", { value: l.id, children: l.label }, l.id))
                  })
                ]
              }),
              Z9.jsxs("label", { children: ["Frequência semanal planejada", Z9.jsx("input", { type: "number", min: 1, max: 7, value: form.frequencyTarget, onChange: e => upd("frequencyTarget", Number(e.target.value) || 3) })] }),
              Z9.jsxs("label", { children: ["Tempo disponível por sessão (min)", Z9.jsx("input", { type: "number", min: 15, max: 240, value: form.sessionMinutes, onChange: e => upd("sessionMinutes", Number(e.target.value) || 60) })] })
            ]
          }),
          Z9.jsxs("label", { children: ["Objetivos complementares", Z9.jsx("input", { maxLength: 200, value: form.secondaryGoals, onChange: e => upd("secondaryGoals", e.target.value) })] }),
          Z9.jsxs("label", { children: ["Equipamentos disponíveis", Z9.jsx("input", { maxLength: 200, value: form.availableEquipment, onChange: e => upd("availableEquipment", e.target.value) })] }),
          Z9.jsxs("label", { children: ["Preferências de treinamento", Z9.jsx("input", { maxLength: 200, value: form.trainingPreferences, onChange: e => upd("trainingPreferences", e.target.value) })] }),
          Z9.jsxs("label", { children: ["Restrições e limitações informadas (sem diagnóstico médico)", Z9.jsx("textarea", { rows: 2, maxLength: 600, value: form.restrictions, onChange: e => upd("restrictions", e.target.value) })] }),
          Z9.jsxs("label", { children: ["Observações profissionais", Z9.jsx("textarea", { rows: 2, maxLength: 600, value: form.quickNotes, onChange: e => upd("quickNotes", e.target.value) })] })
        ]
      }),
      Z9.jsxs("div", {
        className: "eg-actions",
        children: [
          Z9.jsx("button", { type: "submit", disabled:busyProfile,className: "eg-primary", children: "Salvar cadastro profissional" }),
          Z9.jsx("button",{type:"button",className:"eg-btn",disabled:busyProfile,onClick:discardForm,children:"Cancelar edição"}),
          ok && Z9.jsx("span", { role: "status", className: "eg-muted", children: ok }),
          err && Z9.jsx("span", { role: "alert", className: "eg-error", children: err })
        ]
      })
    ]
  });
}



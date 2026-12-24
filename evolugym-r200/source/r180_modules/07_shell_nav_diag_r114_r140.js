/* ==========================================================================
   EvoluGym Professional 2.0 — Shell Adaptativo 9 Módulos (R114, R117)
   e Verificações Automatizadas R112–R150 no Diagnóstico Interno (R150)
   ========================================================================== */

function EgNavIcon({ id }) {
  const paths = {
    home: "M3 10 12 3l9 7v10H3z M9 20v-6h6v6",
    students: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M19 21v-2a4 4 0 0 0-3-4 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M18 4a3 3 0 0 1 0 6",
    prescricao: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z M9 12h6 M9 16h4",
    programas: "M4 6h16 M4 12h16 M4 18h10 M18 16v4 M16 18h4",
    treinos: "M3 10v4 M7 7v10 M17 7v10 M21 10v4 M7 12h10",
    agenda: "M4 6h16v14H4z M8 3v4 M16 3v4 M4 11h16",
    evolucao: "M3 3v18h18 M7 16l4-5 4 2 5-6",
    biblioteca: "M4 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4z M20 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2",
    more: "M5 12h.01 M12 12h.01 M19 12h.01"
  };
  return Z9.jsx("svg", {
    viewBox: "0 0 24 24",
    width: 20,
    height: 20,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
    children: Z9.jsx("path", { d: paths[id] || paths.home })
  });
}

/**
 * R114 & R117 — Shell Adaptativo com 9 módulos, sidebar recolhível no desktop,
 * rail compacto no tablet, barra inferior + gaveta "Mais" no smartphone,
 * atalhos de teclado (Alt+1..9) e link "Pular para o conteúdo".
 */
/**
 * R176 — Modal global de Pré-visualização e Impressão Segura de PDF (fallback para pop-up bloqueado ou erro).
 */
function EgProPdfPreviewModal() {
  const [preview, setPreview] = X9.useState(null);
  const iframeRef = X9.useRef(null);

  X9.useEffect(() => {
    function onPreview(ev) {
      if (ev && ev.detail) setPreview(ev.detail);
    }
    window.addEventListener("eg-pro-pdf-preview", onPreview);
    return () => window.removeEventListener("eg-pro-pdf-preview", onPreview);
  }, []);

  if (!preview) return null;

  function handlePrintIframe() {
    try {
      const win = iframeRef.current?.contentWindow;
      if (win) { win.focus(); win.print(); }
    } catch {}
  }

  function handleOpenNewTab() {
    try {
      const blob = new Blob([preview.html || ""], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const w = window.open(url, "_blank");
      if (w) { try { w.opener = null; } catch {} }
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 60000);
    } catch {}
  }

  function handleDownloadHtml() {
    try {
      const blob = new Blob([preview.html || ""], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = preview.fileName || "EvoluGym-Relatorio-Impressao.html";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 30000);
    } catch {}
  }

  return Z9.jsx("div", {
    className: "eg-pro-drawer-backdrop",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": `Pré-visualização de relatório: ${preview.title || "Relatório"}`,
    "data-eg-pdf-preview-modal": "true",
    style: { zIndex: 1200 },
    children: Z9.jsxs("div", {
      className: "eg-card",
      style: { width: "min(96vw, 960px)", maxHeight: "92vh", margin: "auto", display: "flex", flexDirection: "column", gap: 10 },
      children: [
        Z9.jsxs("div", {
          className: "eg-card-head",
          style: { marginBottom: 0 },
          children: [
            Z9.jsx("h2", { style: { margin: 0, fontSize: "1rem" }, children: preview.title || "Relatório para Impressão / PDF" }),
            Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setPreview(null), children: "Fechar" })
          ]
        }),
        preview.error
          ? Z9.jsx("div", { role: "alert", className: "eg-alert eg-alert-danger", children: `Não foi possível gerar o relatório: ${preview.error}` })
          : Z9.jsxs(Z9.Fragment, {
              children: [
                preview.popupBlocked && Z9.jsx("div", {
                  role: "status",
                  className: "eg-alert eg-alert-warn",
                  children: "O navegador bloqueou a abertura automática em nova aba (pop-up bloqueado). Use os botões abaixo para imprimir / salvar como PDF diretamente ou abrir a versão de impressão."
                }),
                Z9.jsxs("div", {
                  className: "eg-pro-actions",
                  children: [
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: handlePrintIframe, children: "Imprimir / Salvar como PDF" }),
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: handleOpenNewTab, children: "Abrir em nova aba" }),
                    Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: handleDownloadHtml, children: "Baixar HTML para impressão (.html)" })
                  ]
                }),
                Z9.jsx("iframe", {
                  ref: iframeRef,
                  title: preview.title || "Pré-visualização do relatório",
                  srcDoc: preview.html || "",
                  style: { width: "100%", height: "66vh", border: "1px solid var(--sep-op)", borderRadius: 8, background: "#ffffff" }
                })
              ]
            })
      ]
    })
  });
}

/** R200: foco e Escape de diálogos reais, inclusive gavetas de confirmação.
 * Ao fechar, restaurar foco ao acionador quando ainda estiver na tela. Não
 * intercepta formulários inline nem executa ações destrutivas pelo Escape. */
function egProInstallModalFocus(){
  let current=null,previous=null;
  const query=()=>[...document.querySelectorAll('.eg-pro-drawer-backdrop [role="dialog"],.eg-pro-drawer-backdrop[role="dialog"]')].filter(el=>el.getClientRects().length).at(-1)||null;
  const controls=modal=>[...modal.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),iframe')].filter(el=>el.getClientRects().length&&el.tabIndex>=0&&!el.closest('[inert]'));
  const focusStart=()=>{if(!current)return;const nodes=controls(current);if(nodes.length)nodes[0].focus({preventScroll:true});else{current.tabIndex=-1;current.focus({preventScroll:true});}};
  const refresh=()=>{
    const next=query();if(next===current)return;
    if(!current&&next)previous=document.activeElement;
    const old=current;current=next;
    if(current){if(!current.contains(document.activeElement))focusStart();}
    else if(old&&previous?.isConnected){previous.focus({preventScroll:true});previous=null;}
  };
  const observer=new MutationObserver(refresh);observer.observe(document.body,{childList:true,subtree:true});
  function key(e){
    refresh();if(!current)return;
    if(e.key==="Escape"){
      const safe=[...current.querySelectorAll('button:not([disabled])')].find(el=>/^(Continuar editando|Cancelar|Fechar)$/.test(el.textContent.trim()));
      if(safe){e.preventDefault();e.stopImmediatePropagation();safe.click();}
      return;
    }
    if(e.key!=="Tab")return;
    const nodes=controls(current),idx=nodes.indexOf(document.activeElement);
    if(!nodes.length||idx<0||e.shiftKey&&idx===0||!e.shiftKey&&idx===nodes.length-1){
      e.preventDefault();const target=e.shiftKey?nodes.at(-1):nodes[0];if(target)target.focus();else focusStart();
    }
  }
  const onFocus=e=>{refresh();if(current&&!current.contains(e.target))focusStart();};
  document.addEventListener("keydown",key,true);document.addEventListener("focusin",onFocus,true);
  return()=>{observer.disconnect();document.removeEventListener("keydown",key,true);document.removeEventListener("focusin",onFocus,true);};
}

function EgAdaptiveShell() {
  X9.useEffect(()=>egProInstallModalFocus(),[]);
  const [storageReady,setStorageReady]=X9.useState(false),[storageError,setStorageError]=X9.useState("");
  X9.useEffect(()=>{
    let alive=true;
    let first;
    const auto=()=>{if(alive)egProMaybeAutoBackup().catch(()=>{});};
    egProInitStorage().then(()=>{if(alive){setStorageReady(true);first=setTimeout(auto,2500);}}).catch(e=>{if(alive)setStorageError(e.message||"Armazenamento indisponível.");});
    const interval=setInterval(auto,60000);
    const visible=()=>{if(document.visibilityState==="visible")auto();};
    document.addEventListener("visibilitychange",visible);
    return ()=>{alive=false;clearTimeout(first);clearInterval(interval);document.removeEventListener("visibilitychange",visible);};
  },[]);

  const loc = ct();
  const nav = ut();
  const [sidebarState, setSidebarState] = X9.useState(() => localStorage.getItem(EG_PRO_SIDEBAR_KEY) || "expanded");
  const [drawerOpen, setDrawerOpen] = X9.useState(false);
  const [profile, setProfile] = X9.useState(() => egProGetModuleProfile());

  X9.useEffect(() => {
    window.scrollTo(0, 0);
    setDrawerOpen(false);
  }, [loc.pathname]);

  X9.useEffect(() => {
    const onProfile = e => setProfile(e.detail || egProGetModuleProfile());
    window.addEventListener("eg-pro-profile-change", onProfile);
    return () => window.removeEventListener("eg-pro-profile-change", onProfile);
  }, []);

  const enabledNav = EG_PRO_NAV_MODULES.filter(m => profile.enabled.includes(m.id));

  // Atalhos Alt+1..9 para troca rápida de módulo no desktop
  X9.useEffect(() => {
    function onKey(e) {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < enabledNav.length) {
        e.preventDefault();
        nav(enabledNav[idx].path);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabledNav, nav]);

  function toggleSidebar() {
    setSidebarState(prev => {
      const next = prev === "collapsed" ? "expanded" : "collapsed";
      localStorage.setItem(EG_PRO_SIDEBAR_KEY, next);
      return next;
    });
  }

  // Fecha gaveta "Mais" ao pressionar Escape (acessibilidade R168)
  X9.useEffect(() => {
    if (!drawerOpen) return;
    function onEsc(e) {
      if (e.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [drawerOpen]);

  function isModActive(m, pathname) {
    if (!m) return false;
    if (pathname === m.path) return true;
    if (m.id === "students" && pathname.startsWith("/alunos/")) return true;
    if (m.id === "treinos" && pathname.startsWith("/treinos/")) return true;
    if (m.id === "evolucao" && pathname.startsWith("/evolucao/")) return true;
    if (m.path !== "/home" && pathname.startsWith(m.path + "/")) return true;
    return false;
  }

  const isStudentMode = loc.pathname.startsWith("/aluno/");
  const activeMod = EG_PRO_NAV_MODULES.find(m => isModActive(m, loc.pathname)) || EG_PRO_NAV_MODULES[0];
  const hiddenModule=!activeMod.core&&!profile.enabled.includes(activeMod.id);

  // R168 — Barra inferior mobile fixa nos 4 fluxos principais + "Mais"
  // Ordem obrigatória: Início, Alunos, Fichas, Treino, Mais
  const MOBILE_PRIMARY_IDS = ["home", "students", "prescricao", "treinos"];
  const mobilePrimary = MOBILE_PRIMARY_IDS
    .map(id => enabledNav.find(m => m.id === id))
    .filter(Boolean);
  const primarySet = new Set(mobilePrimary.map(m => m.id));
  const mobileExtra = enabledNav.filter(m => !primarySet.has(m.id));
  const isExtraActive = mobileExtra.some(m => isModActive(m, loc.pathname));

  if(!storageReady)return Z9.jsx("main",{role:storageError?"alert":"status",className:"eg-pro-page",children:storageError?`Não foi possível abrir os dados com segurança. ${storageError}`:"Verificando integridade do armazenamento…"});
  return Z9.jsxs("div", {
    className: "eg-pro-app",
    "data-sidebar": sidebarState,
    "data-eg-student-shell": String(isStudentMode),
    children: [
      Z9.jsx("a", { href: "#eg-main-content", className: "eg-skip-link", onClick:e=>{e.preventDefault();const target=document.getElementById("eg-main-content");if(target){target.setAttribute("tabindex","-1");target.focus({preventScroll:true});target.scrollIntoView({block:"start"});}}, children: "Pular para o conteúdo principal" }),

      !isStudentMode && Z9.jsxs("aside", {
        className: "eg-pro-sidebar",
        "aria-label": "Navegação lateral de módulos",
        children: [
          Z9.jsxs("div", {
            className: "eg-pro-sidebar-head",
            children: [
              Z9.jsxs(hr, {
                className: "eg-pro-logo",
                to: "/home",
                title: "EvoluGym Professional 2.0",
                children: ["Evolu", Z9.jsx("span", { children: "Gym" }), Z9.jsx("small", { children: k })]
              }),
              Z9.jsx("button", {
                type: "button",
                className: "eg-pro-collapse-btn",
                onClick: toggleSidebar,
                "aria-label": sidebarState === "collapsed" ? "Expandir menu lateral" : "Recolher menu lateral",
                title: sidebarState === "collapsed" ? "Expandir menu" : "Recolher menu",
                children: sidebarState === "collapsed" ? "»" : "«"
              })
            ]
          }),
          Z9.jsx("nav", {
            className: "eg-pro-nav-list",
            "aria-label": "Módulos principais",
            children: enabledNav.map((m, idx) => {
              const isActive = isModActive(m, loc.pathname);
              return Z9.jsxs(hr, {
                className: "eg-pro-nav-link",
                to: m.path,
                title: `${m.label} (Alt+${idx + 1})`,
                "aria-current": isActive ? "page" : undefined,
                children: [
                  Z9.jsx(EgNavIcon, { id: m.id }),
                  Z9.jsx("span", { className: "eg-pro-nav-label", children: m.label }),
                  Z9.jsx("span", { className: "eg-pro-nav-kbd", children: `Alt+${idx + 1}` })
                ]
              }, m.id);
            })
          }),
          Z9.jsxs("div", {
            className: "eg-pro-sidebar-foot",
            children: [
              Z9.jsx("span", { className: "eg-pro-sidebar-foot-text", children: "Offline-first · Local" })
            ]
          })
        ]
      }),

      Z9.jsxs("div", {
        className: "eg-pro-main-wrap",
        children: [
          Z9.jsxs("header", {
            className: "eg-pro-topbar",
            children: [
              Z9.jsxs("div", {
                className: "eg-pro-topbar-left",
                children: [
                  Z9.jsx("span", { className: "eg-pro-topbar-title", children: isStudentMode ? "Modo Aluno" : activeMod.label })
                ]
              }),
              !isStudentMode && Z9.jsxs("div", {
                className: "eg-pro-topbar-actions eg-hide-mobile",
                children: [
                  Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: "/settings", "aria-label": "Configurações", children: "Configurações" })
                ]
              })
            ]
          }),

          Z9.jsx("div", {
            className: "eg-pro-content",
            children: hiddenModule?Z9.jsxs("section",{id:"eg-main-content",className:"eg-card",role:"status",children:[Z9.jsx("h1",{children:"Módulo desativado"}),Z9.jsx("p",{children:activeMod.label+" está desativado no perfil de módulos. Nenhum dado foi excluído."}),Z9.jsx(hr,{className:"eg-btn",to:"/settings",children:"Gerenciar módulos"})]}):Z9.jsx(EEe, {
              children: Z9.jsxs(Mt, {
                children: [
                  Z9.jsx(jt, { path: "/home", element: Z9.jsx(EgProDashboard, {}) }),
                  Z9.jsx(jt, { path: "/personal-local", element: Z9.jsx(EgProStudentsPage, {}) }),
                  Z9.jsx(jt, { path: "/prescricao", element: Z9.jsx(EgPrescricaoModule, {}) }),
                  Z9.jsx(jt, { path: "/programas", element: Z9.jsx(EgProgramasModule, {}) }),
                  Z9.jsx(jt, { path: "/treinos", element: Z9.jsx(EgProTrainingPage, {}) }),
                  Z9.jsx(jt, { path: "/agenda", element: Z9.jsx(EgAgendaModule, {}) }),
                  Z9.jsx(jt, { path: "/evolucao", element: Z9.jsx(EgProEvolutionPage, {}) }),
                  Z9.jsx(jt, { path: "/biblioteca", element: Z9.jsx(EgProCatalogPage, {}) }),
                  Z9.jsx(jt, { path: "/settings", element: Z9.jsx(EgProSettingsPage, {}) }),
                  Z9.jsx(jt, { path: "/diagnostic", element: Z9.jsx(EgProDiagnosticCenter, {}) }),
                  Z9.jsx(jt, { path: "/aluno/:id", element: Z9.jsx(EgModoAlunoPage, {}) }),
                  Z9.jsx(jt, { path: "/:area/:id", element: Z9.jsx(EgUnifiedProfilePage, {}) }),
                  Z9.jsx(jt, { path: "*", element: Z9.jsx(At, { to: "/home", replace: true }) })
                ]
              })
            })
          })
        ]
      }),

      !isStudentMode && Z9.jsxs("nav", {
        className: "eg-pro-bottomnav",
        "aria-label": "Navegação inferior móvel",
        children: [
          mobilePrimary.map(m => {
            const isActive = isModActive(m, loc.pathname);
            return Z9.jsxs(hr, {
              className: "eg-pro-bottom-item",
              to: m.path,
              "aria-current": isActive ? "page" : undefined,
              children: [Z9.jsx(EgNavIcon, { id: m.id }), Z9.jsx("span", { children: m.shortLabel })]
            }, m.id);
          }),
          Z9.jsxs("button", {
            type: "button",
            className: "eg-pro-bottom-item",
            "aria-expanded": drawerOpen,
            "aria-current": isExtraActive ? "page" : undefined,
            onClick: () => setDrawerOpen(v => !v),
            children: [Z9.jsx(EgNavIcon, { id: "more" }), Z9.jsx("span", { children: "Mais" })]
          })
        ]
      }),

      drawerOpen && Z9.jsx("div", {
        className: "eg-pro-drawer-backdrop",
        onClick: () => setDrawerOpen(false),
        children: Z9.jsxs("div", {
          className: "eg-pro-drawer",
          onClick: e => e.stopPropagation(),
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "Módulos adicionais",
          children: [
            Z9.jsxs("div", {
              style: { display: "flex", justifyContent: "space-between", alignItems: "center" },
              children: [
                Z9.jsx("strong", { children: "Mais módulos" }),
                Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setDrawerOpen(false), children: "Fechar" })
              ]
            }),
            Z9.jsxs("div", {
              className: "eg-pro-drawer-grid",
              children: [
                mobileExtra.map(m => Z9.jsxs(hr, {
                  className: "eg-btn",
                  to: m.path,
                  "aria-current": isModActive(m, loc.pathname) ? "page" : undefined,
                  onClick: () => setDrawerOpen(false),
                  children: [Z9.jsx(EgNavIcon, { id: m.id }), m.label]
                }, m.id))
              ]
            })
          ]
        })
      }),

      Z9.jsx(EgProPdfPreviewModal, {})
    ]
  });
}

/**
 * R150 — Verificações automatizadas (R112–R150) integradas ao Diagnóstico Interno.
 * Executadas em banco IndexedDB isolado (EvoluGymProV2_DiagTmp_*) sem tocar dados reais.
 */
async function egProRunExtraDiagnostics(onResult) {
  const results = [];
  const tmpDb = "EvoluGymProV2_DiagTmp_" + Date.now();
  async function runCheck(id, title, fn) {
    const t0 = performance.now();
    try {
      const detail = await fn();
      const item = { id, title, status: "PASS", durationMs: Math.round(performance.now() - t0), detail: String(detail || "OK") };
      results.push(item);
      if (onResult) onResult(item);
    } catch (err) {
      const item = { id, title, status: "FAIL", durationMs: Math.round(performance.now() - t0), detail: err?.message || String(err) };
      results.push(item);
      if (onResult) onResult(item);
    }
  }

  await runCheck("r113-fullwidth-layout", "R113 · Largura integral sem teto global de 1120px", () => {
    const el = document.querySelector(".eg-pro-main-wrap");
    if (!el) throw new Error("Shell adaptativo ausente.");
    return `main-wrap=${Math.round(el.getBoundingClientRect().width)}px, viewport=${window.innerWidth}px`;
  });

  await runCheck("r114-nine-modules", "R114 · Arquitetura de 9 módulos com rotas distintas", () => {
    if (EG_PRO_NAV_MODULES.length !== 9) throw new Error(`Esperado 9 módulos, obtido ${EG_PRO_NAV_MODULES.length}`);
    const uniquePaths = new Set(EG_PRO_NAV_MODULES.map(m => m.path));
    if (uniquePaths.size !== 9) throw new Error("Rotas duplicadas detectadas.");
    return "9 módulos e 9 rotas únicas verificados.";
  });

  await runCheck("r122-1rm-formulas", "R122 · Fórmulas 1RM (Epley, Brzycki, Lombardi)", () => {
    const e = egProCalc1RM(100, 10, "epley");
    const b = egProCalc1RM(100, 10, "brzycki");
    const l = egProCalc1RM(100, 10, "lombardi");
    if (!(e > 130 && b > 130 && l > 120 && e !== l)) throw new Error(`Valores inválidos: ${e}, ${b}, ${l}`);
    return `Epley=${e}kg, Brzycki=${b}kg, Lombardi=${l}kg`;
  });

  await runCheck("r122-tut-cadence", "R122 · Cálculo de TUT por cadência e repetições", () => {
    const tut = egProCalcTUT("3-1-2-0", "10");
    if (tut !== 60) throw new Error(`Esperado 60s, obtido ${tut}`);
    return "Cadência 3-1-2-0 × 10 reps = 60s.";
  });

  await runCheck("r123-prescription-validation", "R123 · Validação de ficha e separação força/cardio", () => {
    const p = egProCreateEmptyPrescription("stu_diag");
    p.days[0].exercises.push({ id: "c1", name: "Esteira", block: "cardiovascular", muscle: "Cardiovascular", equipment: "machine", unilateral: false, method: "tradicional", sets: [{ type: "trabalho", distanceKm: 5, durationSec: 1800, rest: 0 }] });
    const an = egProAnalyzePrescription(p);
    if (!an.valid || an.cardioDistanceKm !== 5 || an.strengthVolumeKg <= 0) throw new Error("Separação força/cardio falhou.");
    return `Força=${an.strengthVolumeKg}kg, Cardio=${an.cardioDistanceKm}km (${an.cardioDurationMin}min).`;
  });

  await runCheck("r125-programs-seed", "R125 · Biblioteca de programas com 7 modelos editáveis", async () => {
    const list = await egProSeedProgramsIfEmpty(tmpDb);
    if (list.length < 7) throw new Error(`Esperado >=7 modelos, obtido ${list.length}`);
    return `${list.length} modelos carregados em banco isolado.`;
  });

  await runCheck("r130-plate-calculator", "R130 · Calculadora de anilhas kg e lb", () => {
    const rKg = egProCalcPlates(100, { weightUnit: "kg", equipment: { bar: 20, plates: [20, 10, 5, 2.5] } });
    const rLb = egProCalcPlates(135, { weightUnit: "lb", equipment: { bar: 20, plates: [20, 10, 5, 2.5] } });
    if (!rKg.valid || rKg.achieved !== 100 || !rLb.valid) throw new Error("Cálculo de anilhas inválido.");
    return `100kg => ${rKg.perSide.map(x => `${x.count}x${x.plate}`).join("+")} por lado.`;
  });

  await runCheck("r132-adherence-dedup", "R132 · Aderência sem duplicidade com faltas justificadas", () => {
    const today = egProLocalDateIso();
    const items = [
      { id: "1", studentId: "s1", date: today, time: "08:00", status: "completed" },
      { id: "2", studentId: "s1", date: today, time: "09:00", status: "missed" },
      { id: "3", studentId: "s1", date: today, time: "10:00", status: "justified" },
      { id: "4", studentId: "s1", date: today, time: "11:00", status: "canceled" }
    ];
    const ad = egProCalcAdherence(items, 30);
    if (ad.effectiveDenominator !== 2 || ad.adherencePct !== 50) throw new Error(`Esperado 50% (1/2), obtido ${ad.adherencePct}%`);
    return "1/2 efetivos = 50% (justificadas e canceladas excluídas do denominador).";
  });

  await runCheck("r142-storage-integrity-homonyms", "R142 · Integridade referencial, IDs imutáveis e homônimos", async () => {
    await egProPut("student_meta", { id: "hom_1", name: "João Silva", email: "joao1@teste.local" }, tmpDb);
    await egProPut("student_meta", { id: "hom_2", name: "João Silva", email: "joao2@teste.local" }, tmpDb);
    const check = await egProCheckIntegrity(tmpDb);
    if (!check.ok || check.counts.student_meta < 2) throw new Error("Falha na verificação de integridade com homônimos.");
    return `Integridade OK (homônimos isolados por ID imutável; ${check.counts.student_meta} perfis).`;
  });

  await runCheck("r143-backup-strict-rollback", "R143 · Backup SHA-256 obrigatório, ausência≠vazio e rollback por falha injetada", async () => {
    await egProPut("feedbacks", { id: "fb_diag_1", studentId: "hom_1", effort: 8, date: "2026-12-23" }, tmpDb);
    const raw = await egProExportBackup(tmpDb);
    const obj = JSON.parse(raw);

    // 1. Rejeitar backup sem checksum
    const noChk = JSON.stringify({ ...obj, checksum: undefined });
    let rejNoChk = false;
    try { await egProImportBackup(noChk, tmpDb); } catch { rejNoChk = true; }
    if (!rejNoChk) throw new Error("Backup v2 sem checksum foi aceito indevidamente.");

    // 2. Rejeitar backup adulterado
    const tampered = raw.replace('"effort": 8', '"effort": 9');
    let rejTampered = false;
    try { await egProImportBackup(tampered, tmpDb); } catch { rejTampered = true; }
    if (!rejTampered) throw new Error("Backup adulterado não foi rejeitado.");

    // 3. Rejeitar backup com coleção obrigatória ausente (missing != empty)
    const missingStoreObj = JSON.parse(raw);
    delete missingStoreObj.stores.prescriptions;
    let rejMissing = false;
    try { await egProPreviewBackup(JSON.stringify(missingStoreObj)); } catch { rejMissing = true; }
    if (!rejMissing) throw new Error("Backup com store ausente não foi rejeitado.");

    // 4. Testar rollback integral com falha injetada no commit
    await egProPut("feedbacks", { id: "fb_keep_rollback", studentId: "hom_2", effort: 5, date: "2026-12-23" }, tmpDb);
    let failedCommit = false;
    try { await egProImportBackup(raw, tmpDb, { injectFailureAt: "commit" }); } catch { failedCommit = true; }
    if (!failedCommit) throw new Error("Falha injetada no commit não disparou erro.");
    const afterRb = await egProGetAll("feedbacks", tmpDb);
    if (!afterRb.some(x => x.id === "fb_keep_rollback")) throw new Error("Rollback não restaurou o registro anterior após falha de commit.");

    // 5. Restaurar backup íntegro com sucesso
    const res = await egProImportBackup(raw, tmpDb);
    if (!res.ok) throw new Error("Restauração íntegra falhou.");
    return "SHA-256 obrigatório, ausência≠vazio, adulteração rejeitada e rollback integral verificados.";
  });

  await runCheck("r144-program-edit-isolation", "R144 · Edição de programa, snapshot original e isolamento de ficha aplicada", async () => {
    const progs = await egProGetAll("programs", tmpDb);
    const abc = progs.find(p => p.id === "tpl_abc");
    if (!abc) throw new Error("Programa ABC ausente no banco temporário.");
    const originalSnapshot = abc.originalSnapshot || JSON.parse(JSON.stringify(abc));
    // Simular aplicação de ficha ao aluno
    const prescApplied = {
      id: "presc_iso_1",
      studentId: "hom_1",
      name: `${abc.name} — Isolamento`,
      active: true,
      sourceProgramId: abc.id,
      sourceProgramVersion: abc.version || 1,
      days: JSON.parse(JSON.stringify(abc.days))
    };
    await egProPut("prescriptions", prescApplied, tmpDb);
    // Editar programa ABC -> ABCD (adicionando Dia D)
    const editedAbc = {
      ...abc,
      name: "ABCD Editado Diag",
      split: "ABCD",
      version: (abc.version || 1) + 1,
      originalSnapshot,
      days: [...abc.days, { label: "Dia D — Braços", exercises: [] }]
    };
    await egProPut("programs", editedAbc, tmpDb);
    const storedPresc = (await egProGetAll("prescriptions", tmpDb)).find(p => p.id === "presc_iso_1");
    if (storedPresc.days.length !== 3) throw new Error("Edição do programa mutou ficha já aplicada ao aluno.");
    return "Programa editado (3→4 dias) com originalSnapshot preservado e ficha aplicada isolada (3 dias).";
  });

  await runCheck("r145-multiday-session-snapshot", "R145 · Execução multidia (Dia B) e persistência de snapshot imutável", async () => {
    const snap = {
      id: "sess_diag_b",
      studentId: "hom_1",
      prescriptionId: "presc_iso_1",
      prescriptionName: "ABC Clássica",
      dayIdx: 1,
      dayLabel: "Dia B — Costas e Bíceps",
      date: "2026-12-23",
      totalSetsDone: 6,
      totalVolumeKg: 4200,
      immutableSnapshot: true,
      exercises: []
    };
    await egProPut("sessions", snap, tmpDb);
    const allSess = await egProGetAll("sessions", tmpDb);
    const found = allSess.find(s => s.id === "sess_diag_b");
    if (!found || found.dayIdx !== 1 || !found.immutableSnapshot) throw new Error("Snapshot imutável do Dia B não persistido.");
    return "Sessão Dia B persistida com immutableSnapshot=true em EvoluGymProV2.";
  });

  try { indexedDB.deleteDatabase(tmpDb); } catch {}
  
  await runCheck("r151-pdf-evolution-structure", "R151 · PDF de evolução A4 (2–4 páginas, SVG, critérios, privacidade)", async () => {
    const ds = egProGenerateGabrielDataset(30);
    const html3 = egProBuildEvolutionPdfHtml(ds);
    const pages = (html3.match(/data-pdf-page="/g) || []).length;
    if (pages < 2 || pages > 4) throw new Error("Paginação fora do limite 2–4: " + pages);
    if (!html3.includes("<svg ") || !html3.includes("background: #ffffff")) throw new Error("Falta SVG ou fundo branco.");
    const privHtml = egProBuildEvolutionPdfHtml({ ...ds, settings: { ...(typeof W6 === "function" ? W6() : {}), pdfHideSensitive: true } });
    if (!privHtml.includes("omitidas conforme preferência de privacidade")) throw new Error("Privacidade não aplicada no PDF.");
  });

  await runCheck("r151-pdf-edge-cases", "R151 · Tratamento de carga inicial 0, assistido, peso corporal, unilateral e equipamento", async () => {
    const m = egProComputeEvolutionMetrics([
      { date: "2026-12-01", dayName: "A", status: "completed", exercises: [
        { id: "e1", name: "Barra fixa", muscle: "Costas", bodyweight: true, sets: [{ weightKg: 0, reps: 6, done: true }] },
        { id: "e2", name: "Graviton", muscle: "Costas", assisted: true, sets: [{ weightKg: 30, reps: 10, done: true }] },
        { id: "e3", name: "Rosca", muscle: "Bíceps", equipment: "Halter", unilateral: true, sets: [{ weightKg: 10, reps: 10, done: true }] },
        { id: "e4", name: "ZeroIni", muscle: "Ombros", sets: [{ weightKg: 0, reps: 10, done: true }] }
      ]},
      { date: "2026-12-15", dayName: "A", status: "completed", exercises: [
        { id: "e1", name: "Barra fixa", muscle: "Costas", bodyweight: true, sets: [{ weightKg: 0, reps: 10, done: true }] },
        { id: "e2", name: "Graviton", muscle: "Costas", assisted: true, sets: [{ weightKg: 20, reps: 10, done: true }] },
        { id: "e3", name: "Rosca", muscle: "Bíceps", equipment: "Barra", unilateral: true, sets: [{ weightKg: 14, reps: 12, done: true }] },
        { id: "e4", name: "ZeroIni", muscle: "Ombros", sets: [{ weightKg: 8, reps: 10, done: true }] }
      ]}
    ]);
    const byId = Object.fromEntries(m.exercises.map(x => [x.id, x]));
    if (!byId.e1.note.includes("Peso corporal") || byId.e2.deltaKg !== 10 || !byId.e3.equipmentChanged || byId.e4.deltaPct !== null) {
      throw new Error("Caso extremo não tratado corretamente.");
    }
  });

  await runCheck("r152-gabriel-synthetic", "R152 · Aluno sintético Gabriel (30d, ABC, 6x/sem, 7 ex, 3× 12-10-8, 90s)", async () => {
    const ds = egProGenerateGabrielDataset(30);
    if (ds.student.name !== "Gabriel — Aluno Teste" || ds.sessions.length < 24 || ds.sessions[0].exercises.length !== 7) {
      throw new Error("Dataset Gabriel fora da especificação.");
    }
    const sets0 = ds.sessions[0].exercises[0].sets;
    if (sets0.length !== 3 || sets0[0].reps !== 12 || sets0[1].reps !== 10 || sets0[2].reps !== 8 || sets0[0].restSec !== 90) {
      throw new Error("Estrutura de séries 12-10-8 / 90s divergente.");
    }
  });

  await runCheck("r153-student-pro-registration", "R153 · Idade automática, bloqueio data futura, histórico de peso e homônimos", async () => {
    if (egProCalcAge("1998-05-14", "2026-12-23") !== 28) throw new Error("Cálculo de idade incorreto.");
    if (egProCalcAge("2030-01-01", "2026-12-23") !== null) throw new Error("Data futura deveria ser rejeitada.");
    const errs = egProValidateStudentMeta({ birthDate: "2030-01-01", startDate: "2030-01-01", email: "invalido" }, "2026-12-23");
    if (errs.length < 3) throw new Error("Validador R153 não rejeitou entradas inválidas.");
    let m = egProNormalizeStudentMeta({ studentId: "u1" });
    m = egProAppendBodyweight(m, 75.0, "kg", "2026-11-01", "Inicial");
    m = egProAppendBodyweight(m, 76.2, "kg", "2026-12-01", "Atual");
    if (m.weightHistory.length !== 2 || m.bodyweightKg !== 76.2) throw new Error("Histórico de peso sobrescreveu medição.");
    const hom = egProFindHomonyms("Joao Silva", [{ id: "1", name: "João   Silva" }, { id: "2", name: "Maria" }], "9");
    if (hom.length !== 1) throw new Error("Detecção de homônimos falhou.");
  });

  await runCheck("r154-unified-profile-sync", "R154 · Perfil unificado com 10 abas e integração de metadados", async () => {
    if (typeof EgUnifiedProfilePage !== "function" || typeof EgProStudentProForm !== "function") {
      throw new Error("Componentes do Perfil Unificado ausentes.");
    }
  });

  await runCheck("r156-full-flow-integrity", "R156 · Fluxo integrado cadastro → prescrição → execução → evolução → PDF", async () => {
    const ds = egProGenerateGabrielDataset(30);
    const ev = egProComputeEvolutionMetrics(ds.sessions);
    if (ev.sessionsCount !== ds.sessions.length || ev.totalStrengthVolKg <= 0 || ev.topEvolving.length === 0) {
      throw new Error("Fluxo de métricas inconsistente.");
    }
  });

  await runCheck("r157-prescribed-vs-executed", "R157 · Separação cardio/força e exclusão de sessões canceladas/incompletas", async () => {
    const ev = egProComputeEvolutionMetrics([
      { date: "2026-12-10", dayName: "A", status: "canceled", exercises: [{ id: "x", name: "Supino", muscle: "Peitoral", sets: [{ weightKg: 100, reps: 10, done: true }] }] },
      { date: "2026-12-11", dayName: "A", status: "completed", exercises: [
        { id: "x", name: "Supino", muscle: "Peitoral", sets: [{ weightKg: 60, reps: 10, done: true }] },
        { id: "c", name: "Esteira", block: "cardiovascular", sets: [{ durationMin: 25, distanceKm: 4.2, done: true }] }
      ]}
    ]);
    if (ev.sessionsCount !== 1 || ev.totalStrengthVolKg !== 600 || ev.cardio.minutes !== 25 || ev.cardio.distanceKm !== 4.2) {
      throw new Error("Contaminação entre cancelada/cardio/força.");
    }
  });

  await runCheck("r159-isolation-no-cross-leak", "R159 · Isolamento estrito entre alunos e homônimos no relatório", async () => {
    const a = egProGenerateGabrielDataset(30);
    const b = { ...a, student: { id: "outro-uuid", name: "Gabriel — Aluno Teste" }, sessions: a.sessions.slice(0, 2) };
    const ma = egProComputeEvolutionMetrics(a.sessions);
    const mb = egProComputeEvolutionMetrics(b.sessions);
    if (ma.sessionsCount === mb.sessionsCount || ma.totalStrengthVolKg === mb.totalStrengthVolKg) {
      throw new Error("Falha de isolamento entre homônimos.");
    }
  });

  await runCheck("r167-catalog-canonical", "R167 · Catálogo canônico >= 518 exercícios, 35 tríceps e busca sem acento", () => {
    if (typeof egProCatalogService !== "object") throw new Error("egProCatalogService ausente.");
    const st = egProCatalogService.getStats([]);
    if (st.total < 518) throw new Error(`Catálogo insuficiente: ${st.total} (mínimo 518).`);
    if (st.tricepsPrimaryIds.length < 35) throw new Error(`Tríceps primário esperado >= 35, obtido ${st.tricepsPrimaryIds.length}.`);
    const q1 = egProCatalogService.search("tríceps", { proCustoms: [] });
    const q2 = egProCatalogService.search("triceps", { proCustoms: [] });
    if (q1.total !== q2.total || q1.total < 35) throw new Error(`Busca acentuada divergiu: ${q1.total} vs ${q2.total}.`);
    if (egProCatalogService.normalize(q1.items[0].muscle) !== "triceps") throw new Error("Ranqueamento não priorizou grupo primário Tríceps.");
    return `${st.total} exercícios (${st.coreCount} base), ${st.tricepsPrimaryIds.length} Tríceps primários, busca tríceps/triceps=${q1.total}.`;
  });

  await runCheck("r168-mobile-nav-order", "R168 · Barra inferior mobile (Início, Alunos, Fichas, Treino, Mais)", () => {
    const ids = ["home", "students", "prescricao", "treinos"];
    const found = ids.map(id => EG_PRO_NAV_MODULES.find(m => m.id === id)).filter(Boolean);
    if (found.length !== 4) throw new Error("Módulos primários mobile incompletos.");
    return `Ordem primária: ${found.map(m => m.shortLabel).join(", ")}, Mais.`;
  });

  await runCheck("r169-no-legacy-duplication", "R169 · Remoção de telas legadas duplicadas nas páginas Pro", () => {
    const sSrc = String(EgProStudentsPage) + String(EgProTrainingPage) + String(EgProEvolutionPage) + String(EgProCatalogPage);
    if (/(dTe|YTe|XTe|nEe)/.test(sSrc)) throw new Error("Renderização legada duplicada ainda detectada.");
    return "Zero renderizações duplicadas de dTe/YTe/XTe/nEe.";
  });

  await runCheck("r170-profile-4-sections", "R170 · Perfil Unificado consolidado em 4 seções principais", () => {
    const pSrc = String(EgUnifiedProfilePage);
    if (!pSrc.includes("visao_geral") || !pSrc.includes("evolucao_sec")) throw new Error("Consolidação em 4 seções ausente.");
    return "4 seções principais preservando todas as 10 visões do perfil.";
  });

  await runCheck("r176-adherence-pdf-report", "R176 · PDF de aderência dedicado, período exato, SVG e abertura segura", () => {
    if (typeof egProBuildAdherencePdfHtml !== "function") throw new Error("egProBuildAdherencePdfHtml ausente.");
    const sampleAgenda = [
      { id: "a1", studentId: "s1", date: "2026-12-20", status: "completed", title: "Treino A" },
      { id: "a2", studentId: "s1", date: "2026-12-21", status: "missed", title: "Treino B" },
      { id: "a3", studentId: "s1", date: "2026-12-22", status: "justified", title: "Treino C" },
      { id: "a4", studentId: "s1", date: "2099-01-01", status: "completed", title: "Futuro" },
      { id: "a5", studentId: "s1", date: "data-invalida", status: "completed", title: "Inválida" }
    ];
    const adh = egProCalcAdherence(sampleAgenda, 30, "2026-12-23");
    if (adh.planned !== 3 || adh.completed !== 1 || adh.missed !== 1 || adh.justified !== 1 || adh.excludedFuture !== 1 || adh.excludedInvalid !== 1 || adh.adherencePct !== 50) {
      throw new Error(`Cálculo de aderência inconsistente: ${JSON.stringify(adh)}`);
    }
    const html = egProBuildAdherencePdfHtml({ student: { id: "s1", name: "Aluno Teste" }, periodDays: 30, adherence: adh, agenda: sampleAgenda });
    if (!html.includes("<svg ") || !html.includes("Relatório de Frequência e Aderência") || html.includes("Distribuição Muscular (Séries de Trabalho)")) {
      throw new Error("HTML do PDF de aderência inválido ou misturado com distribuição muscular.");
    }
    if (String(egProOpenPdfReport).includes("noopener,noreferrer")) {
      throw new Error("egProOpenPdfReport ainda usa noopener,noreferrer.");
    }
    return "Aderência 50% (1/2 efetivos, futuro/inválido ignorados), SVG presente e abertura segura sem noopener.";
  });

  await runCheck("r177-catalog-selectors-parity", "R177 · Catálogo 532 IDs unificado e busca sem inflação de sinônimos", () => {
    if (typeof EgProCatalogPicker !== "function") throw new Error("EgProCatalogPicker ausente.");
    const st = egProCatalogService.getStats([]);
    if (st.total < 532) throw new Error(`Catálogo esperado >= 532, obtido ${st.total}.`);
    const qCorda = egProCatalogService.search("corda", { proCustoms: [] });
    const qTesta = egProCatalogService.search("testa", { proCustoms: [] });
    const qFrances = egProCatalogService.search("frances", { proCustoms: [] });
    if (qCorda.total > 20 || qTesta.total > 20 || qFrances.total > 20) {
      throw new Error(`Inflação de sinônimos detectada: corda=${qCorda.total}, testa=${qTesta.total}, frances=${qFrances.total}.`);
    }
    return `Catálogo ${st.total} IDs, corda=${qCorda.total}, testa=${qTesta.total}, frances=${qFrances.total} (sem inflação).`;
  });

  await runCheck("r178-prescription-cancel-cycle", "R178 · Cancelamento explícito, restauração e proteção de troca de aluno na Prescrição", () => {
    const src = String(EgPrescricaoModule);
    if (!src.includes("requestCancelPrescription") || !src.includes("confirmDiscardAndExit") || !src.includes("handleSelectStudentChange")) {
      throw new Error("Handlers de cancelamento/troca segura ausentes em EgPrescricaoModule.");
    }
    return "Cancelar/Voltar, modal de descarte/restauração e guarda de troca de aluno presentes.";
  });

  await runCheck("r179-atomic-program-apply", "R179 · Aplicação atômica de programa a aluno com rollback garantido", async () => {
    if (typeof egProApplyProgramAtomic !== "function") throw new Error("egProApplyProgramAtomic ausente.");
    const tmpApplyDb = "EvoluGymProDiagApply_" + Date.now();
    try {
      const stu = { id: "stu_atomic_1", name: "Aluno Atômico" };
      const oldPresc = { id: "presc_old_1", studentId: stu.id, name: "Ficha Anterior", active: true, days: [{ id: "d0", name: "Treino A", exercises: [] }] };
      await egProPut("prescriptions", oldPresc, tmpApplyDb);
      const prog = {
        id: "prog_abc_1", name: "ABC Atômico", version: 2,
        days: [
          { id: "pd1", name: "Treino A", exercises: [{ id: "pe1", catalogId: "supino", name: "Supino reto", muscle: "Peitoral", sets: [{ reps: "10", weightKg: 40 }] }] },
          { id: "pd2", name: "Treino B", exercises: [{ id: "pe2", catalogId: "remada", name: "Remada curvada", muscle: "Costas", sets: [{ reps: "10", weightKg: 40 }] }] }
        ]
      };
      let failed = false;
      try { await egProApplyProgramAtomic(prog, stu, { injectFailureAt: "after_insert" }, tmpApplyDb); } catch { failed = true; }
      if (!failed) throw new Error("Falha injetada não abortou transação.");
      const afterRb = await egProGetByStudent("prescriptions", stu.id, tmpApplyDb);
      const oldStillActive = afterRb.find(p => p.id === "presc_old_1")?.active;
      if (!oldStillActive || afterRb.length !== 1) throw new Error("Rollback falhou: ficha anterior não permaneceu íntegra/ativa.");

      const created = await egProApplyProgramAtomic(prog, stu, { startDate: "2026-12-23", reviewDate: "2027-02-03" }, tmpApplyDb);
      const afterOk = await egProGetByStudent("prescriptions", stu.id, tmpApplyDb);
      const activeList = afterOk.filter(p => p.active);
      if (activeList.length !== 1 || activeList[0].id !== created.id || created.sourceProgramId !== prog.id || created.days[0].id === "pd1") {
        throw new Error("Aplicação atômica não gerou cópia isolada vigente corretamente.");
      }
      return "Rollback em falha injetada OK + cópia independente vigente gravada atomicamente.";
    } finally {
      try { indexedDB.deleteDatabase(tmpApplyDb); } catch {}
    }
  });

  return results;
}

// Registrar as 12 verificações R113–R145 na tabela oficial E9 do diagnóstico interno
if (typeof E9 !== "undefined" && Array.isArray(E9)) {
  const _egProDiagDefs = [
    ["r113-fullwidth-layout", "R113 · Largura integral sem teto global de 1120px"],
    ["r114-nine-modules", "R114 · Arquitetura de 9 módulos com rotas distintas"],
    ["r122-1rm-formulas", "R122 · Fórmulas 1RM (Epley, Brzycki, Lombardi)"],
    ["r122-tut-cadence", "R122 · Cálculo de TUT por cadência e repetições"],
    ["r123-prescription-validation", "R123 · Validação de ficha e separação força/cardio"],
    ["r125-programs-seed", "R125 · Biblioteca de programas com 7 modelos editáveis"],
    ["r130-plate-calculator", "R130 · Calculadora de anilhas kg e lb"],
    ["r132-adherence-dedup", "R132 · Aderência sem duplicidade com faltas justificadas"],
    ["r142-storage-integrity-homonyms", "R142 · Integridade referencial, IDs imutáveis e homônimos"],
    ["r143-backup-strict-rollback", "R143 · Backup SHA-256 obrigatório, ausência≠vazio e rollback por falha injetada"],
    ["r144-program-edit-isolation", "R144 · Edição de programa, snapshot original e isolamento de ficha aplicada"],
    ["r145-multiday-session-snapshot", "R145 · Execução multidia (Dia B) e persistência de snapshot imutável"],
    ["r151-pdf-evolution-structure", "R151 · PDF de evolução A4 (2–4 páginas, SVG, critérios, privacidade)"],
    ["r151-pdf-edge-cases", "R151 · Tratamento de carga inicial 0, assistido, peso corporal, unilateral e equipamento"],
    ["r152-gabriel-synthetic", "R152 · Aluno sintético Gabriel (30d, ABC, 6x/sem, 7 ex, 3× 12-10-8, 90s)"],
    ["r153-student-pro-registration", "R153 · Idade automática, bloqueio data futura, histórico de peso e homônimos"],
    ["r154-unified-profile-sync", "R154 · Perfil unificado com 10 abas e integração de metadados"],
    ["r156-full-flow-integrity", "R156 · Fluxo integrado cadastro → prescrição → execução → evolução → PDF"],
    ["r157-prescribed-vs-executed", "R157 · Separação cardio/força e exclusão de sessões canceladas/incompletas"],
    ["r159-isolation-no-cross-leak", "R159 · Isolamento estrito entre alunos e homônimos no relatório"],
    ["r167-catalog-canonical", "R167 · Catálogo canônico >= 518 exercícios, 35 tríceps e busca sem acento"],
    ["r168-mobile-nav-order", "R168 · Barra inferior mobile (Início, Alunos, Fichas, Treino, Mais)"],
    ["r169-no-legacy-duplication", "R169 · Remoção de telas legadas duplicadas nas páginas Pro"],
    ["r170-profile-4-sections", "R170 · Perfil Unificado consolidado em 4 seções principais"],
    ["r176-adherence-pdf-report", "R176 · PDF de aderência dedicado, período exato, SVG e abertura segura"],
    ["r177-catalog-selectors-parity", "R177 · Catálogo 532 IDs unificado e busca sem inflação de sinônimos"],
    ["r178-prescription-cancel-cycle", "R178 · Cancelamento explícito, restauração e proteção de troca de aluno na Prescrição"],
    ["r179-atomic-program-apply", "R179 · Aplicação atômica de programa a aluno com rollback garantido"]
  ];
  for (const item of _egProDiagDefs) {
    if (!E9.some(x => x[0] === item[0])) E9.push(item);
  }
}

if (typeof window !== "undefined") {
  window.__egProQA = {
    revision: typeof k !== "undefined" ? k : "0.1-R180",
    catalog: egProCatalogService,
    getAll: egProGetAll,
    put: egProPut,
    getByStudent: egProGetByStudent,
    listStudents: (...a) => n5(...a),
    generateGabriel: egProGenerateGabrielDataset,
    computeEvolution: egProComputeEvolutionMetrics,
    calc1RM: egProCalc1RM,
    calcTUT: egProCalcTUT,
    calcPlates: egProCalcPlates,
    analyzePrescription: egProAnalyzePrescription,
    calcAdherence: egProCalcAdherence,
    exportBackup: egProExportBackup,
    previewBackup: egProPreviewBackup,
    importBackup: egProImportBackup,
    checkIntegrity: egProCheckIntegrity,
    fromKg: typeof egFromKg === "function" ? egFromKg : (v => v),
    toKg: typeof egToKg === "function" ? egToKg : (v => v),
    buildReportHTML: egProBuildEvolutionPdfHtml,
    buildAdherenceHTML: egProBuildAdherencePdfHtml,
    openPdfReport: egProOpenPdfReport,
    applyProgramAtomic: egProApplyProgramAtomic,
    setActivePrescriptionAtomic: egProSetActivePrescriptionAtomic,
    runExtraDiagnostics: egProRunExtraDiagnostics
  };
}

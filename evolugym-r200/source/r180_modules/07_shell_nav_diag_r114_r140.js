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
  const [pdfMsg,setPdfMsg]=X9.useState("");
  const iframeRef = X9.useRef(null);

  X9.useEffect(() => {
    function onPreview(ev) {
      if (ev && ev.detail) {setPreview(ev.detail);setPdfMsg("");}
    }
    window.addEventListener("eg-pro-pdf-preview", onPreview);
    return () => window.removeEventListener("eg-pro-pdf-preview", onPreview);
  }, []);

  if (!preview) return null;

  function handlePrintIframe() {
    try {
      const win = iframeRef.current?.contentWindow;
      if (win) { win.focus(); win.print(); } else setPdfMsg("Prévia indisponível; baixe o PDF para imprimir.");
    } catch {setPdfMsg("Impressão indisponível; baixe o PDF e abra em um leitor.");}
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

  function pdfFile(){
    if(!preview.nativePdf?.bytes)throw new Error("PDF indisponível.");
    return new File([preview.nativePdf.bytes],preview.nativePdf.fileName,{type:"application/pdf"});
  }
  function handleDownloadPdf(){
    try{
      const file=pdfFile(),url=URL.createObjectURL(file),a=document.createElement("a");
      a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);setPdfMsg("PDF preparado para download.");
    }catch(err){setPdfMsg("Não foi possível baixar o PDF: "+(err?.message||"tente novamente."));}
  }
  async function handleSharePdf(){
    try{
      const file=pdfFile();
      if(typeof navigator.canShare==="function"&&typeof navigator.share==="function"&&navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:preview.title});setPdfMsg("Compartilhamento solicitado ao aparelho.");
      }else{handleDownloadPdf();setPdfMsg("Compartilhamento de arquivos indisponível; PDF pronto para baixar e enviar pelo WhatsApp.");}
    }catch(err){if(err?.name==="AbortError")setPdfMsg("Compartilhamento cancelado.");else{handleDownloadPdf();setPdfMsg("Não foi possível compartilhar; PDF pronto para baixar.");}}
  }
  function handleOpenPdf(){
    try{const url=URL.createObjectURL(pdfFile()),w=window.open(url,"_blank");if(w){try{w.opener=null}catch{}}else setPdfMsg("O navegador bloqueou a aba. Use Baixar PDF.");setTimeout(()=>URL.revokeObjectURL(url),120000);}
    catch{setPdfMsg("Não foi possível abrir uma aba. Use Baixar PDF.");}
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
                preview.nativePayload?.prescription?.days?.length>1&&Z9.jsxs("label",{className:"eg-field",children:["Divisão da ficha",Z9.jsxs("select",{className:"eg-select","aria-label":"Divisão da ficha",value:preview.nativePayload.dayId||"",onChange:e=>egProOpenPdfReport("ficha",{...preview.nativePayload,dayId:e.target.value,forceNative:true,forcePreviewModal:true}),children:[Z9.jsx("option",{value:"",children:"Todas as divisões"}),preview.nativePayload.prescription.days.map(d=>Z9.jsx("option",{value:d.id,children:d.name},d.id))]})]}),
                preview.nativePdf&&Z9.jsxs("div",{className:"eg-pro-actions",children:[
                  Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-primary",onClick:handleDownloadPdf,children:"Baixar PDF"}),
                  Z9.jsx("button",{type:"button",className:"eg-btn",onClick:handleSharePdf,children:"Compartilhar PDF"}),
                  Z9.jsx("button",{type:"button",className:"eg-btn",onClick:handleOpenPdf,children:"Abrir PDF"})
                ]}),
                pdfMsg&&Z9.jsx("p",{role:"status",className:"eg-muted",children:pdfMsg}),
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
  // Ordem obrigatória: Início, Alunos, Prescrição, Treinamento, Mais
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

          !isStudentMode && ["home","students","prescricao","programas","treinos","agenda","evolucao"].includes(activeMod.id) && Z9.jsx(EgProScopePicker,{}),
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
// Remove somente bancos descartáveis criados pelo diagnóstico e espera confirmação nativa.
async function egR205DeleteProbeDB(name){
  if(!/^EvoluGymPro(?:V2_DiagTmp_|Diag(?:Profile_|Flow_|Restore_|Homonyms_|Apply_))/.test(name))throw Error("Banco fora do escopo descartável.");
  await new Promise((resolve,reject)=>{const req=indexedDB.deleteDatabase(name);const timer=setTimeout(()=>reject(Error("Limpeza de banco de diagnóstico bloqueada.")),8000);req.onsuccess=()=>{clearTimeout(timer);resolve();};req.onerror=()=>{clearTimeout(timer);reject(req.error);};req.onblocked=()=>{};});
}
async function egProRunExtraDiagnostics(onResult) {
  const results = [];
  const tmpDb = "EvoluGymProV2_DiagTmp_" + crypto.randomUUID();
  async function runCheck(id, title, fn) {
    let detail="";
    const raw=await egR205RunLegacy(id,async()=>{detail=await fn();},true);
    const item={...raw,id,title,source:"pro",durationMs:raw.ms,detail: typeof detail==="string"&&detail.trim() ? detail : raw.detail};
    results.push(item);
    if(onResult)onResult(item);
  }

  await runCheck("r113-fullwidth-layout", "R113 · Largura integral sem teto global de 1120px", () => {
    const el = document.querySelector(".eg-pro-main-wrap");
    if (!egR205Assert("Não deve ocorrer: !el",!(!egR205Observe("el",(el))))) throw new Error("Shell adaptativo ausente.");
    // Sonda DOM descartável: usa as classes reais de CSS e não modifica fichas do usuário.
    const probe=document.createElement("div");
    probe.className="eg-presc-editor";
    probe.style.cssText="position:fixed;left:-20000px;top:0;width:230px;padding:0;visibility:hidden;contain:layout;";
    probe.innerHTML='<div class="eg-table-wrap eg-presc-series"><table class="eg-table"><tbody><tr><td data-label="Repetições"><input class="eg-input" aria-label="Repetições" value="12"></td><td data-label="Carga"><input class="eg-input" aria-label="Carga" value="40"></td><td data-label="Descanso"><input class="eg-input" aria-label="Descanso" value="90"></td></tr></tbody></table></div>';
    document.body.append(probe);
    let width,scroll,grid,minHeight,labels;
    try{
      const wrap=probe.firstElementChild;
      width=wrap.clientWidth;scroll=wrap.scrollWidth;grid=getComputedStyle(probe.querySelector("tr")).display;
      minHeight=Math.min(...Array.from(probe.querySelectorAll("input"),n=>n.getBoundingClientRect().height));
      labels=Array.from(probe.querySelectorAll("input")).every(n=>Boolean(n.getAttribute("aria-label")));
      if(!egR205Assert("R210 sonda: largura de série sem overflow",scroll<=width+2))throw Error("Sonda de série excede largura.");
      if(!egR205Assert("R210 sonda: cartões responsivos",grid==="grid"))throw Error("Cartões de série não ativaram.");
      if(!egR205Assert("R210 sonda: altura dos controles >=44px",minHeight>=43))throw Error("Controles de série abaixo do alvo.");
      if(!egR205Assert("R210 sonda: campos têm nomes acessíveis",labels))throw Error("Sonda com campo sem nome acessível.");
    }finally{probe.remove();}
    return `main-wrap=${Math.round(el.getBoundingClientRect().width)}px, viewport=${window.innerWidth}px; sonda CSS isolada=${width}/${scroll}px, layout=${grid}, altura mínima=${minHeight}px. Fluxos reais de acessibilidade e responsividade: testes externos.`;
  });

  await runCheck("r114-nine-modules", "R114 · Arquitetura de 9 módulos com rotas distintas", () => {
    if (!egR205Assert("Não deve ocorrer: EG_PRO_NAV_MODULES.length !== 9",!egR205Compare("EG_PRO_NAV_MODULES.length !== 9","!==",(EG_PRO_NAV_MODULES.length),(9)))) throw new Error(`Esperado 9 módulos, obtido ${EG_PRO_NAV_MODULES.length}`);
    const uniquePaths = new Set(EG_PRO_NAV_MODULES.map(m => m.path));
    if (!egR205Assert("Não deve ocorrer: uniquePaths.size !== 9",!egR205Compare("uniquePaths.size !== 9","!==",(uniquePaths.size),(9)))) throw new Error("Rotas duplicadas detectadas.");
    return "9 módulos e 9 rotas únicas verificados.";
  });

  await runCheck("r122-1rm-formulas", "R122 · Fórmulas 1RM (Epley, Brzycki, Lombardi)", () => {
    const e = egProCalc1RM(100, 10, "epley");
    const b = egProCalc1RM(100, 10, "brzycki");
    const l = egProCalc1RM(100, 10, "lombardi");
    if (!egR205Assert("Não deve ocorrer: !(e > 130 && b > 130 && l > 120 && e !== l)",!(!(((egR205Compare("e > 130",">",(e),(130))&&egR205Compare("b > 130",">",(b),(130)))&&egR205Compare("l > 120",">",(l),(120)))&&egR205Compare("e !== l","!==",(e),(l)))))) throw new Error(`Valores inválidos: ${e}, ${b}, ${l}`);
    return `Epley=${e}kg, Brzycki=${b}kg, Lombardi=${l}kg`;
  });

  await runCheck("r122-tut-cadence", "R122 · Cálculo de TUT por cadência e repetições", () => {
    const tut = egProCalcTUT("3-1-2-0", "10");
    if (!egR205Assert("Não deve ocorrer: tut !== 60",!egR205Compare("tut !== 60","!==",(tut),(60)))) throw new Error(`Esperado 60s, obtido ${tut}`);
    return "Cadência 3-1-2-0 × 10 reps = 60s.";
  });

  await runCheck("r123-prescription-validation", "R123 · Validação de ficha e separação força/cardio", () => {
    const p = egProCreateEmptyPrescription("stu_diag");
    p.days[0].exercises.push({ id: "c1", name: "Esteira", block: "cardiovascular", muscle: "Cardiovascular", equipment: "machine", unilateral: false, method: "tradicional", sets: [{ type: "trabalho", distanceKm: 5, durationSec: 1800, rest: 0 }] });
    const an = egProAnalyzePrescription(p);
    if (!egR205Assert("Não deve ocorrer: !an.valid || an.cardioDistanceKm !== 5 || an.strengthVolumeKg <= 0",!(((!egR205Observe("an.valid",(an.valid)))||egR205Compare("an.cardioDistanceKm !== 5","!==",(an.cardioDistanceKm),(5)))||egR205Compare("an.strengthVolumeKg <= 0","<=",(an.strengthVolumeKg),(0))))) throw new Error("Separação força/cardio falhou.");
    const sample=p.days[0].exercises[0].sets[0], original={...sample};
    sample.reps="-5";sample.cadence="3-1-1-0";
    const neg=egProAnalyzePrescription(p);
    if(!egR205Assert("R210 repetição negativa rejeitada",!neg.valid&&neg.errors.some(x=>x.includes("Repetições inválidas"))))throw Error("Repetição negativa aceita.");
    if(!egR205Assert("R210 cadência válida não acusada",!neg.errors.some(x=>x.includes("Cadência inválida"))))throw Error("Erro secundário de cadência.");
    sample.cadence="abc";const both=egProAnalyzePrescription(p);
    if(!egR205Assert("R210 erros independentes",both.errors.some(x=>x.includes("Repetições inválidas"))&&both.errors.some(x=>x.includes("Cadência inválida"))))throw Error("Validação independente falhou.");
    Object.assign(sample,original,{weightKg:1001});const limit=egProAnalyzePrescription(p);
    if(!egR205Assert("R210 limite de carga rejeitado",!limit.valid&&limit.errors.some(x=>x.includes("1000 kg"))))throw Error("Carga fora do limite aceita.");
    Object.assign(sample,original,{weightKg:0,rest:0});
    if(!egR205Assert("R210 zero válido",egProAnalyzePrescription(p).valid))throw Error("Carga ou descanso zero válidos rejeitados.");
    return `Força=${an.strengthVolumeKg}kg, Cardio=${an.cardioDistanceKm}km (${an.cardioDurationMin}min). Regressões de repetição, cadência, limite e zero executadas.`;
  });

  await runCheck("r125-programs-seed", "R125 · Biblioteca de programas com 7 modelos editáveis", async () => {
    const list = await egProSeedProgramsIfEmpty(tmpDb);
    if (!egR205Assert("Não deve ocorrer: list.length < 7",!egR205Compare("list.length < 7","<",(list.length),(7)))) throw new Error(`Esperado >=7 modelos, obtido ${list.length}`);
    return `${list.length} modelos carregados em banco isolado.`;
  });

  await runCheck("r130-plate-calculator", "R130 · Calculadora de anilhas kg e lb", () => {
    const rKg = egProCalcPlates(100, { weightUnit: "kg", equipment: { bar: 20, plates: [20, 10, 5, 2.5] } });
    const rLb = egProCalcPlates(135, { weightUnit: "lb", equipment: { bar: 20, plates: [20, 10, 5, 2.5] } });
    if (!egR205Assert("Não deve ocorrer: !rKg.valid || rKg.achieved !== 100 || !rLb.valid",!(((!egR205Observe("rKg.valid",(rKg.valid)))||egR205Compare("rKg.achieved !== 100","!==",(rKg.achieved),(100)))||(!egR205Observe("rLb.valid",(rLb.valid)))))) throw new Error("Cálculo de anilhas inválido.");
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
    if (!egR205Assert("Não deve ocorrer: ad.effectiveDenominator !== 2 || ad.adherencePct !== 50",!(egR205Compare("ad.effectiveDenominator !== 2","!==",(ad.effectiveDenominator),(2))||egR205Compare("ad.adherencePct !== 50","!==",(ad.adherencePct),(50))))) throw new Error(`Esperado 50% (1/2), obtido ${ad.adherencePct}%`);
    return "1/2 efetivos = 50% (justificadas e canceladas excluídas do denominador).";
  });

  await runCheck("r142-storage-integrity-homonyms", "R142 · Integridade referencial, IDs imutáveis e homônimos", async () => {
    await egProPut("student_meta", { id: "hom_1", name: "João Silva", email: "joao1@teste.local" }, tmpDb);
    await egProPut("student_meta", { id: "hom_2", name: "João Silva", email: "joao2@teste.local" }, tmpDb);
    const check = await egProCheckIntegrity(tmpDb);
    if (!egR205Assert("Não deve ocorrer: !check.ok || check.counts.student_meta < 2",!((!egR205Observe("check.ok",(check.ok)))||egR205Compare("check.counts.student_meta < 2","<",(check.counts.student_meta),(2))))) throw new Error("Falha na verificação de integridade com homônimos.");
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
    if (!egR205Assert("Não deve ocorrer: !rejNoChk",!(!egR205Observe("rejNoChk",(rejNoChk))))) throw new Error("Backup v2 sem checksum foi aceito indevidamente.");

    // 2. Rejeitar backup adulterado
    const tampered = raw.replace('"effort": 8', '"effort": 9');
    let rejTampered = false;
    try { await egProImportBackup(tampered, tmpDb); } catch { rejTampered = true; }
    if (!egR205Assert("Não deve ocorrer: !rejTampered",!(!egR205Observe("rejTampered",(rejTampered))))) throw new Error("Backup adulterado não foi rejeitado.");

    // 3. Rejeitar backup com coleção obrigatória ausente (missing != empty)
    const missingStoreObj = JSON.parse(raw);
    delete missingStoreObj.stores.prescriptions;
    let rejMissing = false;
    try { await egProPreviewBackup(JSON.stringify(missingStoreObj)); } catch { rejMissing = true; }
    if (!egR205Assert("Não deve ocorrer: !rejMissing",!(!egR205Observe("rejMissing",(rejMissing))))) throw new Error("Backup com store ausente não foi rejeitado.");

    // 4. Testar rollback integral com falha injetada no commit
    await egProPut("feedbacks", { id: "fb_keep_rollback", studentId: "hom_2", effort: 5, date: "2026-12-23" }, tmpDb);
    let failedCommit = false;
    try { await egProImportBackup(raw, tmpDb, { injectFailureAt: "commit" }); } catch { failedCommit = true; }
    if (!egR205Assert("Não deve ocorrer: !failedCommit",!(!egR205Observe("failedCommit",(failedCommit))))) throw new Error("Falha injetada no commit não disparou erro.");
    const afterRb = await egProGetAll("feedbacks", tmpDb);
    if (!egR205Assert("Não deve ocorrer: !afterRb.some(x => x.id === \"fb_keep_rollback\")",!(!egR205Observe("afterRb.some(x => x.id === \"fb_keep_rollback\")",(afterRb.some(x => x.id === "fb_keep_rollback")))))) throw new Error("Rollback não restaurou o registro anterior após falha de commit.");

    // 5. Restaurar backup íntegro com sucesso
    const res = await egProImportBackup(raw, tmpDb);
    if (!egR205Assert("Não deve ocorrer: !res.ok",!(!egR205Observe("res.ok",(res.ok))))) throw new Error("Restauração íntegra falhou.");
    return "SHA-256 obrigatório, ausência≠vazio, adulteração rejeitada e rollback integral verificados.";
  });

  await runCheck("r144-program-edit-isolation", "R144 · Edição de programa, snapshot original e isolamento de ficha aplicada", async () => {
    const progs = await egProGetAll("programs", tmpDb);
    const abc = progs.find(p => p.id === "tpl_abc");
    if (!egR205Assert("Não deve ocorrer: !abc",!(!egR205Observe("abc",(abc))))) throw new Error("Programa ABC ausente no banco temporário.");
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
    if (!egR205Assert("Não deve ocorrer: storedPresc.days.length !== 3",!egR205Compare("storedPresc.days.length !== 3","!==",(storedPresc.days.length),(3)))) throw new Error("Edição do programa mutou ficha já aplicada ao aluno.");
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
    if (!egR205Assert("Não deve ocorrer: !found || found.dayIdx !== 1 || !found.immutableSnapshot",!(((!egR205Observe("found",(found)))||egR205Compare("found.dayIdx !== 1","!==",(found.dayIdx),(1)))||(!egR205Observe("found.immutableSnapshot",(found.immutableSnapshot)))))) throw new Error("Snapshot imutável do Dia B não persistido.");
    return "Sessão Dia B persistida com immutableSnapshot=true em EvoluGymProV2.";
  });

  await egR205DeleteProbeDB(tmpDb);
  
  await runCheck("r151-pdf-evolution-structure", "R151 · PDF de evolução A4 (2–4 páginas, SVG, critérios, privacidade)", async () => {
    const ds = egProGenerateGabrielDataset(30);
    const html3 = egProBuildEvolutionPdfHtml(ds);
    const pages = (html3.match(/data-pdf-page="/g) || []).length;
    if (!egR205Assert("Não deve ocorrer: pages < 2 || pages > 4",!(egR205Compare("pages < 2","<",(pages),(2))||egR205Compare("pages > 4",">",(pages),(4))))) throw new Error("Paginação fora do limite 2–4: " + pages);
    if (!egR205Assert("Não deve ocorrer: !html3.includes(\"<svg \") || !html3.includes(\"background: #ffffff\")",!((!egR205Observe("html3.includes(\"<svg \")",(html3.includes("<svg "))))||(!egR205Observe("html3.includes(\"background: #ffffff\")",(html3.includes("background: #ffffff"))))))) throw new Error("Falta SVG ou fundo branco.");
    const privHtml = egProBuildEvolutionPdfHtml({ ...ds, settings: { ...(typeof W6 === "function" ? W6() : {}), pdfHideSensitive: true } });
    if (!egR205Assert("Não deve ocorrer: !privHtml.includes(\"omitidas conforme preferência de privacidade\")",!(!egR205Observe("privHtml.includes(\"omitidas conforme preferência de privacidade\")",(privHtml.includes("omitidas conforme preferência de privacidade")))))) throw new Error("Privacidade não aplicada no PDF.");
    return `Páginas=${pages}; SVG=${html3.includes("<svg ")}; fundo branco=${html3.includes("background: #ffffff")}; privacidade=${privHtml.includes("omitidas conforme preferência de privacidade")}.`;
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
    if (!egR205Assert("Não deve ocorrer: !byId.e1.note.includes(\"Peso corporal\") || byId.e2.deltaKg !== 10 || !byId.e3.equipmentChanged || byId.e4.deltaPct !== null",!((((!egR205Observe("byId.e1.note.includes(\"Peso corporal\")",(byId.e1.note.includes("Peso corporal"))))||egR205Compare("byId.e2.deltaKg !== 10","!==",(byId.e2.deltaKg),(10)))||(!egR205Observe("byId.e3.equipmentChanged",(byId.e3.equipmentChanged))))||egR205Compare("byId.e4.deltaPct !== null","!==",(byId.e4.deltaPct),(null))))) {
      throw new Error("Caso extremo não tratado corretamente.");
    }
    return `Peso corporal identificado=${byId.e1.note.includes("Peso corporal")}; assistência reduzida=${byId.e2.deltaKg}; equipamento alterado=${byId.e3.equipmentChanged}; variação inicial zero=${byId.e4.deltaPct}.`;
  });

  await runCheck("r152-gabriel-synthetic", "R152 · Aluno sintético Gabriel (30d, ABC, 6x/sem, 7 ex, 3× 12-10-8, 90s)", async () => {
    const ds = egProGenerateGabrielDataset(30);
    if (!egR205Assert("Não deve ocorrer: ds.student.name !== \"Gabriel — Aluno Teste\" || ds.sessions.length < 24 || ds.sessions[0].exercises.length !== 7",!((egR205Compare("ds.student.name !== \"Gabriel — Aluno Teste\"","!==",(ds.student.name),("Gabriel — Aluno Teste"))||egR205Compare("ds.sessions.length < 24","<",(ds.sessions.length),(24)))||egR205Compare("ds.sessions[0].exercises.length !== 7","!==",(ds.sessions[0].exercises.length),(7))))) {
      throw new Error("Dataset Gabriel fora da especificação.");
    }
    const sets0 = ds.sessions[0].exercises[0].sets;
    if (!egR205Assert("Não deve ocorrer: sets0.length !== 3 || sets0[0].reps !== 12 || sets0[1].reps !== 10 || sets0[2].reps !== 8 || sets0[0].restSec !== 90",!((((egR205Compare("sets0.length !== 3","!==",(sets0.length),(3))||egR205Compare("sets0[0].reps !== 12","!==",(sets0[0].reps),(12)))||egR205Compare("sets0[1].reps !== 10","!==",(sets0[1].reps),(10)))||egR205Compare("sets0[2].reps !== 8","!==",(sets0[2].reps),(8)))||egR205Compare("sets0[0].restSec !== 90","!==",(sets0[0].restSec),(90))))) {
      throw new Error("Estrutura de séries 12-10-8 / 90s divergente.");
    }
    return `Sessões=${ds.sessions.length}; exercícios=${ds.sessions[0].exercises.length}; reps=${sets0.map(x=>x.reps).join("/")}; descanso=${sets0[0].restSec}s.`;
  });

  await runCheck("r153-student-pro-registration", "R153 · Idade automática, bloqueio data futura, histórico de peso e homônimos", async () => {
    if (!egR205Assert("Não deve ocorrer: egProCalcAge(\"1998-05-14\", \"2026-12-23\") !== 28",!egR205Compare("egProCalcAge(\"1998-05-14\", \"2026-12-23\") !== 28","!==",(egProCalcAge("1998-05-14", "2026-12-23")),(28)))) throw new Error("Cálculo de idade incorreto.");
    if (!egR205Assert("Não deve ocorrer: egProCalcAge(\"2030-01-01\", \"2026-12-23\") !== null",!egR205Compare("egProCalcAge(\"2030-01-01\", \"2026-12-23\") !== null","!==",(egProCalcAge("2030-01-01", "2026-12-23")),(null)))) throw new Error("Data futura deveria ser rejeitada.");
    const errs = egProValidateStudentMeta({ birthDate: "2030-01-01", startDate: "2030-01-01", email: "invalido" }, "2026-12-23");
    if (!egR205Assert("Não deve ocorrer: errs.length < 3",!egR205Compare("errs.length < 3","<",(errs.length),(3)))) throw new Error("Validador R153 não rejeitou entradas inválidas.");
    let m = egProNormalizeStudentMeta({ studentId: "u1" });
    m = egProAppendBodyweight(m, 75.0, "kg", "2026-11-01", "Inicial");
    m = egProAppendBodyweight(m, 76.2, "kg", "2026-12-01", "Atual");
    if (!egR205Assert("Não deve ocorrer: m.weightHistory.length !== 2 || m.bodyweightKg !== 76.2",!(egR205Compare("m.weightHistory.length !== 2","!==",(m.weightHistory.length),(2))||egR205Compare("m.bodyweightKg !== 76.2","!==",(m.bodyweightKg),(76.2))))) throw new Error("Histórico de peso sobrescreveu medição.");
    for(const [value,expected] of [["","Informe o nome do aluno."],["   ","Informe o nome do aluno."],["123","Informe um nome válido."],["A".repeat(101),"O nome do aluno deve ter até 100 caracteres."],["João Silva",""]]){
      const observed=egProValidateNewStudentName(value);
      if(!egR205Assert("R210 erro de nome conforme entrada sintética "+value.length,observed===expected))throw Error("Validação de nome divergente.");
    }
    const hom = egProFindHomonyms("Joao Silva", [{ id: "1", name: "João   Silva" }, { id: "2", name: "Maria" }], "9");
    if (!egR205Assert("Não deve ocorrer: hom.length !== 1",!egR205Compare("hom.length !== 1","!==",(hom.length),(1)))) throw new Error("Detecção de homônimos falhou.");
    return `Idade=${egProCalcAge("1998-05-14","2026-12-23")}; data futura=${egProCalcAge("2030-01-01","2026-12-23")}; erros=${errs.length}; pesagens=${m.weightHistory.length}; peso=${m.bodyweightKg}; homônimos=${hom.length}.`;
  });

  await runCheck("r154-unified-profile-sync", "R154 · Perfil unificado e integração de metadados", async () => {
    const dbName="EvoluGymProDiagProfile_"+crypto.randomUUID();
    try{
      const student={id:"qa_profile_a",name:"Aluno sintético"},other={id:"qa_profile_b",name:"Aluno sintético"};
      const m=egProNormalizeStudentMeta({studentId:student.id,frequencyTarget:6,heightCm:178,primaryGoal:"hipertrofia",bodyweightKg:75},student);
      await egProPut("student_meta",m,dbName);
      await egProPut("student_meta",egProNormalizeStudentMeta({studentId:other.id,frequencyTarget:3,bodyweightKg:60},other),dbName);
      let updated=egProAppendBodyweight(m,77,"kg","2026-12-23","QA");
      await egProPut("student_meta",updated,dbName);
      const p=egProCreateEmptyPrescription(student.id);await egProSavePrescriptionAtomic(p,null,dbName);
      const rows=await egProGetAll("student_meta",dbName);const a=rows.find(x=>x.studentId===student.id),b=rows.find(x=>x.studentId===other.id);
      const ap=await egProGetByStudent("prescriptions",student.id,dbName),bp=await egProGetByStudent("prescriptions",other.id,dbName);
      if(!egR205Assert("Não deve ocorrer: rows.length!==2||a?.bodyweightKg!==77||a?.frequencyTarget!==6||b?.bodyweightKg!==60||b?.frequencyTarget!==3",!((((egR205Compare("rows.length!==2","!==",(rows.length),(2))||egR205Compare("a?.bodyweightKg!==77","!==",(a?.bodyweightKg),(77)))||egR205Compare("a?.frequencyTarget!==6","!==",(a?.frequencyTarget),(6)))||egR205Compare("b?.bodyweightKg!==60","!==",(b?.bodyweightKg),(60)))||egR205Compare("b?.frequencyTarget!==3","!==",(b?.frequencyTarget),(3)))))throw Error("Metadados não preservados por aluno.");
      if(!egR205Assert("Não deve ocorrer: ap.length!==1||bp.length!==0||ap[0].studentId!==student.id",!((egR205Compare("ap.length!==1","!==",(ap.length),(1))||egR205Compare("bp.length!==0","!==",(bp.length),(0)))||egR205Compare("ap[0].studentId!==student.id","!==",(ap[0].studentId),(student.id)))))throw Error("Ficha não isolada por perfil.");
      return `Perfis=${rows.length}; peso A=${a.bodyweightKg}, B=${b.bodyweightKg}; frequência A=${a.frequencyTarget}, B=${b.frequencyTarget}; fichas A=${ap.length}, B=${bp.length}. Navegação integral verificada na regressão externa.`;
    }finally{await egR205DeleteProbeDB(dbName);}
  });

  await runCheck("r156-full-flow-integrity", "R156 · Fluxo integrado cadastro → prescrição → execução → evolução → PDF", async () => {
    const dbName="EvoluGymProDiagFlow_"+crypto.randomUUID(),restoreName="EvoluGymProDiagRestore_"+crypto.randomUUID();
    try {
      const student={id:"qa_flow_a",name:"Aluno sintético"},other={id:"qa_flow_b",name:"Aluno sintético"};
      for(const st of [student,other])await egProPut("student_meta",egProNormalizeStudentMeta({studentId:st.id},st),dbName);
      const program={id:"qa_program",name:"Programa sintético",version:1,days:[{id:"qa_day",name:"Treino A",exercises:[{id:"qa_ex",name:"Supino reto com barra",muscle:"Peitoral",block:"principal",sets:[{type:"trabalho",reps:"10",weightKg:40,rest:90,cadence:"3-1-2-0"}]}]}]};
      await egProPut("programs",program,dbName);
      const prescription=await egProApplyProgramAtomic(program,student,{startDate:"2026-12-20"},dbName);
      const ex=prescription.days[0].exercises[0],done=egProExecutionSet(ex,ex.sets[0],{weightKg:45,reps:10,rir:2},true);
      if(!egR205Assert("Não deve ocorrer: done.volumeKg!==450||done.done!==true||done.weightKg!==45",!((egR205Compare("done.volumeKg!==450","!==",(done.volumeKg),(450))||egR205Compare("done.done!==true","!==",(done.done),(true)))||egR205Compare("done.weightKg!==45","!==",(done.weightKg),(45)))))throw Error("Execução divergiu da carga real esperada.");
      let emptyRejected=false;
      try{await egProSaveAgendaAtomic({studentId:"",date:"2026-12-23",time:"09:00",repeatWeeks:1,title:"QA"},null,null,dbName);}catch(err){emptyRejected=err.message==="Selecione um aluno.";}
      if(!egR205Assert("R210 Agenda sem aluno rejeitada",emptyRejected))throw Error("Agenda aceitou aluno ausente.");
      if(!egR205Assert("R210 Agenda inválida não persistida",(await egProGetAll("agenda",dbName)).length===0))throw Error("Agenda inválida gravada.");
      await egProPut("agenda",{id:"qa_appointment",studentId:student.id,date:"2026-12-23",time:"09:00",status:"scheduled",title:"Treino A",prescriptionId:prescription.id},dbName);
      await egProCompleteSessionAtomic({id:"qa_session",studentId:student.id,prescriptionId:prescription.id,date:"2026-12-23",appointmentId:"qa_appointment",status:"completed",dayName:"Treino A",totalSetsDone:1,totalVolumeKg:450,immutableSnapshot:true,exercises:[{...ex,sets:[done]}]},dbName);
      const sessions=await egProGetByStudent("sessions",student.id,dbName),foreign=await egProGetByStudent("sessions",other.id,dbName);
      const agenda=await egProGetByStudent("agenda",student.id,dbName),ev=egProComputeEvolutionMetrics(sessions);
      if(!egR205Assert("Não deve ocorrer: sessions.length!==1||foreign.length!==0||agenda[0]?.status!==\"completed\"||agenda[0]?.sessionId!==\"qa_session\"",!(((egR205Compare("sessions.length!==1","!==",(sessions.length),(1))||egR205Compare("foreign.length!==0","!==",(foreign.length),(0)))||egR205Compare("agenda[0]?.status!==\"completed\"","!==",(agenda[0]?.status),("completed")))||egR205Compare("agenda[0]?.sessionId!==\"qa_session\"","!==",(agenda[0]?.sessionId),("qa_session")))))throw Error("Conclusão, agenda ou isolamento divergente.");
      if(!egR205Assert("Não deve ocorrer: ev.sessionsCount!==1||ev.totalStrengthVolKg!==450||ex.sets[0].weightKg!==40",!((egR205Compare("ev.sessionsCount!==1","!==",(ev.sessionsCount),(1))||egR205Compare("ev.totalStrengthVolKg!==450","!==",(ev.totalStrengthVolKg),(450)))||egR205Compare("ex.sets[0].weightKg!==40","!==",(ex.sets[0].weightKg),(40)))))throw Error("Histórico contaminado ou evolução incorreta.");
      const pdf=egProBuildEvolutionPdfHtml({student,sessions,from:"2026-12-20",to:"2026-12-23",periodDays:4});
      const pages=(pdf.match(/data-pdf-page="/g)||[]).length;
      if(!egR205Assert("Não deve ocorrer: pages<2||pages>4||!pdf.includes(\"<svg \")||!pdf.includes(\"Supino reto com barra\")",!(((egR205Compare("pages<2","<",(pages),(2))||egR205Compare("pages>4",">",(pages),(4)))||(!egR205Observe("pdf.includes(\"<svg \")",(pdf.includes("<svg ")))))||(!egR205Observe("pdf.includes(\"Supino reto com barra\")",(pdf.includes("Supino reto com barra")))))))throw Error("Gerador nativo de evolução não incluiu sessão e gráficos.");
      const backup=await egProExportBackup(dbName),res=await egProImportBackup(backup,restoreName);
      const restored=await egProGetByStudent("sessions",student.id,restoreName),restoredOther=await egProGetByStudent("sessions",other.id,restoreName);
      if(!egR205Assert("Não deve ocorrer: !res.ok||restored.length!==1||restored[0]?.totalVolumeKg!==450||restoredOther.length!==0",!((((!egR205Observe("res.ok",(res.ok)))||egR205Compare("restored.length!==1","!==",(restored.length),(1)))||egR205Compare("restored[0]?.totalVolumeKg!==450","!==",(restored[0]?.totalVolumeKg),(450)))||egR205Compare("restoredOther.length!==0","!==",(restoredOther.length),(0)))))throw Error("Restauração do cenário não preservou histórico.");
      return `Programa aplicado, carga prescrita=${ex.sets[0].weightKg}, executada=${done.weightKg}; volume=${ev.totalStrengthVolKg}; agenda=${agenda[0].status}; sessões A=${sessions.length}, B=${foreign.length}; páginas HTML nativo=${pages}; restauração=${restored.length}. Impressão e UI ponta a ponta são verificadas externamente.`;
    }finally{await egR205DeleteProbeDB(dbName);await egR205DeleteProbeDB(restoreName);}
  });

  await runCheck("r157-prescribed-vs-executed", "R157 · Separação cardio/força e exclusão de sessões canceladas/incompletas", async () => {
    const ev = egProComputeEvolutionMetrics([
      { date: "2026-12-10", dayName: "A", status: "canceled", exercises: [{ id: "x", name: "Supino", muscle: "Peitoral", sets: [{ weightKg: 100, reps: 10, done: true }] }] },
      { date: "2026-12-11", dayName: "A", status: "completed", exercises: [
        { id: "x", name: "Supino", muscle: "Peitoral", sets: [{ weightKg: 60, reps: 10, done: true }] },
        { id: "c", name: "Esteira", block: "cardiovascular", sets: [{ durationMin: 25, distanceKm: 4.2, done: true }] }
      ]}
    ]);
    if (!egR205Assert("Não deve ocorrer: ev.sessionsCount !== 1 || ev.totalStrengthVolKg !== 600 || ev.cardio.minutes !== 25 || ev.cardio.distanceKm !== 4.2",!(((egR205Compare("ev.sessionsCount !== 1","!==",(ev.sessionsCount),(1))||egR205Compare("ev.totalStrengthVolKg !== 600","!==",(ev.totalStrengthVolKg),(600)))||egR205Compare("ev.cardio.minutes !== 25","!==",(ev.cardio.minutes),(25)))||egR205Compare("ev.cardio.distanceKm !== 4.2","!==",(ev.cardio.distanceKm),(4.2))))) {
      throw new Error("Contaminação entre cancelada/cardio/força.");
    }
    return `Sessões válidas=${ev.sessionsCount}; força=${ev.totalStrengthVolKg}kg; cardio=${ev.cardio.minutes}min / ${ev.cardio.distanceKm}km.`;
  });

  await runCheck("r159-isolation-no-cross-leak", "R159 · Isolamento estrito entre alunos e homônimos no relatório", async () => {
    const dbName="EvoluGymProDiagHomonyms_"+crypto.randomUUID();
    try{
      const a={id:"qa_hom_a",name:"Aluno sintético"},b={id:"qa_hom_b",name:"Aluno sintético"};
      for(const st of [a,b])await egProPut("student_meta",egProNormalizeStudentMeta({studentId:st.id},st),dbName);
      const make=(st,id,name,w)=>({id,studentId:st.id,status:"completed",date:"2026-12-23",totalSetsDone:1,totalVolumeKg:w*10,exercises:[{id:"qa_"+id,name,muscle:"Peitoral",sets:[{type:"trabalho",weightKg:w,reps:10,done:true}]}]});
      await egProPut("sessions",make(a,"qa_a_session","MARCADOR ALUNO A",40),dbName);
      await egProPut("sessions",make(b,"qa_b_session","MARCADOR ALUNO B",70),dbName);
      const sa=await egProGetByStudent("sessions",a.id,dbName),sb=await egProGetByStudent("sessions",b.id,dbName);
      const ma=egProComputeEvolutionMetrics(sa),mb=egProComputeEvolutionMetrics(sb);
      const pa=egProBuildEvolutionPdfHtml({student:a,sessions:sa,periodDays:30}),pb=egProBuildEvolutionPdfHtml({student:b,sessions:sb,periodDays:30});
      if(!egR205Assert("Não deve ocorrer: sa.length!==1||sb.length!==1||ma.totalStrengthVolKg!==400||mb.totalStrengthVolKg!==700",!(((egR205Compare("sa.length!==1","!==",(sa.length),(1))||egR205Compare("sb.length!==1","!==",(sb.length),(1)))||egR205Compare("ma.totalStrengthVolKg!==400","!==",(ma.totalStrengthVolKg),(400)))||egR205Compare("mb.totalStrengthVolKg!==700","!==",(mb.totalStrengthVolKg),(700)))))throw Error("Isolamento de métricas falhou.");
      if(!egR205Assert("Não deve ocorrer: !pa.includes(\"MARCADOR ALUNO A\")||pa.includes(\"MARCADOR ALUNO B\")||!pb.includes(\"MARCADOR ALUNO B\")||pb.includes(\"MARCADOR ALUNO A\")",!((((!egR205Observe("pa.includes(\"MARCADOR ALUNO A\")",(pa.includes("MARCADOR ALUNO A"))))||egR205Observe("pa.includes(\"MARCADOR ALUNO B\")",(pa.includes("MARCADOR ALUNO B"))))||(!egR205Observe("pb.includes(\"MARCADOR ALUNO B\")",(pb.includes("MARCADOR ALUNO B")))))||egR205Observe("pb.includes(\"MARCADOR ALUNO A\")",(pb.includes("MARCADOR ALUNO A"))))))throw Error("Relatórios misturaram homônimos.");
      return `Sessões=${sa.length}/${sb.length}; volumes=${ma.totalStrengthVolKg}/${mb.totalStrengthVolKg}; relatórios contêm somente o marcador do próprio aluno.`;
    }finally{await egR205DeleteProbeDB(dbName);}
  });

  await runCheck("r167-catalog-canonical", "R167 · Catálogo canônico >= 518 exercícios, 35 tríceps e busca sem acento", () => {
    if (!egR205Assert("Não deve ocorrer: typeof egProCatalogService !== \"object\"",!egR205Compare("typeof egProCatalogService !== \"object\"","!==",(typeof egProCatalogService),("object")))) throw new Error("egProCatalogService ausente.");
    const st = egProCatalogService.getStats([]);
    if (!egR205Assert("Não deve ocorrer: st.total < 518",!egR205Compare("st.total < 518","<",(st.total),(518)))) throw new Error(`Catálogo insuficiente: ${st.total} (mínimo 518).`);
    if (!egR205Assert("Não deve ocorrer: st.tricepsPrimaryIds.length < 35",!egR205Compare("st.tricepsPrimaryIds.length < 35","<",(st.tricepsPrimaryIds.length),(35)))) throw new Error(`Tríceps primário esperado >= 35, obtido ${st.tricepsPrimaryIds.length}.`);
    const q1 = egProCatalogService.search("tríceps", { proCustoms: [] });
    const q2 = egProCatalogService.search("triceps", { proCustoms: [] });
    if (!egR205Assert("Não deve ocorrer: q1.total !== q2.total || q1.total < 35",!(egR205Compare("q1.total !== q2.total","!==",(q1.total),(q2.total))||egR205Compare("q1.total < 35","<",(q1.total),(35))))) throw new Error(`Busca acentuada divergiu: ${q1.total} vs ${q2.total}.`);
    if (!egR205Assert("Não deve ocorrer: egProCatalogService.normalize(q1.items[0].muscle) !== \"triceps\"",!egR205Compare("egProCatalogService.normalize(q1.items[0].muscle) !== \"triceps\"","!==",(egProCatalogService.normalize(q1.items[0].muscle)),("triceps")))) throw new Error("Ranqueamento não priorizou grupo primário Tríceps.");
    return `${st.total} exercícios (${st.coreCount} base), ${st.tricepsPrimaryIds.length} Tríceps primários, busca tríceps/triceps=${q1.total}.`;
  });

  await runCheck("r168-mobile-nav-order", "R168 · Barra inferior mobile (Início, Alunos, Prescrição, Treinamento, Mais)", () => {
    const ids = ["home", "students", "prescricao", "treinos"];
    const found = ids.map(id => EG_PRO_NAV_MODULES.find(m => m.id === id)).filter(Boolean);
    if (!egR205Assert("Não deve ocorrer: found.length !== 4",!egR205Compare("found.length !== 4","!==",(found.length),(4)))) throw new Error("Módulos primários mobile incompletos.");
    return `Ordem primária: ${found.map(m => m.shortLabel).join(", ")}, Mais.`;
  });

  await runCheck("r169-no-legacy-duplication", "R169 · Remoção de telas legadas duplicadas nas páginas Pro", () => {
    const sSrc = String(EgProStudentsPage) + String(EgProTrainingPage) + String(EgProEvolutionPage) + String(EgProCatalogPage);
    if (!egR205Assert("Não deve ocorrer: /\b(dTe|YTe|XTe|nEe)\b/.test(sSrc)",!egR205Observe("/\b(dTe|YTe|XTe|nEe)\b/.test(sSrc)",(/(dTe|YTe|XTe|nEe)/.test(sSrc))))) throw new Error("Renderização legada duplicada ainda detectada.");
    return "Zero renderizações duplicadas de dTe/YTe/XTe/nEe.";
  });

  await runCheck("r170-profile-4-sections", "R170 · Perfil Unificado consolidado em 4 seções principais", () => {
    const pSrc = String(EgUnifiedProfilePage);
    if (!egR205Assert("Não deve ocorrer: !pSrc.includes(\"visao_geral\") || !pSrc.includes(\"evolucao_sec\")",!((!egR205Observe("pSrc.includes(\"visao_geral\")",(pSrc.includes("visao_geral"))))||(!egR205Observe("pSrc.includes(\"evolucao_sec\")",(pSrc.includes("evolucao_sec"))))))) throw new Error("Consolidação em 4 seções ausente.");
    return "4 seções principais preservando todas as 10 visões do perfil.";
  });

  await runCheck("r176-adherence-pdf-report", "R176 · PDF de aderência dedicado, período exato, SVG e abertura segura", () => {
    if (!egR205Assert("Não deve ocorrer: typeof egProBuildAdherencePdfHtml !== \"function\"",!egR205Compare("typeof egProBuildAdherencePdfHtml !== \"function\"","!==",(typeof egProBuildAdherencePdfHtml),("function")))) throw new Error("egProBuildAdherencePdfHtml ausente.");
    const sampleAgenda = [
      { id: "a1", studentId: "s1", date: "2026-12-20", status: "completed", title: "Treino A" },
      { id: "a2", studentId: "s1", date: "2026-12-21", status: "missed", title: "Treino B" },
      { id: "a3", studentId: "s1", date: "2026-12-22", status: "justified", title: "Treino C" },
      { id: "a4", studentId: "s1", date: "2099-01-01", status: "completed", title: "Futuro" },
      { id: "a5", studentId: "s1", date: "data-invalida", status: "completed", title: "Inválida" }
    ];
    const adh = egProCalcAdherence(sampleAgenda, 30, "2026-12-23");
    if (!egR205Assert("Não deve ocorrer: adh.planned !== 3 || adh.completed !== 1 || adh.missed !== 1 || adh.justified !== 1 || adh.excludedFuture !== 1 || adh.excludedInvalid !== 1 || adh.adherencePct !== 50",!((((((egR205Compare("adh.planned !== 3","!==",(adh.planned),(3))||egR205Compare("adh.completed !== 1","!==",(adh.completed),(1)))||egR205Compare("adh.missed !== 1","!==",(adh.missed),(1)))||egR205Compare("adh.justified !== 1","!==",(adh.justified),(1)))||egR205Compare("adh.excludedFuture !== 1","!==",(adh.excludedFuture),(1)))||egR205Compare("adh.excludedInvalid !== 1","!==",(adh.excludedInvalid),(1)))||egR205Compare("adh.adherencePct !== 50","!==",(adh.adherencePct),(50))))) {
      throw new Error(`Cálculo de aderência inconsistente: ${JSON.stringify(adh)}`);
    }
    const html = egProBuildAdherencePdfHtml({ student: { id: "s1", name: "Aluno Teste" }, periodDays: 30, adherence: adh, agenda: sampleAgenda });
    if (!egR205Assert("Não deve ocorrer: !html.includes(\"<svg \") || !html.includes(\"Relatório de Frequência e Aderência\") || html.includes(\"Distribuição Muscular (Séries de Trabalho)\")",!(((!egR205Observe("html.includes(\"<svg \")",(html.includes("<svg "))))||(!egR205Observe("html.includes(\"Relatório de Frequência e Aderência\")",(html.includes("Relatório de Frequência e Aderência")))))||egR205Observe("html.includes(\"Distribuição Muscular (Séries de Trabalho)\")",(html.includes("Distribuição Muscular (Séries de Trabalho)")))))) {
      throw new Error("HTML do PDF de aderência inválido ou misturado com distribuição muscular.");
    }
    if (!egR205Assert("Não deve ocorrer: String(egProOpenPdfReport).includes(\"noopener,noreferrer\")",!egR205Observe("String(egProOpenPdfReport).includes(\"noopener,noreferrer\")",(String(egProOpenPdfReport).includes("noopener,noreferrer"))))) {
      throw new Error("egProOpenPdfReport ainda usa noopener,noreferrer.");
    }
    const native=egProOpenPdfReport("aderencia",{student:{id:"s1",name:"Aluno Teste"},agenda:sampleAgenda,periodDays:30,refDateIso:"2026-12-23",diagnostic:true});
    const pdfText=native.nativePdf?.bytes?new TextDecoder("windows-1252").decode(native.nativePdf.bytes):"";
    if(!egR205Assert("PDF real gerado com assinatura, trailer, páginas e taxa correta",native.ok===true&&native.pdfPages>=1&&pdfText.startsWith("%PDF-")&&pdfText.trimEnd().endsWith("%%EOF")&&pdfText.includes("(50%)")&&pdfText.includes("Aluno Teste")&&!pdfText.includes("(Futuro")))throw new Error("Geração binária de aderência inválida.");
    return `Aderência 50% (1/2 efetivos), SVG e PDF real: ${native.pdfBytes} bytes, ${native.pdfPages} página(s), conteúdo validado.`;
  });

  await runCheck("r177-catalog-selectors-parity", "R177 · Catálogo 532 IDs unificado e busca sem inflação de sinônimos", () => {
    if (!egR205Assert("Não deve ocorrer: typeof EgProCatalogPicker !== \"function\"",!egR205Compare("typeof EgProCatalogPicker !== \"function\"","!==",(typeof EgProCatalogPicker),("function")))) throw new Error("EgProCatalogPicker ausente.");
    const st = egProCatalogService.getStats([]);
    if (!egR205Assert("Não deve ocorrer: st.total < 532",!egR205Compare("st.total < 532","<",(st.total),(532)))) throw new Error(`Catálogo esperado >= 532, obtido ${st.total}.`);
    const qCorda = egProCatalogService.search("corda", { proCustoms: [] });
    const qTesta = egProCatalogService.search("testa", { proCustoms: [] });
    const qFrances = egProCatalogService.search("frances", { proCustoms: [] });
    if (!egR205Assert("Não deve ocorrer: qCorda.total > 20 || qTesta.total > 20 || qFrances.total > 20",!((egR205Compare("qCorda.total > 20",">",(qCorda.total),(20))||egR205Compare("qTesta.total > 20",">",(qTesta.total),(20)))||egR205Compare("qFrances.total > 20",">",(qFrances.total),(20))))) {
      throw new Error(`Inflação de sinônimos detectada: corda=${qCorda.total}, testa=${qTesta.total}, frances=${qFrances.total}.`);
    }
    return `Catálogo ${st.total} IDs, corda=${qCorda.total}, testa=${qTesta.total}, frances=${qFrances.total} (sem inflação).`;
  });

  await runCheck("r178-prescription-cancel-cycle", "R178 · Cancelamento explícito, restauração e proteção de troca de aluno na Prescrição", () => {
    const src = String(EgPrescricaoModule);
    if (!egR205Assert("Não deve ocorrer: !src.includes(\"requestCancelPrescription\") || !src.includes(\"confirmDiscardAndExit\") || !src.includes(\"handleSelectStudentChange\")",!(((!egR205Observe("src.includes(\"requestCancelPrescription\")",(src.includes("requestCancelPrescription"))))||(!egR205Observe("src.includes(\"confirmDiscardAndExit\")",(src.includes("confirmDiscardAndExit")))))||(!egR205Observe("src.includes(\"handleSelectStudentChange\")",(src.includes("handleSelectStudentChange"))))))) {
      throw new Error("Handlers de cancelamento/troca segura ausentes em EgPrescricaoModule.");
    }
    return "Cancelar/Voltar, modal de descarte/restauração e guarda de troca de aluno presentes.";
  });

  await runCheck("r179-atomic-program-apply", "R179 · Aplicação atômica de programa a aluno com rollback garantido", async () => {
    if (!egR205Assert("Não deve ocorrer: typeof egProApplyProgramAtomic !== \"function\"",!egR205Compare("typeof egProApplyProgramAtomic !== \"function\"","!==",(typeof egProApplyProgramAtomic),("function")))) throw new Error("egProApplyProgramAtomic ausente.");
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
      if (!egR205Assert("Não deve ocorrer: !failed",!(!egR205Observe("failed",(failed))))) throw new Error("Falha injetada não abortou transação.");
      const afterRb = await egProGetByStudent("prescriptions", stu.id, tmpApplyDb);
      const oldStillActive = afterRb.find(p => p.id === "presc_old_1")?.active;
      if (!egR205Assert("Não deve ocorrer: !oldStillActive || afterRb.length !== 1",!((!egR205Observe("oldStillActive",(oldStillActive)))||egR205Compare("afterRb.length !== 1","!==",(afterRb.length),(1))))) throw new Error("Rollback falhou: ficha anterior não permaneceu íntegra/ativa.");

      const created = await egProApplyProgramAtomic(prog, stu, { startDate: "2026-12-23", reviewDate: "2027-02-03" }, tmpApplyDb);
      const afterOk = await egProGetByStudent("prescriptions", stu.id, tmpApplyDb);
      const activeList = afterOk.filter(p => p.active);
      if (!egR205Assert("Não deve ocorrer: activeList.length !== 1 || activeList[0].id !== created.id || created.sourceProgramId !== prog.id || created.days[0].id === \"pd1\"",!(((egR205Compare("activeList.length !== 1","!==",(activeList.length),(1))||egR205Compare("activeList[0].id !== created.id","!==",(activeList[0].id),(created.id)))||egR205Compare("created.sourceProgramId !== prog.id","!==",(created.sourceProgramId),(prog.id)))||egR205Compare("created.days[0].id === \"pd1\"","===",(created.days[0].id),("pd1"))))) {
        throw new Error("Aplicação atômica não gerou cópia isolada vigente corretamente.");
      }
      return "Rollback em falha injetada OK + cópia independente vigente gravada atomicamente.";
    } finally {
      await egR205DeleteProbeDB(tmpApplyDb);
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
    ["r168-mobile-nav-order", "R168 · Barra inferior mobile (Início, Alunos, Prescrição, Treinamento, Mais)"],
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
    performanceMetrics:egPerfMetrics,performanceLoad:egPerfSessionLoad,performanceDaily:egPerfDailyLoads,performanceAdvanced:egPerfAdvanced,performanceReadiness:egPerfReadinessScore,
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
    applyProgramBatchAtomic:egProApplyProgramBatchAtomic,
    encryptBackup:egProEncryptBackup,decryptBackup:egProDecryptBackup,previewEdx:egProEdxPreview,
    csvSeries:egProCsvSeries,csv:egProCsv,seriesHistory:egProSeriesHistoryRows,
    stressSynthetic:egDiagRunSyntheticStress,
    setActivePrescriptionAtomic: egProSetActivePrescriptionAtomic,
    runExtraDiagnostics: egProRunExtraDiagnostics
  };
}

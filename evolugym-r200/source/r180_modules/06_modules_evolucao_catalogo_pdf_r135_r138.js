/* ==========================================================================
   EvoluGym Professional 2.0 — Módulos R135–R136 (Estatísticas & Gráficos),
   R137 (Catálogo & Equipamentos) e R138/R176 (Relatórios PDF A4 & Aderência)
   ========================================================================== */

/**
 * R176 — Constrói o HTML A4 dedicado do Relatório de Frequência e Aderência,
 * totalmente separado da distribuição muscular, com período exato, critérios
 * transparentes, detalhamento de status e gráfico vetorial SVG.
 */
function egProBuildAdherencePdfHtml(payload = {}) {
  const cfg = payload.settings || (typeof W6 === "function" ? W6() : {});
  const hideSensitive = Boolean(cfg.pdfPrivacyHideSensitive || cfg.privacyHideSensitive || cfg.pdfHideSensitive);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const fmtBr = iso => (typeof egProFmtDateBr === "function" ? egProFmtDateBr(iso) : String(iso || "—"));

  const {periodDays,adh}=egProAdherenceReportData(payload);

  const studentLabel = payload.student?.name
    ? esc(payload.student.name)
    : esc(payload.scope?egProReportScopeLabel(payload):"Consolidado — Todos os alunos");
  const studentMap = new Map((payload.students || []).map(s => [String(s.id), s.name]));

  const statusLabels = {
    completed: "Realizado",
    missed: "Falta",
    justified: "Falta justificada",
    canceled: "Cancelado",
    scheduled: "Pendente / Agendado",
    pending: "Pendente / Agendado"
  };

  const bars = [
    { label: "Realizados", value: adh.completed, color: "#16a34a" },
    { label: "Faltas", value: adh.missed, color: "#dc2626" },
    { label: "Faltas justificadas", value: adh.justified, color: "#d97706" },
    { label: "Cancelados", value: adh.canceled, color: "#64748b" },
    { label: "Pendentes", value: adh.pending, color: "#2563eb" }
  ];
  const maxBar = Math.max(1, ...bars.map(b => b.value));
  const svgRows = bars.map((b, i) => {
    const y = 14 + i * 30;
    const w = b.value > 0 ? Math.max(10, Math.round((b.value / maxBar) * 340)) : 0;
    return `<g>
      <text x="4" y="${y + 14}" fill="#111827" font-size="12" font-weight="600">${esc(b.label)}</text>
      <rect x="155" y="${y + 2}" width="340" height="16" rx="4" fill="#f3f4f6" />
      ${w > 0 ? `<rect x="155" y="${y + 2}" width="${w}" height="16" rx="4" fill="${b.color}" />` : ""}
      <text x="505" y="${y + 14}" fill="#111827" font-size="12" font-weight="700">${b.value}</text>
    </g>`;
  }).join("");

  const items = adh.items || [];
  const tableRows = items.slice(0, 60).map(item => {
    const stName = statusLabels[item.status] || item.status || "Agendado";
    const stuName = payload.student?.name ? "" : `<td>${esc(studentMap.get(String(item.studentId)) || "—")}</td>`;
    return `<tr>
      <td>${esc(fmtBr(item.date))}${item.time ? ` ${esc(item.time)}` : ""}</td>
      ${stuName}
      <td>${esc(item.title || "Sessão de treino")}</td>
      <td><strong>${esc(stName)}</strong></td>
    </tr>`;
  }).join("");

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
  <title>EvoluGym · Relatório de Frequência e Aderência</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #111827; background: #ffffff; margin: 0; padding: 18px; line-height: 1.45; }
    header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #16a34a; padding-bottom: 10px; margin-bottom: 14px; }
    header img { max-height: 48px; max-width: 140px; object-fit: contain; }
    h1 { font-size: 18px; margin: 0 0 4px; color: #0f172a; }
    h2 { font-size: 14px; margin: 0 0 8px; color: #0f172a; }
    .meta { font-size: 12px; color: #475569; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi { border: 1px solid #d1d5db; border-radius: 8px; padding: 10px; background: #f8fafc; }
    .kpi-label { font-size: 11px; color: #475569; display: block; }
    .kpi-val { font-size: 18px; font-weight: 800; color: #0f172a; }
    .kpi-sub { font-size: 11px; color: #64748b; display: block; }
    .box { border: 1px solid #d1d5db; border-radius: 8px; padding: 12px; margin-bottom: 12px; break-inside: avoid; background: #ffffff; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 6px; }
    th, td { border: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; }
    th { background: #f3f4f6; font-weight: 700; }
    .empty { padding: 14px; text-align: center; color: #64748b; background: #f8fafc; border-radius: 6px; font-size: 12px; }
    footer { margin-top: 16px; font-size: 11px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 8px; display: flex; justify-content: space-between; }
    @media print { .no-print { display: none !important; } body { padding: 0; } }
  </style></head><body>
    <div class="no-print" style="margin-bottom:12px;display:flex;gap:8px;">
      <button onclick="window.print()" style="padding:8px 14px;background:#16a34a;color:#fff;border:0;border-radius:6px;font-weight:700;cursor:pointer;">Imprimir / Salvar PDF A4</button>
      <button onclick="window.close()" style="padding:8px 14px;background:#e5e7eb;color:#111;border:0;border-radius:6px;cursor:pointer;">Fechar</button>
    </div>
    <header>
      <div>
        <h1>Relatório de Frequência e Aderência</h1>
        <div class="meta">
          ${cfg.trainer ? `Profissional: ${esc(cfg.trainer)}` : "EvoluGym Professional 2.0"}
          ${cfg.cref ? ` · ${esc(cfg.cref)}` : ""}
          ${cfg.place ? ` · ${esc(cfg.place)}` : ""}
        </div>
        <div class="meta"><strong>Escopo:</strong> ${studentLabel} &nbsp;|&nbsp; <strong>Período:</strong> ${periodDays} dias (${esc(fmtBr(adh.fromDate))} a ${esc(fmtBr(adh.toDate))})</div>
      </div>
      ${cfg.pdfLogo ? `<img src="${esc(cfg.pdfLogo)}" alt="Logotipo profissional">` : ""}
    </header>

    <section class="kpi-grid" data-pdf-adherence-kpis="true">
      <div class="kpi"><span class="kpi-label">Taxa de aderência</span><span class="kpi-val">${adh.adherencePct != null ? `${egProPctBr(adh.adherencePct)}` : "Sem dados"}</span><span class="kpi-sub">${adh.completed} de ${adh.effectiveDenominator} efetivos</span></div>
      <div class="kpi"><span class="kpi-label">Previstos no período</span><span class="kpi-val">${adh.planned}</span><span class="kpi-sub">Frequência: ${adh.weeklyFreq}x/sem</span></div>
      <div class="kpi"><span class="kpi-label">Realizados / Faltas</span><span class="kpi-val">${adh.completed} / ${adh.missed}</span><span class="kpi-sub">Justificadas: ${adh.justified}</span></div>
      <div class="kpi"><span class="kpi-label">Cancelados / Pendentes</span><span class="kpi-val">${adh.canceled} / ${adh.pending}</span><span class="kpi-sub">Excluídos do denominador: ${adh.canceled + adh.justified}</span></div>
    </section>

    <section class="box">
      <h2>Distribuição de frequência no período</h2>
      <svg viewBox="0 0 560 168" width="100%" height="168" role="img" aria-label="Gráfico de frequência e aderência por status">
        ${svgRows}
      </svg>
      <p class="meta" style="margin:6px 0 0;">
        <strong>Critério e fórmula:</strong> ${esc(adh.formula)}. Denominador efetivo = ${adh.effectiveDenominator} (previstos ${adh.planned} − cancelados ${adh.canceled} − justificadas ${adh.justified}).
        ${adh.excludedFuture > 0 ? ` Datas futuras ignoradas: ${adh.excludedFuture}.` : ""}
        ${adh.excludedInvalid > 0 ? ` Registros com data inválida ignorados: ${adh.excludedInvalid}.` : ""}
      </p>
    </section>

    <section class="box">
      <h2>Detalhamento de agendamentos no período (${items.length})</h2>
      ${items.length === 0
        ? `<div class="empty">Nenhum agendamento registrado no período de ${periodDays} dias (${esc(fmtBr(adh.fromDate))} a ${esc(fmtBr(adh.toDate))}).</div>`
        : `<table>
            <thead><tr><th>Data / Hora</th>${payload.student?.name ? "" : "<th>Aluno</th>"}<th>Sessão</th><th>Status</th></tr></thead>
            <tbody>${tableRows}</tbody>
          </table>${items.length > 60 ? `<p class="meta">Exibindo os 60 registros mais recentes de ${items.length}.</p>` : ""}`
      }
    </section>

    ${cfg.pdfOpinion && !hideSensitive && !payload.scope ? `<section class="box"><h2>Parecer técnico</h2><p style="margin:0;font-size:12px;">${esc(cfg.pdfOpinion)}</p></section>` : ""}
    ${hideSensitive ? `<p class="meta">Informações sensíveis omitidas conforme configuração de privacidade.</p>` : ""}
    <footer><span>Gerado em ${new Date().toLocaleString("pt-BR")} · EvoluGym 0.1-R180</span><span>Relatório exclusivo de Aderência · Armazenamento 100% local</span></footer>
  </body></html>`;
}

/** Formata a série com unidades e distinção entre prescrição e execução. */
function egProPdfSetText(ex, st, i, wUnit, dUnit, executed = false) {
  if(st.source==="legacy-import")return "S"+i+" ("+st.type+"): "+egProImportedSetText(ex,st,wUnit,dUnit);
  const value = v => v !== null && v !== undefined && String(v).trim() !== "";
  const rest = st.rest ?? ex.restSec;
  const cadence = st.cadence || ex.cadence;
  const rir = executed ? st.rir : st.rir ?? ex.rir;
  const rpe = executed ? st.rpe : st.rpe ?? ex.rpe;
  const cardio = ex.block === "cardiovascular" || ex.mode === "cardio";
  const weight = ex.unilateral
    ? "E " + egFmtWeight(st.weightLeftKg ?? st.weightKg ?? 0, wUnit) + " / D " + egFmtWeight(st.weightRightKg ?? st.weightKg ?? 0, wUnit)
    : egFmtWeight(st.weightKg ?? 0, wUnit);
  const sem = egProExerciseSemantics(ex);
  const primary = cardio
    ? egFmtDist(st.distanceKm ?? 0, dUnit) + " / " + (st.durationSec ?? 0) + " s" + " · média " + egProFmtSpeed(egProCardioSpeed(st.distanceKm,st.durationSec),dUnit)
    : egR244IsTimed(ex,st) ? (sem.isometric?"Isometria ":"Tempo ") + (st.durationSec ?? "—") + " s · carga " + weight
    : sem.assisted ? (st.reps || "—") + " reps · assistência " + weight
    : sem.bodyweight ? (st.reps || "—") + " reps · carga adicional " + weight
    : (st.reps || "—") + " × " + weight;
  return ["S" + i + " (" + (st.type || "trabalho") + "): " + primary,
    value(rest) ? "Descanso " + rest + " s" : "",
    cadence ? "Cad. " + cadence : "",
    executed ? egProMethodSetSuffix(ex,st) : [egProGroupId(ex)?"Grupo "+egProGroupId(ex):"",egProSegmentPlan(ex,st)?.valid?"Segmentos "+egProSegmentPlan(ex,st).reps.join("+")+" · intervalo "+egProSegmentPlan(ex,st).rest+"s":""].filter(Boolean).join(" · "),
    value(rir) ? "RIR " + rir : "", value(rpe) ? "RPE " + rpe : ""
  ].filter(Boolean).join(" · ");
}

/** Paleta e modelo já disponíveis nas preferências; CSS restrito aos valores conhecidos.
 * Aplica-se a todos os geradores nativos, preservando margens A4 e contraste. */
function egProApplyPdfAppearance(html,cfg={}) {
  const palettes={green:["#4d7c0f","#f1f9e1"],blue:["#1d4ed8","#eff6ff"],slate:["#334155","#f1f5f9"],teal:["#0f766e","#f0fdfa"]};
  const accent=Object.hasOwn(palettes,cfg.pdfAccent)?cfg.pdfAccent:"teal";
  const [ink,soft]=palettes[accent],style=["clean","classic","compact"].includes(cfg.pdfStyle)?cfg.pdfStyle:"clean";
  const css=`<style id="eg-pdf-appearance">
  .pg-head, header {border-bottom-color:${ink}!important}
  .kicker,.pg-head h1,.div-row td,.pos,header h1 {color:${ink}!important}
  .no-print button:first-child {background:${ink}!important}
  svg [stroke="#0f766e"] {stroke:${ink}!important}
  svg [fill="#0f766e"] {fill:${ink}!important}
  ${style==="classic"?`.pg-head,header {background:${soft};font-family:Georgia,"Times New Roman",serif;border-top:3px solid ${ink};padding:6px;}.card,.box {border-radius:0;}`:style==="compact"?".pg-head,header{padding-bottom:3px}.sheet-body{gap:6px}.card,.box{padding:6px 8px}.kpi{padding:5px 6px}":""}
  </style>`;
  return html.replace("</head>",css+"</head>").replace(/<body(?=[ >])/,`<body data-eg-pdf-style="${style}" data-eg-pdf-accent="${accent}"`);
}

/**
 * R138/R176 — Gerador de Relatórios PDF A4 com abertura segura (Blob URL sem
 * noopener que retorna null) e fallback explícito em modal de pré-visualização
 * quando pop-ups forem bloqueados — nunca falha silenciosamente e nunca disfarça
 * HTML como arquivo .pdf.
 */
function egProOpenPdfReport(reportType, payload = {}) {
  const titles = {
    ficha: "Ficha de Prescrição de Treinamento",
    sessao: "Relatório de Sessão Executada",
    evolucao: "Relatório de Evolução e Estatísticas",
    comparacao: "Comparação de Períodos e Ciclos",
    muscular: "Distribuição Muscular (Séries de Trabalho)",
    aderencia: "Relatório de Frequência e Aderência",historico:"Relatório de Histórico de Treinamento",performance:"Relatório de Performance e Controle de Carga"
  };

  let html = "";
  try {
    if (reportType === "evolucao" && typeof egProBuildEvolutionPdfHtml === "function") {
      html = egProBuildEvolutionPdfHtml(payload);
    } else if(reportType==="performance"){
      html=egPerfReportHtml(payload);
    } else if (reportType === "aderencia") {
      html = egProBuildAdherencePdfHtml(payload);
    } else {
      const cfg = typeof W6 === "function" ? W6() : {};
      const wUnit = cfg.weightUnit === "lb" ? "lb" : "kg";
      const dUnit = cfg.distanceUnit === "mi" ? "mi" : "km";
      const hideSensitive = Boolean(cfg.pdfPrivacyHideSensitive || cfg.privacyHideSensitive || cfg.pdfHideSensitive);
      const esc = s => String(s ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

      let bodyHtml = "";
      if (reportType === "ficha" && payload.prescription) {
        const p = payload.dayId?{...payload.prescription,days:payload.prescription.days.filter(d=>String(d.id)===String(payload.dayId))}:payload.prescription;
        const summary = egProAnalyzePrescription(p);
        bodyHtml = `
          <section class="box">
            <h2>${esc(p.name)} (v${esc(p.version || 1)})</h2>
            <p><strong>Início:</strong> ${esc(egProFmtDateBr(p.startDate))} &nbsp;|&nbsp; <strong>Revisão:</strong> ${esc(egProFmtDateBr(p.reviewDate))} &nbsp;|&nbsp; <strong>Séries de trabalho:</strong> ${summary.workingSets} &nbsp;|&nbsp; <strong>Duração estimada:</strong> ~${summary.estDurationMin} min</p>
            <p><strong>Volume força:</strong> ${esc(egFmtWeight(summary.strengthVolumeKg, wUnit))} &nbsp;|&nbsp; <strong>Cardio:</strong> ${esc(egFmtDist(summary.cardioDistanceKm, dUnit))} (${summary.cardioDurationMin} min)</p>
          </section>
          ${(p.days || []).map(d => `
            <section class="box report-table ficha-table">
              <h3>${esc(d.name)}</h3>
              <table>
                <thead><tr><th>Exercício</th><th>Bloco / Método</th><th>Séries</th><th>Detalhes</th></tr></thead>
                <tbody>
                  ${(d.exercises || []).map(ex => `
                    <tr>
                      <td><strong>${esc(ex.name)}</strong><br><small>${esc(ex.muscle || "")}</small>${ex.notes && !hideSensitive ? `<br><small>${esc(ex.notes)}</small>` : ""}</td>
                      <td>${esc(ex.block || "principal")} · ${esc(egProMethodLabel(ex.method))}</td>
                      <td>${(ex.sets || []).length}</td>
                      <td>${(ex.sets || []).map((s, i) => esc(egProPdfSetText(ex, s, i + 1, wUnit, dUnit))).join("<br>")}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </section>
          `).join("")}
        `;
      } else if (reportType === "sessao" && payload.session && String(payload.session.studentId) === String(payload.student?.id)) {
        const ss = payload.session;
        const done = (ss.exercises || []).filter(ex => (ex.sets || []).some(st => st.done));
        bodyHtml = `<section class="box">
          <h2>${esc(ss.prescriptionName)} · ${esc(ss.dayLabel)}${ss.source==="legacy-import"?" · Histórico de origem (sem ficha vinculada)":" · v"+esc(ss.prescriptionVersion||1)}</h2>
          <p>Data: ${esc(egProFmtDateBr(ss.date))} · Séries realizadas: ${esc(ss.totalSetsDone)} · Duração: ${esc(ss.durationSec || 0)} s</p>
          <p>Volume de carga: ${esc(egFmtWeight(ss.totalVolumeKg || 0, wUnit))} · Cardio: ${esc(egFmtDist(ss.totalCardioDistanceKm || 0, dUnit))} / ${esc(ss.totalCardioDurationSec || 0)} s</p>
          </section><section class="box report-table sessao-table"><h2>Registros efetivamente realizados</h2><table>
          <thead><tr><th>Exercício</th><th>Método</th><th>Séries realizadas</th></tr></thead><tbody>
          ${done.map(ex => `<tr><td><strong>${esc(ex.executedName || ex.originalName || ex.name)}</strong>${ex.substituted ? `<br><small>Substituiu: ${esc(ex.originalName)}</small>` : ""}</td><td>${esc(egProMethodLabel(ex.method))}</td><td>${ex.sets.filter(st => st.done).map((st, i) => esc(egProPdfSetText(ex, st, st.setIndex || i + 1, wUnit, dUnit, true))).join("<br>")}</td></tr>`).join("")}
          </tbody></table></section>`;
      } else if (reportType === "sessao") {
        throw new Error("Sessão ou aluno incompatível com o relatório.");
      } else if (reportType === "comparacao") {
        const cycles=payload.cycles;
        if(!Array.isArray(cycles)||cycles.length!==2||!payload.student?.id||cycles.some(c=>String(c.studentId)!==String(payload.student.id)||!egProValidCivilDate(c.start)||!egProValidCivilDate(c.end)))throw new Error("Compare dois ciclos datados do mesmo aluno.");
        bodyHtml=`<section class="box report-table"><h2>Comparação das sessões realizadas nos ciclos</h2>
          <table><thead><tr><th>Ciclo e fase</th><th>Período</th><th>Sessões</th><th>Volume de força</th><th>Cardio</th></tr></thead><tbody>
          ${cycles.map(c=>`<tr><td>${esc(c.name)} · ${esc(c.phase)}</td><td>${esc(egProFmtDateBr(c.start))} a ${esc(egProFmtDateBr(c.end))}</td><td>${esc(c.sessions)}</td><td>${esc(egFmtWeight(c.volume,wUnit))}</td><td>${esc(egFmtDist(c.cardio,dUnit))}</td></tr>`).join("")}</tbody></table>
          <p>Períodos sobrepostos podem conter as mesmas sessões. O programa vinculado é referência de planejamento, não filtro de execução.</p>
          <p>Os valores refletem registros de treino, não resultados clínicos. Cardio e volume de carga são independentes.</p></section>`;
      } else {
        const rows = payload.rows || [];
        const musclesObj = payload.muscles || {};
        bodyHtml = `
          <section class="box">
            <h2>Resumo Consolidado (${esc(titles[reportType] || reportType)})</h2>
            <p><strong>Unidades:</strong> ${esc(wUnit)} / ${esc(dUnit)} &nbsp;|&nbsp; <strong>Fórmula 1RM:</strong> ${esc(cfg.oneRmFormula || "epley")} &nbsp;|&nbsp; <strong>Período:</strong> ${esc(payload.periodDays || cfg.statsPeriod || 30)} dias</p>
            ${Object.keys(musclesObj).length ? `
              <table>
                <thead><tr><th>Grupo muscular</th><th>Séries de trabalho</th></tr></thead>
                <tbody>${Object.entries(musclesObj).sort((a, b) => b[1] - a[1]).map(([m, c]) => `<tr><td>${esc(m)}</td><td>${c}</td></tr>`).join("")}</tbody>
              </table>
            ` : `<p>Registros incluídos: ${rows.length}.</p>`}
          </section>
        `;
      }

      html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>EvoluGym · ${esc(titles[reportType] || "Relatório")}</title>
      <style>
        @page { size: A4 portrait; margin: 14mm; }
        body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #111827; background: #fff; margin: 0; padding: 18px; line-height: 1.45; }
        header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #16a34a; padding-bottom: 10px; margin-bottom: 16px; }
        header img { max-height: 48px; max-width: 140px; object-fit: contain; }
        h1 { font-size: 18px; margin: 0; }
        h2 { font-size: 15px; margin: 0 0 8px; }
        h3 { font-size: 13px; margin: 0 0 6px; }
        .meta { font-size: 12px; color: #4b5563; }
        .box { border: 1px solid #d1d5db; border-radius: 8px; padding: 12px; margin-bottom: 12px; break-inside: avoid; }
        .report-table { break-inside: auto; } thead { display: table-header-group; } tr { break-inside: avoid; } td { overflow-wrap: break-word; }
        .report-table table { font-size: 11px; table-layout: fixed; }
        .report-table th, .report-table td { padding: 5px 6px; }
        .ficha-table th:nth-child(1) { width: 22%; } .ficha-table th:nth-child(2) { width: 15%; }
        .ficha-table th:nth-child(3) { width: 8%; } .ficha-table th:nth-child(4) { width: 55%; }
        .sessao-table th:nth-child(1) { width: 31%; } .sessao-table th:nth-child(2) { width: 17%; }
        .sessao-table th:nth-child(3) { width: 52%; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
        th, td { border: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; vertical-align: top; }
        th { background: #f3f4f6; }
        footer { margin-top: 18px; font-size: 11px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 8px; display: flex; justify-content: space-between; }
        @media print { .no-print { display: none !important; } body { padding: 0; } }
      </style></head><body>
        <div class="no-print" style="margin-bottom:12px;display:flex;gap:8px;">
          <button onclick="window.print()" style="padding:8px 14px;background:#16a34a;color:#fff;border:0;border-radius:6px;font-weight:700;cursor:pointer;">Imprimir / Salvar PDF A4</button>
          <button onclick="window.close()" style="padding:8px 14px;background:#e5e7eb;color:#111;border:0;border-radius:6px;cursor:pointer;">Fechar</button>
        </div>
        <header>
          <div>
            <h1>${esc(titles[reportType] || "Relatório EvoluGym")}</h1>
            <div class="meta">
              ${cfg.trainer ? `Profissional: ${esc(cfg.trainer)}` : "EvoluGym Professional 2.0"}
              ${cfg.cref ? ` · ${esc(cfg.cref)}` : ""}
              ${cfg.place ? ` · ${esc(cfg.place)}` : ""}
            </div>
            ${payload.student ? `<div class="meta"><strong>Aluno:</strong> ${esc(payload.student.name)}</div>` : payload.scope?`<div class="meta"><strong>Escopo:</strong> ${esc(egProReportScopeLabel(payload))}</div>`:""}
          </div>
          ${cfg.pdfLogo ? `<img src="${esc(cfg.pdfLogo)}" alt="Logotipo profissional">` : ""}
        </header>
        ${bodyHtml}
        ${cfg.pdfOpinion && !hideSensitive && !payload.scope ? `<section class="box"><h3>Parecer técnico</h3><p>${esc(cfg.pdfOpinion)}</p></section>` : ""}
        ${hideSensitive ? `<p class="meta">Informações sensíveis omitidas conforme configuração de privacidade.</p>` : ""}
        <footer><span>Gerado em ${new Date().toLocaleString("pt-BR")} · EvoluGym ${typeof k !== "undefined" ? k : "0.1-R185"}</span><span>Armazenamento 100% local</span></footer>
      </body></html>`;
    }

    html=egProApplyPdfAppearance(html,payload.settings||(typeof W6==="function"?W6():{}));
    const safeSlug = String(payload.student?.name || "consolidado").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
    const fileName = `EvoluGym-${typeof k !== "undefined" ? k : "0.1-R185"}-${reportType}-${safeSlug}.html`;
    // R216: arquivo binário e prévia interna independem de pop-up.
    const nativePdf=(reportType==="aderencia"||reportType==="performance"||reportType==="historico"||reportType==="evolucao"||reportType==="ficha")?egProBuildNativePdf(reportType,payload):null;
    if(nativePdf){
      if(payload.diagnostic===true)return {ok:true,mode:"diagnostic",nativePdf,pdfBytes:nativePdf.bytes.byteLength,pdfPages:nativePdf.pages};
      window.dispatchEvent(new CustomEvent("eg-pro-pdf-preview",{detail:{reportType,title:titles[reportType],html,fileName,nativePdf,nativePayload:reportType==="ficha"?payload:null,popupBlocked:false}}));
      return {ok:true,mode:"preview_modal",popupBlocked:false,reportType,html,pdfBytes:nativePdf.bytes.byteLength,pdfPages:nativePdf.pages};
    }
    let openedWindow = null;
    if (!payload.forcePreviewModal) {
      try {
        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        const blobUrl = URL.createObjectURL(blob);
        openedWindow = window.open(blobUrl, "_blank");
        if (openedWindow) {
          try { openedWindow.opener = null; } catch {}
          setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch {} }, 120000);
        } else {
          try { URL.revokeObjectURL(blobUrl); } catch {}
        }
      } catch {
        openedWindow = null;
      }
    }

    if (!openedWindow) {
      // Fallback explícito e seguro: abre modal de pré-visualização com iframe e impressão direta
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("eg-pro-pdf-preview", {
          detail: {
            reportType,
            title: titles[reportType] || "Relatório EvoluGym",
            html,
            fileName,
            popupBlocked: !payload.forcePreviewModal
          }
        }));
      }
      return { ok: true, mode: "preview_modal", popupBlocked: !payload.forcePreviewModal, reportType, html };
    }
    return { ok: true, mode: "window", popupBlocked: false, reportType, html };
  } catch (err) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("eg-pro-pdf-preview", {
        detail: {
          reportType,
          title: titles[reportType] || "Relatório EvoluGym",
          error: err?.message || "Falha inesperada ao gerar relatório.",
          html: "",
          fileName: ""
        }
      }));
    }
    return { ok: false, mode: "error", error: err?.message || String(err), reportType };
  }
}

/**
 * R135–R136 & R176 — Painel de Estatísticas, Comparações, Distribuição Muscular e Gráficos SVG.
 */
function EgProEvolutionPage({lockedStudentId=null,view="global",profileStudent=null,profileMeta=null}={}) {
  const cfg = typeof W6 === "function" ? W6() : { weightUnit: "kg", distanceUnit: "km", oneRmFormula: "epley", statsPeriod: 30 };
  const loc = typeof ct === "function" ? ct() : { search: "" };
  const urlStudent = new URLSearchParams(loc.search || "").get("student") || "";
  const scope=egProUseScope();
  const [rawStudents, setStudents] = X9.useState([]);
  const [prescriptions, setPrescriptions] = X9.useState([]);
  const [sessions, setSessions] = X9.useState([]);
  const [agenda, setAgenda] = X9.useState([]);
  const [feedbacks, setFeedbacks] = X9.useState([]);
  const [checkins, setCheckins] = X9.useState([]);
  const [allMeta, setAllMeta] = X9.useState([]);
  const [seriesExercise,setSeriesExercise]=X9.useState("");
  const [showSeries,setShowSeries]=X9.useState(false);
  const [seriesLimit,setSeriesLimit]=X9.useState(60);
  const [selectedFilter, setFilterStudent] = X9.useState(urlStudent);
  const targetMeta=urlStudent?allMeta.find(m=>String(m.studentId||m.id)===String(urlStudent)):null;
  const effectiveScope=urlStudent&&scope!=="all"?(egProIsDemoStudent(urlStudent,targetMeta)?"demo":"real"):scope;
  const scopeIds=egProScopedStudentIds(rawStudents,allMeta,effectiveScope,lockedStudentId||null);
  const students=rawStudents.filter(s=>scopeIds.has(String(s.id)));
  const filterStudent=lockedStudentId||(scopeIds.has(String(selectedFilter))?selectedFilter:"");
  const [dataReady,setDataReady]=X9.useState(false);
  const [dataError,setDataError]=X9.useState("");
  const [presetDays,setPresetDays]=X9.useState(cfg.statsPeriod||30);
  const [customMode,setCustomMode]=X9.useState(false);
  const [customRange,setCustomRange]=X9.useState(()=>egProCalendarWindow(cfg.statsPeriod||30,egProLocalDateIso()));
  const [customFrom,setCustomFrom]=X9.useState(customRange.fromDate);
  const [customTo,setCustomTo]=X9.useState(customRange.toDate);
  const [periodError,setPeriodError]=X9.useState("");
  const periodDays=customMode?customRange.periodDays:presetDays;
  // Datas civis inclusivas, sem deriva de fuso. O relatório usa exatamente o recorte confirmado.
  function applyCustomPeriod(){
    const now=egProLocalDateIso();
    const valid=egProValidCivilDate(customFrom)&&egProValidCivilDate(customTo)&&customFrom<=customTo&&customTo<=now;
    const n=valid?(Date.parse(customTo+"T00:00:00Z")-Date.parse(customFrom+"T00:00:00Z"))/86400000+1:0;
    if(!valid||n<1||n>3660){setPeriodError("Selecione datas válidas, início anterior ou igual ao fim, sem datas futuras (máx. 3.660 dias). O período anterior permanece aplicado.");return;}
    setCustomRange({fromDate:customFrom,toDate:customTo,periodDays:n});setPeriodError("");
  }
  function selectAnalysisPeriod(value){
    setPeriodError("");
    if(value==="custom"){
      const next=egProCalendarWindow(presetDays,egProLocalDateIso());
      setCustomRange(next);setCustomFrom(next.fromDate);setCustomTo(next.toDate);setCustomMode(true);
    }else{setPresetDays(Number(value));setCustomMode(false);}
  }

  const [pdfFeedback, setPdfFeedback] = X9.useState("");
  const [showPerformance,setShowPerformance]=X9.useState(false);

  X9.useEffect(() => {
    let alive=true;
    const read=name=>lockedStudentId?egProGetByStudent(name,lockedStudentId):egProGetAll(name);
    const load=()=>Promise.all([
      lockedStudentId?Promise.resolve(profileStudent?[profileStudent]:[]):egProListAllStudents(),
      read("prescriptions"),egProReadHistory(lockedStudentId||null),read("agenda"),read("feedbacks"),read("checkins"),read("student_meta")
    ]).then(([stus,pr,sess,ag,fb,ck,metas])=>{
      if(!alive)return;
      setStudents(stus);setPrescriptions(pr);setSessions(sess);setAgenda(ag);setFeedbacks(fb);setCheckins(ck);setAllMeta(metas);
      setDataError("");setDataReady(true);
    }).catch(()=>{if(alive){setDataError("Não foi possível carregar a evolução. Tente reabrir a página.");setDataReady(false);}});
    load();const unsubscribe=egProOnSync(load);
    return()=>{alive=false;unsubscribe();};
  }, [lockedStudentId,profileStudent]);

  const belongs=r=>scopeIds.has(String(r.studentId));
  const filteredPresc = prescriptions.filter(p => belongs(p) && p.active && !p.archived && (!filterStudent || String(p.studentId) === String(filterStudent)));
  const filteredAgenda = agenda.filter(a => belongs(a) && (!filterStudent || String(a.studentId) === String(filterStudent)));
  const adherence = egProCalcAdherence(filteredAgenda,periodDays,customMode?customRange.toDate:null);
  const inPeriod = r => { const d = String(r.date || r.createdAt || "").slice(0,10); return d >= adherence.fromDate && d <= adherence.toDate; };
  const filteredSessions = sessions.filter(s => belongs(s) && (!filterStudent || String(s.studentId) === String(filterStudent)) && inPeriod(s));
  const filteredFb = feedbacks.filter(f => belongs(f) && (!filterStudent || String(f.studentId) === String(filterStudent)) && inPeriod(f) && f.effort != null && f.effort !== "" && Number.isFinite(Number(f.effort)));
  const filteredCk = checkins.filter(c => belongs(c) && (!filterStudent || String(c.studentId) === String(filterStudent)) && inPeriod(c) && c.recovery != null && c.recovery !== "" && Number.isFinite(Number(c.recovery)));
  const seriesRows=X9.useMemo(()=>filterStudent&&showSeries?egProSeriesHistoryRows(filteredSessions):[],[filterStudent,showSeries,filteredSessions]);
  const seriesExercises=[...new Map(seriesRows.map(r=>[r.exerciseId,r.name])).entries()];
  const selectedSeries=seriesRows.filter(r=>!seriesExercise||r.exerciseId===seriesExercise);
  const actualMetrics = egProComputeEvolutionMetrics(filteredSessions, { weightUnit:cfg.weightUnit,distanceUnit:cfg.distanceUnit,oneRmFormula:cfg.oneRmFormula,fromDate:adherence.fromDate,toDate:adherence.toDate });
  const muscles = {};
  let totalStrengthVolKg = 0;
  let totalCardioKm = 0;
  for (const p of filteredPresc) {
    const an = egProAnalyzePrescription(p);
    totalStrengthVolKg += an.strengthVolumeKg;
    totalCardioKm += an.cardioDistanceKm;
    for (const [m, c] of Object.entries(an.muscles)) muscles[m] = (muscles[m] || 0) + c;
  }
  const muscleEntries = Object.entries(muscles).sort((a, b) => b[1] - a[1]);
  const maxMuscle = muscleEntries[0] ? muscleEntries[0][1] : 1;
  const avgEffort = filteredFb.length ? Math.round((filteredFb.reduce((s, f) => s + (Number(f.effort) || 0), 0) / filteredFb.length) * 10) / 10 : null;
  const avgRecovery = filteredCk.length ? Math.round((filteredCk.reduce((s, c) => s + (Number(c.recovery) || 0), 0) / filteredCk.length) * 10) / 10 : null;
  const selectedStudent = students.find(s => String(s.id) === String(filterStudent)) || null;
  const selectedMeta = allMeta.find(m => String(m.studentId || m.id) === String(filterStudent)) || profileMeta || {};

  function triggerReport(kind, payload, label) {
    const res = egProOpenPdfReport(kind, payload);
    if (!res.ok) {
      setPdfFeedback(`Erro ao gerar ${label}: ${res.error || "tente novamente."}`);
    } else if(res.mode==="preview_modal"&&!res.popupBlocked){
      setPdfFeedback(label+" pronto na pré-visualização: baixar ou compartilhar PDF.");
    } else if (res.popupBlocked) {
      setPdfFeedback(`Pop-up bloqueado pelo navegador — ${label} aberto na pré-visualização interna para impressão/PDF.`);
    } else {
      setPdfFeedback(`${label} aberto em nova aba pronto para impressão / salvar como PDF.`);
    }
  }

  if(!dataReady)return Z9.jsx("p",{role:dataError?"alert":"status",children:dataError||"Carregando dados de evolução…"});
  return Z9.jsxs("div", {
    id: lockedStudentId?undefined:"eg-main-content",
    "data-profile-evolution":lockedStudentId||undefined,
    className: "eg-pro-page",
    children: [
      Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 18 },
        children: [
          Z9.jsxs("div", {
            className: "eg-pro-header",
            style: { marginBottom: 12 },
            children: [
              Z9.jsxs("div", {
                children: [
                  Z9.jsx(lockedStudentId?"h2":"h1", { children: view==="estatisticas"?"Estatísticas individuais":view==="evolucao"?"Evolução individual":"Evolução e Estatísticas" }),
                  Z9.jsx("p", { children: `Unidades: ${cfg.weightUnit || "kg"} / ${cfg.distanceUnit || "km"} · 1RM: ${cfg.oneRmFormula || "epley"} · Período: ${periodDays} dias.` })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  !lockedStudentId && Z9.jsxs("select", { className: "eg-select", "aria-label": "Filtrar aluno na evolução", style: { width: "auto" }, value: filterStudent, onChange: e => setFilterStudent(e.target.value), children: [Z9.jsx("option", { value: "", children: EG_PRO_SCOPE_LABELS[effectiveScope] }), students.map(s => Z9.jsx("option", { value: s.id, children: egProStudentLabel(s, students) }, s.id))] }),
                  Z9.jsxs("select", { className: "eg-select", "aria-label": "Período de análise", style: { width: "auto" }, value:customMode?"custom":presetDays,onChange:e=>selectAnalysisPeriod(e.target.value),children:[...[[7,"7d"],[30,"30d"],[90,"90d"],[180,"180d"],[365,"365d"]].map(([d,l])=>Z9.jsx("option",{value:d,children:l},d)),Z9.jsx("option",{value:"custom",children:"Personalizado"})] }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-primary", onClick: () => triggerReport("evolucao", { student: selectedStudent || { name: EG_PRO_SCOPE_LABELS[effectiveScope] }, scope:filterStudent?null:effectiveScope, studentCount:students.length, scopeStudentIds:[...scopeIds], meta: filterStudent?selectedMeta:{}, from:adherence.fromDate, to:adherence.toDate, periodDays, adherence, sessions: filteredSessions, rows: filteredPresc }, "PDF Evolução"), children: "PDF Evolução" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => triggerReport("aderencia", { student: selectedStudent, students, scope:filterStudent?null:effectiveScope, studentCount:students.length, scopeStudentIds:[...scopeIds], periodDays, adherence, refDateIso:adherence.toDate,agenda: filteredAgenda }, "PDF Aderência"), children: "PDF Aderência" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => triggerReport("muscular", { student: selectedStudent, scope:filterStudent?null:effectiveScope, studentCount:students.length, periodDays, from:adherence.fromDate,to:adherence.toDate,muscles, rows: filteredPresc }, "PDF Distribuição Muscular"), children: "PDF Muscular" })
                ]
              })
            ]
          }),

          Z9.jsxs("details",{className:"eg-card",children:[Z9.jsx("summary",{children:"Exportar dados (CSV / PDF histórico)"}),
            Z9.jsxs("div",{className:"eg-pro-actions",children:[
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>egProDownloadCsv(egProCsvSeries(filteredSessions),"EvoluGym-Evolucao-"+adherence.toDate+".csv"),children:"CSV Evolução e histórico"}),
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>egProDownloadCsv(egProCsvAgenda(filteredAgenda.filter(inPeriod)),"EvoluGym-Aderencia-"+adherence.toDate+".csv"),children:"CSV Aderência"}),
              selectedStudent&&Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>triggerReport("historico",{student:selectedStudent,from:adherence.fromDate,to:adherence.toDate,sessions:filteredSessions},"PDF Histórico"),children:"PDF Histórico"})
            ]}),
            Z9.jsx("p",{className:"eg-muted",children:"Exportações respeitam aluno, escopo e período. CSV UTF-8, separador ponto e vírgula, números em unidades canônicas."})
          ]}),
          selectedStudent&&!lockedStudentId&&Z9.jsx("button",{className:"eg-btn",type:"button","aria-expanded":showPerformance,onClick:()=>setShowPerformance(v=>!v),children:showPerformance?"Fechar Performance":"Abrir Performance individual"}),
          selectedStudent&&!lockedStudentId&&showPerformance&&Z9.jsx(EgPerfPanel,{key:selectedStudent.id,student:selectedStudent,meta:selectedMeta}),
          customMode&&Z9.jsxs("section",{className:"eg-card","aria-label":"Período personalizado",children:[
            Z9.jsxs("div",{className:"eg-pro-actions",children:[
              Z9.jsxs("label",{className:"eg-field",children:["Início da análise",Z9.jsx("input",{type:"date",className:"eg-input",max:egProLocalDateIso(),value:customFrom,onChange:e=>setCustomFrom(e.target.value)})]}),
              Z9.jsxs("label",{className:"eg-field",children:["Fim da análise",Z9.jsx("input",{type:"date",className:"eg-input",max:egProLocalDateIso(),value:customTo,onChange:e=>setCustomTo(e.target.value)})]}),
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-primary",onClick:applyCustomPeriod,children:"Aplicar período"})]}),
            Z9.jsx("p",{className:"eg-muted",children:`Período aplicado: ${egProFmtDateBr(adherence.fromDate)} a ${egProFmtDateBr(adherence.toDate)} (${periodDays} dias)`}),
            periodError&&Z9.jsx("p",{role:"alert",children:periodError})
          ]}),
                    pdfFeedback && Z9.jsx("div", { role: "status", className: "eg-alert eg-alert-ok", style: { marginBottom: 12 }, children: pdfFeedback }),

          Z9.jsxs("div", {
            className: "eg-kpi-grid",
            children: [
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: `Aderência (${periodDays}d)` }), Z9.jsx("strong", { className: "eg-kpi-value", children: adherence.adherencePct != null ? `${egProPctBr(adherence.adherencePct)}` : "Sem dados" }), Z9.jsx("span", { className: "eg-kpi-sub", children: `${adherence.completed}/${adherence.effectiveDenominator} · ${adherence.missed} falta(s)` })] }),
              Z9.jsxs("article", { className: "eg-kpi-card", "data-eg-real-volume": actualMetrics.totalStrengthVolKg, children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Volume executado (força)" }), Z9.jsx("strong", { className: "eg-kpi-value", title:egFmtWeight(actualMetrics.totalStrengthVolKg,cfg.weightUnit),children:cfg.weightUnit!=="lb"&&actualMetrics.totalStrengthVolKg>=10000?egProNumberBr(actualMetrics.totalStrengthVolKg/1000)+" t":egFmtWeight(actualMetrics.totalStrengthVolKg, cfg.weightUnit) }), Z9.jsx("span", { className: "eg-kpi-sub", children: `${egFmtWeight(actualMetrics.totalStrengthVolKg,cfg.weightUnit)} · ${actualMetrics.sessionsCount} sessões · ${actualMetrics.totalWorkingSets} séries efetivas` })] }),
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Cardio executado" }), Z9.jsx("strong", { className: "eg-kpi-value", children: `${actualMetrics.cardio.minutes} min` }), Z9.jsx("span", { className: "eg-kpi-sub", "data-eg-cardio-mean":actualMetrics.cardioSpeedKmh??"",children: egFmtDist(actualMetrics.cardio.distanceKm, cfg.distanceUnit)+" · "+egProFmtSpeed(actualMetrics.cardioSpeedKmh,cfg.distanceUnit) })] }),
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Volume prescrito (força)" }), Z9.jsx("strong", { className: "eg-kpi-value", title:egFmtWeight(totalStrengthVolKg,cfg.weightUnit),children:cfg.weightUnit!=="lb"&&totalStrengthVolKg>=10000?egProNumberBr(totalStrengthVolKg/1000)+" t":egFmtWeight(totalStrengthVolKg, cfg.weightUnit) }), Z9.jsx("span", { className: "eg-kpi-sub", children: `${egFmtWeight(totalStrengthVolKg,cfg.weightUnit)} · Cardio: ${egFmtDist(totalCardioKm, cfg.distanceUnit)}` })] }),
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Esforço médio (0–10)" }), Z9.jsx("strong", { className: "eg-kpi-value", children: avgEffort != null ? String(avgEffort) : "—" }), Z9.jsx("span", { className: "eg-kpi-sub", children: `${filteredFb.length} feedback(s)` })] }),
              Z9.jsxs("article", { className: "eg-kpi-card", children: [Z9.jsx("span", { className: "eg-kpi-label", children: "Recuperação percebida" }), Z9.jsx("strong", { className: "eg-kpi-value", children: avgRecovery != null ? `${avgRecovery}/10` : "—" }), Z9.jsx("span", { className: "eg-kpi-sub", children: "Estimativa subjetiva (não fisiológica)" })] })
            ]
          }),

          view==="evolucao" && Z9.jsxs("section",{children:[
            Z9.jsx("h3",{children:"Progressão por exercício (sessões realizadas)"}),
            actualMetrics.exercises.length?Z9.jsx("div",{style:{overflowX:"auto"},children:Z9.jsxs("table",{className:"eg-table",children:[
              Z9.jsx("thead",{children:Z9.jsxs("tr",{children:["Exercício","Divisão","Inicial","Recente","Melhor"].map(h=>Z9.jsx("th",{children:h},h))})}),
              Z9.jsx("tbody",{children:actualMetrics.exercises.map((ex,i)=>Z9.jsxs("tr",{children:[
                Z9.jsx("td",{children:ex.name}),Z9.jsx("td",{children:ex.division}),
                Z9.jsx("td",{children:ex.isometric?ex.firstDurationSec+" s":egFmtWeight(ex.firstWeightKg,cfg.weightUnit)}),
                Z9.jsx("td",{children:ex.isometric?ex.lastDurationSec+" s":egFmtWeight(ex.lastWeightKg,cfg.weightUnit)}),
                Z9.jsx("td",{children:ex.isometric?ex.bestDurationSec+" s":egFmtWeight(ex.bestWeightKg,cfg.weightUnit)})
              ]},i))})
            ]})}):Z9.jsx("p",{children:"Nenhuma sessão concluída neste período."})
          ]}),
          filterStudent&&Z9.jsxs("details",{className:"eg-card",onToggle:e=>setShowSeries(e.currentTarget.open),children:[
            Z9.jsx("summary",{children:"Histórico individual por série"}),
            showSeries&&Z9.jsxs(Z9.Fragment,{children:[
              Z9.jsxs("label",{children:["Exercício",Z9.jsxs("select",{className:"eg-select",value:seriesExercise,onChange:e=>{setSeriesExercise(e.target.value);setSeriesLimit(60);},children:[Z9.jsx("option",{value:"",children:"Todos os exercícios"}),...seriesExercises.map(([id,name])=>Z9.jsx("option",{value:id,children:name},id))]})]}),
              Z9.jsx("p",{className:"eg-muted",children:`${selectedSeries.length} séries realizadas no período. Valores não informados são exibidos como —.`}),
              Z9.jsx("div",{style:{overflowX:"auto"},children:Z9.jsxs("table",{className:"eg-table",children:[
                Z9.jsx("thead",{children:Z9.jsxs("tr",{children:["Data","Exercício","Série","Reps","Carga (kg)","RIR/RPE","Duração (s)","Distância (km)"].map(label=>Z9.jsx("th",{children:label},label))})}),
                Z9.jsx("tbody",{children:selectedSeries.slice(0,seriesLimit).map((r,i)=>Z9.jsx("tr",{children:[egProFmtDateBr(r.date),r.name,r.series,r.reps??"—",r.leftKg!=null||r.rightKg!=null?`${r.leftKg??"—"} / ${r.rightKg??"—"}`:r.weightKg??"—",`${r.rir??"—"} / ${r.rpe??"—"}`,r.durationSec??"—",r.distanceKm??"—"].map((v,j)=>Z9.jsx("td",{children:v},j))},i))})
              ]})}),
              selectedSeries.length>seriesLimit&&Z9.jsx("button",{type:"button",className:"eg-btn",onClick:()=>setSeriesLimit(n=>n+60),children:"Carregar mais séries"})
            ]})
          ]}),
          Z9.jsxs("details",{className:"eg-card",children:[
            Z9.jsx("summary",{children:"Estatísticas realizadas e recordes"}),
            Z9.jsxs("div",{className:"eg-kpi-grid",children:[
              ...[["Sessões concluídas",actualMetrics.sessionsCount],["Séries efetivas",actualMetrics.totalWorkingSets],["Repetições registradas",actualMetrics.totalReps],["Frequência semanal real",(actualMetrics.sessionsCount/(periodDays/7)).toFixed(1).replace(".",",")+"x/sem"],["Melhores cargas acima da inicial",actualMetrics.totalRecordsCount]].map(([label,value])=>Z9.jsxs("article",{className:"eg-kpi-card",children:[Z9.jsx("span",{className:"eg-kpi-label",children:label}),Z9.jsx("strong",{className:"eg-kpi-value",children:value})]},label))
            ]}),
            Z9.jsx("p",{className:"eg-muted",children:"Repetições registradas em séries efetivas de força; em unilaterais a repetição informada é por lado. Cardio e isometria são separados. Recordes são relativos ao período (não ao histórico completo)."}),
            actualMetrics.exercises.length?Z9.jsxs("div",{style:{overflowX:"auto"},children:[Z9.jsx("h3",{children:"Melhores registros por exercício"}),Z9.jsxs("table",{className:"eg-table","data-eg-record-table":true,children:[
              Z9.jsx("thead",{children:Z9.jsxs("tr",{children:["Exercício","Divisão","Melhor carga/tempo","Reps inicial → recente","1RM estimada","Sessões"].map(label=>Z9.jsx("th",{children:label},label))})}),
              Z9.jsx("tbody",{children:actualMetrics.exercises.map((ex,i)=>Z9.jsxs("tr",{children:[Z9.jsx("td",{children:ex.name}),Z9.jsx("td",{children:ex.division}),Z9.jsx("td",{children:ex.isometric?ex.bestDurationSec+" s":egFmtWeight(ex.bestWeightKg,cfg.weightUnit)}),Z9.jsx("td",{children:ex.isometric?"—":`${ex.firstReps} → ${ex.lastReps}`}),Z9.jsx("td",{children:ex.best1RMKg?egFmtWeight(ex.best1RMKg,cfg.weightUnit):"—"}),Z9.jsx("td",{children:ex.count})]},i))})]})]}):Z9.jsx("p",{children:"Nenhuma série efetiva de força no período."}),
            Z9.jsx("h3",{children:"Distribuição muscular realizada"}),
            Z9.jsx("p",{className:"eg-muted",children:"Séries diretas por músculo principal. Participação secundária é uma associação do catálogo, não uma medida de estímulo ou carga; não somar às diretas. "+actualMetrics.secondaryInferredSets+" séries antigas inferidas pelo catálogo-base; "+actualMetrics.secondaryUnknownSets+" sem metadados."}),
            Z9.jsxs("table",{className:"eg-table","data-eg-muscle-actual":true,children:[
              Z9.jsx("thead",{children:Z9.jsxs("tr",{children:["Grupo","Diretas","Participação secundária"].map(x=>Z9.jsx("th",{children:x},x))})}),
              Z9.jsx("tbody",{children:[...new Set(["Peitoral","Costas","Ombros","Bíceps","Tríceps","Quadríceps","Posteriores de coxa","Glúteos","Panturrilhas","Abdômen",...Object.keys(actualMetrics.muscleSets),...Object.keys(actualMetrics.secondaryMuscleSets)])].map(name=>Z9.jsxs("tr",{children:[Z9.jsx("td",{children:name}),Z9.jsx("td",{children:actualMetrics.muscleSets[name]||0}),Z9.jsx("td",{children:actualMetrics.secondaryMuscleSets[name]||0})]},name))})]})
          ]}),
          // Gráfico SVG interativo de distribuição muscular (R136 + Acabamento Premium v2)
          muscleEntries.length > 0
            ? Z9.jsxs("div", {
                className: "eg-chart-frame",
                children: [
                  Z9.jsxs("div", {
                    className: "eg-chart-header",
                    children: [
                      Z9.jsx("h2", { children: "Distribuição muscular (séries de trabalho prescritas)" }),
                      Z9.jsx("span", { className: "eg-badge eg-badge-neutral", children: `${muscleEntries.reduce((acc, [, c]) => acc + c, 0)} séries no total` })
                    ]
                  }),
                  (() => {
                    const rowH = 38;
                    const topPad = 10;
                    const chartH = muscleEntries.length * rowH + topPad;
                    const svgH = chartH + 24;
                    const trackX = 166;
                    const trackW = 386;
                    return Z9.jsxs("svg", {
                      className: "eg-svg-chart",
                      viewBox: `0 0 660 ${svgH}`,
                      role: "img",
                      "aria-label": "Gráfico de barras de séries de trabalho por grupo muscular",
                      children: [
                        Z9.jsxs("defs", {
                          children: [
                            Z9.jsxs("linearGradient", {
                              id: "eg-muscle-bar-grad",
                              x1: "0%", y1: "0%", x2: "100%", y2: "0%",
                              children: [
                                Z9.jsx("stop", { offset: "0%", stopColor: "var(--eg-chart-1, var(--acc))", stopOpacity: 0.84 }),
                                Z9.jsx("stop", { offset: "100%", stopColor: "var(--chart, var(--acc))", stopOpacity: 1 })
                              ]
                            }),
                            Z9.jsxs("linearGradient", {
                              id: "eg-muscle-bar-shine",
                              x1: "0%", y1: "0%", x2: "0%", y2: "100%",
                              children: [
                                Z9.jsx("stop", { offset: "0%", stopColor: "#ffffff", stopOpacity: 0.24 }),
                                Z9.jsx("stop", { offset: "100%", stopColor: "#ffffff", stopOpacity: 0 })
                              ]
                            })
                          ]
                        }),
                        ...[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                          const gx = trackX + Math.round(frac * trackW);
                          const tickVal = Math.round(maxMuscle * frac);
                          return Z9.jsxs("g", {
                            children: [
                              Z9.jsx("line", {
                                x1: gx, y1: 4, x2: gx, y2: chartH - 2,
                                stroke: "var(--eg-chart-grid, rgba(128,128,128,0.12))",
                                strokeDasharray: frac === 0 ? undefined : "3 4",
                                strokeWidth: 1
                              }),
                              (frac === 0 || frac === 0.5 || frac === 1) && Z9.jsx("text", {
                                x: gx, y: chartH + 14,
                                textAnchor: frac === 0 ? "start" : frac === 1 ? "end" : "middle",
                                fill: "var(--label-2)", fontSize: 10, fontWeight: 600,
                                style: { fontVariantNumeric: "tabular-nums" },
                                children: frac === 1 ? `${tickVal} séries` : String(tickVal)
                              })
                            ]
                          }, "grid-" + frac);
                        }),
                        ...muscleEntries.map(([m, count], idx) => {
                          const y = topPad + idx * rowH;
                          const barW = Math.max(16, Math.round((count / maxMuscle) * trackW));
                          return Z9.jsxs("g", {
                            children: [
                              Z9.jsx("text", { x: 4, y: y + 16, fill: "var(--label)", fontSize: 12.5, fontWeight: 600, children: m }),
                              Z9.jsx("rect", { x: trackX, y: y + 2, width: trackW, height: 20, rx: 10, fill: "var(--eg-chart-track, var(--surface-2))" }),
                              Z9.jsx("rect", { x: trackX, y: y + 2, width: barW, height: 20, rx: 10, fill: "url(#eg-muscle-bar-grad)" }),
                              Z9.jsx("rect", { x: trackX, y: y + 2, width: barW, height: 10, rx: 10, fill: "url(#eg-muscle-bar-shine)" }),
                              Z9.jsx("rect", { x: 564, y: y + 1, width: 90, height: 22, rx: 11, fill: "var(--surface-2)", stroke: "var(--sep-op)", strokeWidth: 1 }),
                              Z9.jsx("text", { x: 609, y: y + 16, textAnchor: "middle", fill: "var(--label)", fontSize: 11.5, fontWeight: 700, style: { fontVariantNumeric: "tabular-nums" }, children: `${count} ${count === 1 ? "série" : "séries"}` })
                            ]
                          }, m);
                        })
                      ]
                    });
                  })()
                ]
              })
            : Z9.jsx("div", { className: "eg-empty", children: "Crie fichas no Construtor 3.0 ou registre sessões para visualizar o gráfico de distribuição muscular." })
        ]
      })
    ]
  });
}

/**
 * R137 — Gestão de Exercícios Personalizados e Equipamentos do Estabelecimento
 * integrada ao Catálogo completo da R111.
 */
function EgProCatalogPage() {
  const [expanded,setExpanded]=X9.useState(false);
  const [customs, setCustoms] = X9.useState([]);
  const [query, setQuery] = X9.useState("");
  const [group, setGroup] = X9.useState("");
  const [equipment, setEquipment] = X9.useState("");
  const [movement,setMovement] = X9.useState("");
  const [editCustomId,setEditCustomId] = X9.useState(null);
  const [archiveCustomId,setArchiveCustomId] = X9.useState(null);
  const [showArchived,setShowArchived] = X9.useState(false);
  const [formError,setFormError] = X9.useState("");
  const [pendingMedia,setPendingMedia] = X9.useState(null);
  const [mediaBusy,setMediaBusy] = X9.useState(false);
  const [previewMediaId,setPreviewMediaId] = X9.useState(null);
  const [favOnly, setFavOnly] = X9.useState(false);
  const [customOnly, setCustomOnly] = X9.useState(false);
  const [limit, setLimit] = X9.useState(30);
  const [showNewForm, setShowNewForm] = X9.useState(false);
  const [favTick, setFavTick] = X9.useState(0);
  const [form, setForm] = X9.useState({ name: "", synonyms: "", primaryMuscle: "Peitoral", secondaryMuscle: "", pattern: "Empurrar", equipment: "Barra", unilateral: false, cues: "", commonErrors: "", substitution: "" });
  const [msg, setMsg] = X9.useState("");

  async function reload() {
    const list = await egProGetAll("custom_exercises").catch(() => []);
    setCustoms(list);
    egProCatalogService._proCustomCache = list;
  }
  X9.useEffect(() => { reload(); }, []);

  async function addCustom(e) {
    e.preventDefault();
    if (!form.name.trim() || mediaBusy) return;
    try {
      const old = editCustomId ? customs.find(c=>c.id===editCustomId) : null;
      if (editCustomId && !old) throw new Error("Exercício não encontrado.");
      const cleaned={...form,name:form.name.trim()};
      if(cleaned.name.length>140) throw new Error("O nome deve ter até 140 caracteres.");
      await egProPut("custom_exercises", {...(old||{}), id:old?.id||egProUid("cex"),...cleaned,media:pendingMedia});
      setEditCustomId(null);setFormError("");setPendingMedia(null);
    } catch(err) {setFormError(err.message || "Não foi possível salvar.");return;}
    setForm({ name: "", synonyms: "", primaryMuscle: "Peitoral", secondaryMuscle: "", pattern: "Empurrar", equipment: "Barra", unilateral: false, cues: "", commonErrors: "", substitution: "" });
    setMsg("Exercício personalizado salvo e disponível em Biblioteca, Prescrição e Programas.");
    setShowNewForm(false);
    reload();
  }

  const defaultForm = {name:"",synonyms:"",primaryMuscle:"Peitoral",secondaryMuscle:"",pattern:"Empurrar",equipment:"Barra",unilateral:false,cues:"",commonErrors:"",substitution:""};
  function startCustomEdit(id) {
    const row=customs.find(x=>x.id===id);if(!row)return;
    setForm(Object.fromEntries(Object.keys(defaultForm).map(k=>[k,row[k]??defaultForm[k]])));
    setEditCustomId(id);setPendingMedia(row.media||null);setFormError("");setShowNewForm(true);
  }
  async function archiveCustom(id, archived) {
    const row=customs.find(x=>x.id===id);if(!row)return;
    try {await egProPut("custom_exercises",{...row,archived});setArchiveCustomId(null);setMsg(archived?"Exercício arquivado. Históricos e fichas preservados.":"Exercício restaurado ao catálogo.");await reload();}
    catch(err){setFormError(err.message||"Não foi possível alterar.");}
  }

  function handleToggleFav(ex) {
    egProCatalogService.toggleFavorite(ex.id);
    setFavTick(t => t + 1);
  }

  const res = X9.useMemo(
    () => egProCatalogService.search(query, { group, equipment, movement, favoritesOnly: favOnly, customOnly, proCustoms: customs, expanded }),
    [query, group, equipment, movement, favOnly, customOnly, customs, favTick, expanded]
  );
  const visible = res.items.slice(0, limit);

  return Z9.jsxs("div", {
    id: "eg-main-content",
    className: "eg-pro-page",
    "data-eg-catalog-picker": "biblioteca",
    children: [
      Z9.jsxs("div", {
        className: "eg-pro-header",
        children: [
          Z9.jsxs("div", {
            children: [
              Z9.jsx("h1", { children: "Catálogo de Exercícios" }),
              Z9.jsx("p", { children: `${res.catalogTotal} exercícios disponíveis (base validada + personalizados) · ${res.total} exibido(s) no filtro atual.` })
            ]
          }),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx("button", {
                type: "button",
                className: "eg-btn eg-btn-primary",
                onClick: () => {setEditCustomId(null);setForm(defaultForm);setPendingMedia(null);setFormError("");setShowNewForm(v=>!v);},
                "aria-expanded": showNewForm,
                children: showNewForm ? "Fechar formulário" : "+ Novo exercício personalizado"
              })
            ]
          })
        ]
      }),

      msg && Z9.jsx("div", { role: "status", className: "eg-alert eg-alert-ok", children: msg }),

      showNewForm && Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 16, borderColor: "var(--acc-line)" },
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h2", { children: editCustomId?"Editar exercício personalizado":"Novo exercício personalizado" }),
              Z9.jsx("span", { className: "eg-badge eg-badge-info", children: "Sincronizado com Prescrição e Programas" })
            ]
          }),
          Z9.jsxs("form", {
            onSubmit: addCustom,
            children: [
              formError && Z9.jsx("p",{role:"alert",children:formError}),
              Z9.jsxs("div", {
                className: "eg-grid-4",
                style: { marginBottom: 10 },
                children: [
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Nome do exercício" }), Z9.jsx("input", { className: "eg-input", required: true, value: form.name, onChange: e => setForm({ ...form, name: e.target.value }), placeholder: "Ex.: Supino articulado convergente" })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Músculo principal" }), Z9.jsx("input", { className: "eg-input", value: form.primaryMuscle, onChange: e => setForm({ ...form, primaryMuscle: e.target.value }) })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Equipamento" }), Z9.jsx("input", { className: "eg-input", value: form.equipment, onChange: e => setForm({ ...form, equipment: e.target.value }) })] }),
                  Z9.jsxs("div", { className: "eg-field", children: [Z9.jsx("label", { children: "Substituição equivalente" }), Z9.jsx("input", { className: "eg-input", value: form.substitution, onChange: e => setForm({ ...form, substitution: e.target.value }), placeholder: "Ex.: Supino reto com halteres" })] })
                ]
              }),
              Z9.jsx("div",{className:"eg-grid-2",style:{marginBottom:12},children:[
                ["synonyms","Sinônimos (separados por vírgula)"],["secondaryMuscle","Músculo secundário"],["pattern","Padrão de movimento"],["cues","Orientações de execução"],["commonErrors","Erros comuns"]
              ].map(([key,label])=>Z9.jsxs("label",{className:"eg-field",children:[label,Z9.jsx(key==="cues"||key==="commonErrors"?"textarea":"input",{className:"eg-input",maxLength:key==="cues"||key==="commonErrors"?1000:200,value:form[key],onChange:e=>setForm({...form,[key]:e.target.value})})]},key))}),
              Z9.jsxs("div",{className:"eg-field",children:[
                Z9.jsxs("label",{children:["Imagem ou animação local (PNG, JPEG, GIF, WebP; até 4 MiB)",Z9.jsx("input",{type:"file",accept:"image/png,image/jpeg,image/gif,image/webp",disabled:mediaBusy,onChange:async e=>{const file=e.target.files?.[0];if(!file)return;setMediaBusy(true);setFormError("");try{setPendingMedia(await egProReadCustomMedia(file));}catch(err){setFormError(err.message||"Imagem inválida.");}finally{setMediaBusy(false);e.target.value="";}}})]}),
                pendingMedia&&Z9.jsxs("div",{children:[Z9.jsx("img",{src:pendingMedia.data,alt:"Prévia da mídia local",style:{maxWidth:"100%",maxHeight:180,objectFit:"contain"}}),Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>setPendingMedia(null),children:"Remover mídia"})]})
              ]}),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx("button", { type: "submit", className: "eg-btn eg-btn-primary", disabled:mediaBusy,children: "Salvar exercício" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn", onClick: () => setShowNewForm(false), children: "Cancelar" }),
                  Z9.jsxs("label", { style: { display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }, children: [Z9.jsx("input", { type: "checkbox", checked: form.unilateral, onChange: e => setForm({ ...form, unilateral: e.target.checked }) }), "Unilateral"] })
                ]
              })
            ]
          })
        ]
      }),

      Z9.jsxs("section", {
        className: "eg-card",
        children: [
          Z9.jsxs("div", {
            className: "eg-grid-3",
            style: { marginBottom: 12 },
            children: [
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-cat-search", children: "Buscar exercício" }),
                  Z9.jsx("input", {
                    id: "eg-cat-search",
                    type: "search",
                    className: "eg-input",
                    value: query,
                    onChange: e => { setQuery(e.target.value); setLimit(30); },
                    placeholder: "Ex.: tríceps, pulley, corda, testa, supino…"
                  })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-cat-group", children: "Grupo muscular" }),
                  Z9.jsxs("select", {
                    id: "eg-cat-group",
                    className: "eg-select",
                    value: group,
                    onChange: e => { setGroup(e.target.value); setLimit(30); },
                    children: [
                      Z9.jsx("option", { value: "", children: `Todos os grupos (${res.catalogTotal})` }),
                      res.groups.map(g => Z9.jsx("option", { value: g, children: g }, g))
                    ]
                  })
                ]
              }),
              Z9.jsxs("div", {
                className: "eg-field",
                children: [
                  Z9.jsx("label", { htmlFor: "eg-cat-equip", children: "Equipamento" }),
                  Z9.jsxs("select", {
                    id: "eg-cat-equip",
                    className: "eg-select",
                    value: equipment,
                    onChange: e => { setEquipment(e.target.value); setLimit(30); },
                    children: [
                      Z9.jsx("option", { value: "", children: "Todos os equipamentos" }),
                      res.equipmentList.map(eq => Z9.jsx("option", { value: eq, children: eq }, eq))
                    ]
                  })
                ]
              })
            ]
          }),

          Z9.jsxs("div", {
            className: "eg-pro-actions",
            style: { marginBottom: 14 },
            children: [
              Z9.jsx("button", { type: "button", className: `eg-btn eg-btn-sm ${favOnly ? "eg-btn-primary" : ""}`, onClick: () => { setFavOnly(v => !v); setLimit(30); }, children: favOnly ? "★ Apenas favoritos" : "☆ Favoritos" }),
              Z9.jsx("button", { type: "button", className: `eg-btn eg-btn-sm ${customOnly ? "eg-btn-primary" : ""}`, onClick: () => { setCustomOnly(v => !v); setLimit(30); }, children: `Personalizados (${customs.filter(c=>!c.archived).length})` }),
              Z9.jsx("select",{className:"eg-select","aria-label":"Padrão de movimento",value:movement,onChange:e=>{setMovement(e.target.value);setLimit(30);},children:[Z9.jsx("option",{value:"",children:"Todos os movimentos"}),...res.movementList.map(m=>Z9.jsx("option",{value:m,children:egProMovementLabel(m)},m))]}),
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>setShowArchived(v=>!v),children:`Arquivados (${customs.filter(c=>c.archived).length})`}),
              (query || group || equipment || movement || favOnly || customOnly) && Z9.jsx("button", {
                type: "button",
                className: "eg-btn eg-btn-sm",
                onClick: () => { setQuery(""); setGroup(""); setEquipment(""); setMovement(""); setFavOnly(false); setCustomOnly(false); setLimit(30); },
                children: "Limpar filtros"
              }),
              Z9.jsx("span", { style: { marginLeft: "auto", fontSize: "0.82rem", color: "var(--label-2)" }, children: `Exibindo ${visible.length} de ${res.total} (catálogo: ${res.catalogTotal})` })
            ]
          }),

          Z9.jsxs("label",{className:"eg-pro-actions",children:[Z9.jsx("input",{type:"checkbox",checked:expanded,onChange:e=>{setExpanded(e.target.checked);setLimit(30);}}),"Incluir catálogo ampliado (Trainer)"]}),
          showArchived && Z9.jsx("section",{className:"eg-card",children:customs.filter(c=>c.archived).map(c=>Z9.jsxs("div",{children:[c.name," ",Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>archiveCustom(c.id,false),children:"Restaurar "+c.name})]},c.id))}),
          visible.length === 0
            ? Z9.jsx("div", { className: "eg-empty", children: "Nenhum exercício corresponde aos filtros selecionados." })
            : Z9.jsx("div", {
                className: "eg-grid-3",
                children: visible.map(ex => Z9.jsxs("article", {
                  "data-catalog-id": ex.id,
                  style: { padding: 12, borderRadius: 12, border: "1px solid var(--sep-op)", background: "var(--bg-el)", display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
                  children: [
                    Z9.jsxs("div", {
                      style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
                      children: [
                        Z9.jsx("strong", { style: { fontSize: "0.92rem", overflowWrap: "anywhere" }, children: ex.name }),
                        Z9.jsx("button", {
                          type: "button",
                          className: "eg-btn eg-btn-sm",
                          style: { minWidth: 36, minHeight: 36, padding: "4px 8px" },
                          "aria-label": ex.favorite ? `Remover ${ex.name} dos favoritos` : `Favoritar ${ex.name}`,
                          onClick: () => handleToggleFav(ex),
                          children: ex.favorite ? "★" : "☆"
                        })
                      ]
                    }),
                    Z9.jsxs("div", {
                      style: { display: "flex", flexWrap: "wrap", gap: 6, fontSize: "0.76rem", color: "var(--label-2)" },
                      children: [
                        Z9.jsx("span", { className: "eg-badge eg-badge-info", children: ex.muscle }),
                        ex.equipment && Z9.jsx("span", { className: "eg-badge eg-badge-neutral", children: ex.equipment }),
                        ex.isCustom && Z9.jsx("span", { className: "eg-badge eg-badge-ok", children: "Personalizado" })
                      ]
                    }),
                    ex.secondaryMuscles && ex.secondaryMuscles.length > 0 && Z9.jsx("div", {
                      style: { fontSize: "0.75rem", color: "var(--label-2)" },
                      children: `Secundários: ${ex.secondaryMuscles.join(", ")}`
                    }),
                    ex.source==="pro_custom" && Z9.jsx("div",{className:"eg-pro-actions",children:[
                      Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>startCustomEdit(ex.id),children:"Editar"}),
                      archiveCustomId===ex.id ? Z9.jsxs(Z9.Fragment,{children:[Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>archiveCustom(ex.id,true),children:"Confirmar arquivamento"}),Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>setArchiveCustomId(null),children:"Cancelar"})]}) : Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>setArchiveCustomId(ex.id),children:"Arquivar"})
                    ]}),
                    ex.commonErrors && Z9.jsx("p",{className:"eg-muted",children:"Erros comuns: "+ex.commonErrors}),
                    Z9.jsx(EgR244MapPanel,{exercise:ex}),
                    Z9.jsx(EgR242Media,{item:ex},ex.id),
                    ex.media && Z9.jsxs("div",{children:[Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>setPreviewMediaId(previewMediaId===ex.id?null:ex.id),children:previewMediaId===ex.id?"Fechar mídia":"Mídia local"}),previewMediaId===ex.id&&Z9.jsx("img",{src:ex.media.data,alt:"Mídia local de "+ex.name,loading:"lazy",style:{maxWidth:"100%",maxHeight:250,objectFit:"contain"}})]}),
                    ex.guidance && Z9.jsx("p", {
                      style: { margin: 0, fontSize: "0.78rem", color: "var(--label-2)", lineHeight: 1.4 },
                      children: ex.guidance.length > 140 ? ex.guidance.slice(0, 140) + "…" : ex.guidance
                    })
                  ]
                }, ex.id))
              }),

          res.total > visible.length && Z9.jsxs("div", {
            style: { marginTop: 14, display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" },
            children: [
              Z9.jsx("button", {
                type: "button",
                className: "eg-btn",
                onClick: () => setLimit(n => n + 40),
                children: `Carregar mais exercícios (${res.total - visible.length} restantes)`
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
      })
    ]
  });
}

/**
 * R138 — Painel de Perfis de Módulos (Essencial / Professional / Personalizado)
 * e Backup Atômico Pro integrado ao módulo Configurações nativo da R111.
 */
function EgProSettingsPage() {
  const [profile, setProfile] = X9.useState(() => egProGetModuleProfile());
  const [status, setStatus] = X9.useState("");
  const [statusKind, setStatusKind] = X9.useState("ok");
  const [pendingBackup, setPendingBackup] = X9.useState(null);
  const [backupPassword,setBackupPassword]=X9.useState("");
  const [backupBusy,setBackupBusy]=X9.useState(false);
  const [showProPanel, setShowProPanel] = X9.useState(false);
  const [showEdx,setShowEdx]=X9.useState(false);
  const [demoBusy,setDemoBusy]=X9.useState(false);
  const [history,setHistory]=X9.useState([]);
  const [autoError,setAutoError]=X9.useState("");
  X9.useEffect(()=>{if(new URLSearchParams(location.hash.split("?")[1]||"").get("section")==="demo")requestAnimationFrame(()=>document.getElementById("dados-demonstrativos")?.scrollIntoView({block:"start"}));},[]);
  X9.useEffect(()=>{
    let alive=true;
    const refresh=()=>{egProBackupHistoryList().then(rows=>{if(alive)setHistory(rows);}).catch(()=>{});if(alive)setAutoError(localStorage.getItem("eg_pro_auto_backup_failure")||"");};
    refresh();window.addEventListener("eg-pro-backup-history",refresh);
    return()=>{alive=false;window.removeEventListener("eg-pro-backup-history",refresh);};
  },[]);

  function changeMode(mode) {
    const next = egProSaveModuleProfile(mode, profile.enabled);
    setProfile(next);
    setStatus(`Perfil de módulos alterado para "${mode === "essential" ? "Essencial" : mode === "professional" ? "Professional" : "Personalizado"}". Nenhum dado foi excluído.`);
  }

  function toggleModule(modId) {
    const exists = profile.enabled.includes(modId);
    const nextEnabled = exists ? profile.enabled.filter(x => x !== modId) : [...profile.enabled, modId];
    const next = egProSaveModuleProfile("custom", nextEnabled);
    setProfile(next);
  }

  function downloadPro(text,name) {
    const blob=new Blob([text],{type:"application/json"}),a=document.createElement("a");
    a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  }
  async function handleDemos(remove=false){
    if(!window.confirm(remove?"Remover exclusivamente os três alunos demonstrativos e seus registros? Os dados reais serão preservados.":"Carregar três alunos fictícios completos com histórico de 30 dias? Não altera os alunos reais nem duplica demonstrações existentes."))return;
    setDemoBusy(true);
    try{const result=await egProChangeDemos(remove);setStatusKind("ok");setStatus(result.changed?(remove?result.changed+" alunos demonstrativos removidos. Dados reais preservados.":result.changed+" alunos demonstrativos carregados. Dados reais preservados."):(remove?"Nenhum aluno demonstrativo para remover.":result.enriched?result.enriched+" registros de performance demonstrativos acrescentados. Cadastros e sessões existentes preservados.":"Alunos demonstrativos já carregados. Nenhum cadastro duplicado."));}
    catch(e){setStatusKind("danger");setStatus((remove?"Remoção":"Carregamento")+" não concluído: "+e.message);}
    finally{setDemoBusy(false);}
  }
  async function downloadDemo(){
    setDemoBusy(true);
    try{const text=await egProDemoBackup();downloadPro(text,"EvoluGym-R216-Demonstrativos.json");setStatusKind("ok");setStatus("Backup exclusivamente demonstrativo gerado. A restauração integral substitui os dados locais; para acrescentar sem substituir, use Carregar alunos demonstrativos.");}
    catch(e){setStatusKind("danger");setStatus("Backup demonstrativo não gerado: "+e.message);}
    finally{setDemoBusy(false);}
  }
  async function handleExportPro() {
    if(backupBusy)return;setBackupBusy(true);
    try{
      const plain=await egProExportBackup(), encrypted=!!backupPassword;
      const text=encrypted?await egProEncryptBackup(plain,backupPassword):plain;
      downloadPro(text,`EvoluGym-Pro-V2-Backup-${egProLocalDateIso()}${encrypted?"-criptografado":""}.json`);
      if(encrypted){setBackupPassword("");setStatusKind("ok");setStatus("Backup criptografado enviado para download. Guarde a senha: ela não é salva no aplicativo.");}
      else try{await egProBackupHistorySave(plain,"manual");setStatusKind("ok");setStatus("Backup concluído e guardado no histórico.");}catch{setStatusKind("danger");setStatus("Backup enviado para download; não foi possível guardar uma cópia no histórico local.");}
    }catch(err){setStatusKind("danger");setStatus("Backup não gerado: "+err.message);}finally{setBackupBusy(false);}
  }
  async function handleExportIncremental(){
    if(backupBusy)return;setBackupBusy(true);
    try{const text=await egR244BuildArchive(backupPassword);await egR244UnpackArchive(text,backupPassword);downloadPro(text,`EvoluGym-Pro-Incremental-${egProLocalDateIso()}${backupPassword?"-criptografado":""}.json`);setBackupPassword("");setStatusKind("ok");setStatus("Arquivo incremental validado e enviado para download. Guarde fora do navegador.");}
    catch(e){setStatusKind("danger");setStatus("Backup incremental não gerado: "+e.message);}finally{setBackupBusy(false);}
  }
  async function saveProDisk() {
    if(backupBusy)return;setBackupBusy(true);
    try {
      const handle=await window.showSaveFilePicker({suggestedName:`EvoluGym-Pro-V2-Backup-${egProLocalDateIso()}${backupPassword?"-criptografado":""}.json`,types:[{description:"Backup JSON",accept:{"application/json":[".json"]}}]});
      const plain=await egProExportBackup(), encrypted=!!backupPassword, text=encrypted?await egProEncryptBackup(plain,backupPassword):plain;
      const writer=await handle.createWritable();await writer.write(text);await writer.close();
      if(!encrypted)try{await egProBackupHistorySave(plain,"manual");}catch{}
      setBackupPassword("");setStatusKind("ok");setStatus("Backup integral gravado no arquivo escolhido"+(encrypted?" com criptografia autenticada.":"."));
    }catch(err){if(err.name!=="AbortError"){setStatusKind("danger");setStatus("Não foi possível gravar no disco. "+err.message);}}finally{setBackupBusy(false);}
  }
  async function useHistory(id,restore=false) {
    try {
      const row=await egProBackupHistoryGet(id);if(!row)throw new Error("Cópia não encontrada.");
      const preview=await egProPreviewBackup(row.text);
      if(restore)setPendingBackup({text:row.text,preview,fileName:`Histórico ${row.localDate}`});
      else downloadPro(row.text,`EvoluGym-Pro-V2-Backup-${row.localDate}.json`);
      setStatusKind("ok");setStatus(restore?"Integridade do backup verificada: confirme a restauração.":"Cópia do histórico enviada para download.");
    }catch(err){setStatusKind("danger");setStatus("Cópia inválida ou indisponível; nenhum dado foi alterado.");}
  }

  async function handleImportPro(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const text = await egR244UnpackArchive(raw,backupPassword);
      const preview = await egProPreviewBackup(text);
      setBackupPassword("");
      setPendingBackup({ text, preview, fileName: file.name });
      setStatusKind("ok");
      setStatus(`Integridade do backup verificada: revise as contagens abaixo e confirme a restauração.`);
    } catch (err) {
      setPendingBackup(null);
      setStatusKind("danger");
      setStatus(`Backup rejeitado na validação: ${err.message}`);
    }
    e.target.value = "";
  }

  async function confirmPendingRestore() {
    if (!pendingBackup) return;
    try {
      const res = await egProImportBackup(pendingBackup.text);
      const totalPro = Object.values(res.restoredCounts || {}).reduce((a, b) => a + b, 0);
      setPendingBackup(null);
      setStatusKind("ok");
      setStatus(`Backup integral restaurado (${totalPro} registros Pro + dados legados/configurações).`);
    } catch (err) {
      setStatusKind("danger");
      setStatus(`Restauração não concluída: ${err.message}`);
    }
  }

  return Z9.jsxs("div", {
    id: "eg-main-content",
    className: "eg-pro-page",
    children: [
      // A Central canônica contém título, busca e preferências. Dados e backup ficam no fim.
      Z9.jsx(CEe, {}),
      Z9.jsxs("details",{className:"eg-card",onToggle:e=>setShowEdx(e.currentTarget.open),children:[Z9.jsx("summary",{children:"Avaliações externas · EDX 1.0"}),showEdx&&Z9.jsx(EgProEdxPanel,{})]}),
      Z9.jsxs("section", {
        className: "eg-card",
        style: { marginBottom: 18 },
        children: [
          Z9.jsxs("div", {
            className: "eg-card-head",
            children: [
              Z9.jsx("h2", { children: "Módulos e backup integral" }),
              Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setShowProPanel(v => !v), "aria-expanded": showProPanel, children: showProPanel ? "Recolher" : "Gerenciar módulos e backup" })
            ]
          }),
          Z9.jsx("p",{className:"eg-muted",children:history[0]?"Última cópia local validada: "+egProFmtDateBr(history[0].localDate)+" · "+(history[0].kind==="automatico"?"Automática":"Manual"):"Nenhuma cópia integral validada no histórico local."}),
          history.some(h=>h.kind==="manual")&&Z9.jsx("p",{className:"eg-muted",children:"Última exportação manual solicitada: "+egProFmtDateBr(history.find(h=>h.kind==="manual").localDate)+". Confirme o arquivo na pasta de downloads."}),
          history.some(h=>h.kind==="automatico")&&Z9.jsx("p",{className:"eg-muted",children:"Última cópia automática local: "+egProFmtDateBr(history.find(h=>h.kind==="automatico").localDate)}),
          status && Z9.jsx("div", { role: "status", className: `eg-alert ${statusKind === "danger" ? "eg-alert-danger" : "eg-alert-ok"}`, children: status }),
          pendingBackup && Z9.jsxs("div", {
            className: "eg-alert eg-alert-warn",
            style: { display: "flex", flexDirection: "column", gap: 8 },
            children: [
              Z9.jsx("p", { children: "A restauração integral substitui os dados locais do aplicativo pelo conteúdo do backup. Exporte uma cópia atual antes de confirmar." }),
              Z9.jsx("strong", { children: `Pré-visualização do Backup: ${pendingBackup.fileName} (${pendingBackup.preview.revision || pendingBackup.preview.format})` }),
              Z9.jsx("div", { style: { fontSize: "0.8rem" }, children: `Exportado em: ${pendingBackup.preview.exportedAt || "—"} · Integridade: ${pendingBackup.preview.checksumValid ? "Validado" : "Legado v1"} · Registros Pro: ${Object.values(pendingBackup.preview.counts || {}).reduce((a, b) => a + b, 0)}` }),
              Z9.jsxs("div", {
                className: "eg-pro-actions",
                children: [
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm eg-btn-primary", onClick: confirmPendingRestore, children: "Confirmar restauração integral" }),
                  Z9.jsx("button", { type: "button", className: "eg-btn eg-btn-sm", onClick: () => setPendingBackup(null), children: "Cancelar" })
                ]
              })
            ]
          }),
          showProPanel && Z9.jsxs(Z9.Fragment, { children: [
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            style: { marginBottom: 12 },
            children: [
              [["essential", "Essencial"], ["professional", "Professional (9 módulos)"], ["custom", "Personalizado"]].map(([m, l]) => Z9.jsx("button", {
                type: "button",
                className: `eg-btn eg-btn-sm ${profile.mode === m ? "eg-btn-primary" : ""}`,
                onClick: () => changeMode(m),
                children: l
              }, m))
            ]
          }),
          Z9.jsx("div", {
            className: "eg-pro-actions",
            style: { marginBottom: 14 },
            children: EG_PRO_NAV_MODULES.map(m => Z9.jsxs("label", {
              className: "eg-btn eg-btn-sm",
              style: { opacity: m.core ? 0.78 : 1 },
              children: [
                Z9.jsx("input", {
                  type: "checkbox",
                  checked: profile.enabled.includes(m.id),
                  disabled: m.core,
                  onChange: () => toggleModule(m.id)
                }),
                m.label,
                m.core ? " (essencial)" : ""
              ]
            }, m.id))
          }),
          Z9.jsxs("div",{className:"eg-field",children:[Z9.jsx("label",{htmlFor:"eg-backup-password",children:"Senha do backup criptografado (opcional)"}),Z9.jsx("input",{id:"eg-backup-password",className:"eg-input",type:"password",autoComplete:"off",maxLength:256,value:backupPassword,onChange:e=>setBackupPassword(e.target.value)}),Z9.jsx("p",{className:"eg-muted",children:"Use 8 ou mais caracteres para exportar com AES-GCM ou abrir arquivo criptografado. Sem senha, exportação JSON tradicional; cópias automáticas locais mantêm o formato anterior."})]}),
          Z9.jsxs("div", {
            className: "eg-pro-actions",
            children: [
              Z9.jsx("button", { type: "button", disabled:backupBusy,className: "eg-btn eg-btn-sm eg-btn-primary", onClick: handleExportPro, children: "Exportar backup completo" }),
              Z9.jsx("button",{type:"button",disabled:backupBusy,className:"eg-btn eg-btn-sm",onClick:handleExportIncremental,children:"Exportar backup incremental"}),
              typeof window.showSaveFilePicker==="function" && Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:saveProDisk,children:"Salvar arquivo no disco"}),
              Z9.jsxs("label", {
                className: "eg-btn eg-btn-sm",
                style: { cursor: "pointer" },
                children: [
                  "Restaurar Backup Pro",
                  Z9.jsx("input", { type: "file", accept: "application/json,.json", style: { display: "none" }, onChange: handleImportPro })
                ]
              }),
              Z9.jsx(hr, { className: "eg-btn eg-btn-sm", to: "/evolucao", children: "Relatórios e distribuição muscular" })
            ]
          }),
          Z9.jsxs("section",{className:"eg-card",children:[
            Z9.jsx("h3",{children:"Histórico de backups integrais"}),
            Z9.jsx("p",{className:"eg-muted",children:"Até três cópias locais validadas. O backup automático usa a preferência em Dados e backup, quando o aplicativo está aberto, após alterações confirmadas e na abertura diária. Exporte para outro dispositivo para proteger contra perda do navegador."}),
            autoError&&Z9.jsx("p",{role:"alert",children:autoError}),
            history.length===0?Z9.jsx("p",{children:"Nenhuma cópia integral no histórico."}):Z9.jsx("ul",{children:history.map(h=>Z9.jsxs("li",{"data-backup-id":h.id,children:[
              Z9.jsx("span",{children:`${h.localDate} · ${h.kind==="automatico"?"Automático":h.kind==="preventivo"?"Preventivo":"Manual"} · ${h.students} alunos · ${h.records} registros · ${Math.ceil(h.bytes/1024)} KB`}),
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>useHistory(h.id),children:"Baixar cópia"}),
              Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",onClick:()=>useHistory(h.id,true),children:"Restaurar cópia"})
            ]},h.id))})
          ]})
          ] })
        ]
      }),
      Z9.jsxs("section",{id:"dados-demonstrativos",className:"eg-card",style:{marginBottom:18},children:[
        Z9.jsx("h2",{children:"Dados demonstrativos"}),
        Z9.jsx("p",{className:"eg-muted",children:"Três alunos fictícios com fichas, programas e histórico de 30 dias. Os indicadores profissionais usam alunos reais por padrão. Selecione o escopo demonstrativo para testar."}),
        Z9.jsxs("div",{className:"eg-pro-actions",children:[
          Z9.jsx("button",{type:"button",className:"eg-btn",disabled:demoBusy,onClick:()=>handleDemos(false),children:"Carregar alunos demonstrativos"}),
          Z9.jsx("button",{type:"button",className:"eg-btn",disabled:demoBusy,onClick:()=>downloadDemo(),children:"Baixar backup demonstrativo"}),
          Z9.jsx("button",{type:"button",className:"eg-btn eg-btn-sm",disabled:demoBusy,onClick:()=>handleDemos(true),children:"Remover alunos demonstrativos"})
        ]})
      ]}),

    ]
  });
}



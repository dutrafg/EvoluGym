/* R216 — Exportação PDF binária offline. jsPDF MIT embarcado no build.
 * O mesmo motor de domínio fornece os valores da prévia e do arquivo. */
function egProAdherenceReportData(payload={}) {
  const cfg=payload.settings||(typeof W6==="function"?W6():{});
  const days=Math.max(1,Number(payload.periodDays||payload.adherence?.periodDays||cfg.statsPeriod||30));
  const raw=Array.isArray(payload.agenda)?payload.agenda:Array.isArray(payload.rows)?payload.rows:[];
  const id=payload.student?.id;
  // Não confiar em agregados fornecidos pelo estado da tela; derive novamente da agenda isolada.
  const agenda=id?raw.filter(a=>String(a.studentId)===String(id)):payload.scope&&Array.isArray(payload.scopeStudentIds)?egProScopeRows(raw,new Set(payload.scopeStudentIds.map(String))):raw;
  const adh=egProCalcAdherence(agenda,days,payload.refDateIso||payload.adherence?.toDate||null);
  return {cfg,adh,periodDays:days,student:payload.student||null,studentMap:new Map((payload.students||[]).map(s=>[String(s.id),s.name]))};
}
function egProPdfNativeSlug(v){return String(v||"consolidado").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9_-]/g,"_").slice(0,60)||"relatorio";}
function egProPdfNativeText(v){
  // Helvetica padrão cobre acentos PT-BR; não inventar glifos ausentes.
  return String(v??"").replace(/[–—]/g,"-").replace(/×/g,"x").replace(/✓/g,"OK").replace(/→/g,"->").replace(/[^\x20-\x7e\xa0-\xff\n]/g,"");
}
function egProBuildNativePdf(kind,payload={}) {
  const ctor=globalThis.jspdf?.jsPDF;
  if(typeof ctor!=="function")throw new Error("Motor PDF offline indisponível.");
  if(!["aderencia","ficha","performance","historico","evolucao"].includes(kind))throw new Error("Tipo de PDF nativo não suportado.");
  const cfg=payload.settings||(typeof W6==="function"?W6():{});
  const doc=new ctor({unit:"mm",format:"a4",orientation:"portrait",compress:false});
  const palette={green:"#4d7c0f",blue:"#1d4ed8",slate:"#334155",teal:"#0f766e"};
  const ink=palette[cfg.pdfAccent]||palette.green,muted="#475569",black="#111827",border="#d1d5db",soft="#f8fafc";
  const title=kind==="evolucao"?"Relatório de Evolução e Estatísticas":kind==="historico"?"Relatório de Histórico de Treinamento":kind==="performance"?"Relatório de Performance e Controle de Carga":kind==="aderencia"?"Relatório de Frequência e Aderência":"Ficha de Prescrição de Treinamento";
  const student=payload.student?.name|| (kind==="aderencia"?(payload.scope?EG_PRO_SCOPE_LABELS[payload.scope]:"Todos os alunos"):"Modelo sem aluno vinculado");
  let y=0;
  const txt=(text,x,yy,size=10,color=black,bold=false)=>{doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);doc.setTextColor(color);doc.text(egProPdfNativeText(text),x,yy);};
  const wrap=(text,width,size=9,bold=false)=>{doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);return doc.splitTextToSize(egProPdfNativeText(text),width);};
  function header(first=false){
    // Preservar identidade profissional configurada, inclusive logotipo, sem depender da rede.
    const classic=cfg.pdfStyle==="classic",compact=cfg.pdfStyle==="compact";
    if(classic){doc.setFillColor(soft);doc.rect(14,13,182,34,"F");}
    doc.setFillColor(ink);doc.rect(14,13,182,1.1,"F");
    let logoWidth=0;
    if(typeof cfg.pdfLogo==="string"&&/^data:image\/(png|jpeg|webp);base64,/.test(cfg.pdfLogo)){
      try{const props=doc.getImageProperties(cfg.pdfLogo),scale=Math.min(26/props.width,22/props.height);if(Number.isFinite(scale)&&scale>0){const w=props.width*scale,h=props.height*scale;doc.addImage(cfg.pdfLogo,props.fileType,196-w,17,w,h);logoWidth=30;}}catch{/* Um logotipo inválido não impede exportar o relatório. */}
    }
    const width=182-logoWidth;
    txt("EVOLUGYM PROFESSIONAL 2.0",14,19,8,ink,true);
    let h=26;
    for(const row of wrap(title,width,16,true)){txt(row,14,h,16,black,true);h+=6;}
    for(const row of wrap("Aluno / escopo: "+student,width,10)){txt(row,14,h,10,muted);h+=4.5;}
    const prof=[cfg.trainer,cfg.cref&&"CREF "+cfg.cref,cfg.place].filter(Boolean).join(" | ");
    for(const row of wrap(prof||"Profissional não informado",width,9)){txt(row,14,h,9,muted);h+=4.5;}
    h=Math.max(h,logoWidth?40:0);
    doc.setDrawColor(border);doc.line(14,h,196,h);y=h+(compact?4:6);
  }
  function page(){doc.addPage();header();}
  function need(height){if(y+height>280)page();}
  function line(text,size=9,color=black,bold=false,indent=0){
    const lines=wrap(text,182-indent,size,bold);
    for(const l of lines){need(5);txt(l,14+indent,y,size,color,bold);y+=kind==="ficha"?4.3:4.8;}
  }
  function section(text){need(9);txt(text,14,y,12,ink,true);y+=6;}
  function gap(n=3){y+=n;}
  header(true);
  if(kind==="aderencia"){
    const {adh,periodDays,studentMap}=egProAdherenceReportData(payload);
    if(payload.scope)line(egProReportScopeLabel(payload),9,muted);
    line("Período: "+egProFmtDateBr(adh.fromDate)+" a "+egProFmtDateBr(adh.toDate)+" ("+periodDays+" dias)",10,muted);gap();
    const kpis=[["Taxa de aderência",adh.adherencePct==null?"Sem dados":egProPctBr(adh.adherencePct),adh.completed+" de "+adh.effectiveDenominator+" efetivos"],["Previstos",adh.planned,"Frequência "+egProNumberBr(adh.weeklyFreq)+"x/sem"],["Realizados / Faltas",adh.completed+" / "+adh.missed,"Justificadas "+adh.justified],["Cancelados / Pendentes",adh.canceled+" / "+adh.pending,"Excluídos "+(adh.canceled+adh.justified)]];
    need(25);
    kpis.forEach((a,i)=>{const x=14+i*46;doc.setFillColor(soft);doc.setDrawColor(border);doc.roundedRect(x,y,44,22,2,2,"FD");txt(a[0],x+2,y+5,7.5,muted);txt(a[1],x+2,y+12,13,ink,true);txt(a[2],x+2,y+18,7.2,muted);});y+=28;
    section("Distribuição de frequência");
    const bars=[["Realizados",adh.completed,"#16a34a"],["Faltas",adh.missed,"#dc2626"],["Faltas justificadas",adh.justified,"#d97706"],["Cancelados",adh.canceled,"#64748b"],["Pendentes",adh.pending,"#2563eb"]];
    const max=Math.max(1,...bars.map(a=>a[1]));
    for(const [label,n,color] of bars){need(8);txt(label,14,y+4,9);doc.setFillColor("#e5e7eb");doc.roundedRect(65,y,112,5,1,1,"F");if(n){doc.setFillColor(color);doc.roundedRect(65,y,112*n/max,5,1,1,"F");}txt(n,181,y+4,9,black,true);y+=8;}
    gap();line("Critério: "+adh.formula+". Denominador efetivo: "+adh.effectiveDenominator+" de "+adh.planned+" previstos.",9,muted);
    if(adh.excludedFuture||adh.excludedInvalid)line("Datas futuras ignoradas: "+adh.excludedFuture+"; inválidas: "+adh.excludedInvalid+".",9,muted);
    gap();section("Detalhamento de agendamentos ("+adh.items.length+")");
    const status={completed:"Realizado",missed:"Falta",justified:"Falta justificada",canceled:"Cancelado",scheduled:"Pendente / Agendado",pending:"Pendente / Agendado"};
    if(!adh.items.length)line("Nenhum agendamento registrado no período.",10,muted);
    for(const a of adh.items){
      const label=egProFmtDateBr(a.date)+(a.time?" "+a.time:"")+" | "+(payload.student?.id?"":(studentMap.get(String(a.studentId))||"Aluno não identificado")+" | ")+(a.title||"Sessão de treino")+" | "+(status[a.status]||"Pendente");
      const ls=wrap(label,178,9);need(Math.min(7+ls.length*4.8,220));doc.setDrawColor(border);doc.line(14,y-2,196,y-2);line(label,9,black,false,2);
    }
  }else if(kind==="evolucao"){
    const period=Math.max(1,Number(payload.periodDays||cfg.statsPeriod||30)),to=payload.to||egProLocalDateIso(),from=payload.from||egShiftIsoDate(to,period-1);
    const sessions=payload.student?.id?(payload.sessions||[]).filter(s=>String(s.studentId)===String(payload.student.id)):payload.scope&&Array.isArray(payload.scopeStudentIds)?egProScopeRows(payload.sessions||[],new Set(payload.scopeStudentIds.map(String))):(payload.sessions||[]);
    const m=egProComputeEvolutionMetrics(sessions,{weightUnit:cfg.weightUnit,distanceUnit:cfg.distanceUnit,oneRmFormula:cfg.oneRmFormula,fromDate:from,toDate:to});
    const bars=(heading,items,unit)=>{
      section(heading);if(!items.length){line("Dados insuficientes.",9,muted);return;}
      const max=Math.max(1,...items.map(i=>i[1]));
      for(const [label,n] of items){need(8);txt(wrap(label,58,8)[0],14,y+4,8);doc.setFillColor("#e5e7eb");doc.roundedRect(75,y,91,5,1,1,"F");if(n>0){doc.setFillColor(ink);doc.roundedRect(75,y,91*n/max,5,1,1,"F");}txt(egProNumberBr(n)+" "+unit,169,y+4,8);y+=8;}gap(2);
    };
    const w=cfg.weightUnit==="lb"?"lb":"kg",d=cfg.distanceUnit==="mi"?"mi":"km",fw=n=>Math.round(egFromKg(n,w)*100)/100;
    line("Período: "+egProFmtDateBr(from)+" a "+egProFmtDateBr(to)+" ("+period+" dias)",10,muted);
    if(payload.scope)line(egProReportScopeLabel(payload),9,muted);
    gap();section("Resumo de treinamento");
    line(m.sessionsCount+" sessões concluídas | "+m.activeDays+" dias ativos | "+m.totalWorkingSets+" séries efetivas",10,black,true);
    line("Volume de carga: "+egProNumberBr(fw(m.totalStrengthVolKg))+" "+w+" | "+m.totalReps+" repetições",10);
    line("Cardio: "+m.cardio.sessions+" sessões | "+m.cardio.minutes+" min | "+egFmtDist(m.cardio.distanceKm,d));
    const adh=payload.adherence;line(adh?.adherencePct!=null?"Aderência à agenda: "+egProPctBr(adh.adherencePct):"Aderência à agenda: sem dados suficientes.",9,muted);
    gap();const batch=Math.max(1,Math.ceil(m.weekly.length/10)),groups=[];
    for(let i=0;i<m.weekly.length;i+=batch){const rows=m.weekly.slice(i,i+batch),label=batch===1?rows[0].label:rows[0].label+" - "+rows.at(-1).label;groups.push([label,fw(rows.reduce((sum,r)=>sum+r.volKg,0))]);}
    bars("Volume por período",groups,w);
    line("Volume inclui séries efetivas com repetições e carga registradas. Séries por tempo não geram tonelagem.",8,muted);
    if(m.hasPartialWeek)line("* Semana parcial.",8,muted);
    page();section("Distribuição e progresso");
    const muscles=Object.entries(m.muscleSets).sort((a,b)=>b[1]-a[1]),shown=muscles.slice(0,10);
    if(muscles.length>10)shown.push(["Demais grupos",muscles.slice(10).reduce((n,a)=>n+a[1],0)]);
    bars("Séries efetivas por grupo principal",shown,"");
    section("Progressão de carga comparável");line("Recordes de carga no período: "+m.totalRecordsCount,9,black,true);
    if(!m.topEvolving.length)line("Sem evolução percentual comparável registrada.",9,muted);
    for(const ex of m.topEvolving)line(ex.name+" | "+egProNumberBr(fw(ex.firstWeightKg))+" - "+egProNumberBr(fw(ex.lastWeightKg))+" "+w+" | +"+egProNumberBr(ex.deltaPct)+"%",8.5);
    gap();line("Estimativas dependem da qualidade dos registros; o relatório não substitui avaliação profissional.",8,muted);line("A versão de impressão mantém os demais gráficos, detalhes e observações.",8,muted);
  }else if(kind==="historico"){
    if(!payload.student?.id)throw new Error("Histórico exige aluno selecionado.");
    const sessions=(payload.sessions||[]).filter(s=>String(s.studentId)===String(payload.student.id)&&s.status==="completed"&&(!payload.from||s.date>=payload.from)&&(!payload.to||s.date<=payload.to));
    const rows=egProSeriesHistoryRows(sessions);
    line("Período: "+(payload.from?egProFmtDateBr(payload.from):"histórico disponível")+" a "+(payload.to?egProFmtDateBr(payload.to):"data atual"),9,muted);
    line(sessions.length+" sessões | "+rows.length+" séries registradas",10,black,true);gap();
    if(!rows.length)line("Nenhum registro realizado no período.",10,muted);
    let last="";
    for(const r of rows){
      if(last!==r.sessionId){last=r.sessionId;need(18);section(egProFmtDateBr(r.date)+" | "+r.division);}
      line(r.name+" | Série "+r.series+" | "+r.type+" | "+(r.reps==null?"reps não informadas":r.reps+" reps")+" | "+(r.weightKg==null?"carga não informada":egProNumberBr(r.weightKg)+" kg")+(r.durationSec==null?"":" | "+r.durationSec+" s")+(r.distanceKm==null?"":" | "+egProNumberBr(r.distanceKm)+" km"),8.5);
    }
  }else if(kind==="performance"){
    const model=egPerfReportModel(payload);
    const table=rows=>{for(const [label,value] of rows){need(8);txt(label,14,y,9,muted);line(value,9,black,true,82);}};
    const chart=c=>{
      section(c.title);const points=c.values.filter(x=>x.value!=null&&Number.isFinite(x.value));
      if(!points.length){line("Dados insuficientes.",9,muted);return;}
      need(34);const max=Math.max(1,...points.map(x=>x.value)),n=Math.max(1,c.values.length);
      doc.setDrawColor(border);doc.line(14,y+25,196,y+25);doc.setFillColor(ink);
      c.values.forEach((p,i)=>{if(p.value==null||!Number.isFinite(p.value))return;const h=24*p.value/max;if(h>0)doc.rect(14+i*182/n,y+25-h,Math.max(.3,182/n-.4),h,"F");});
      y+=29;line(points.length+"/"+c.values.length+" pontos informados | max. "+egProNumberBr(Math.max(...points.map(x=>x.value))),8,muted);
    };
    line("Período: "+model.period,10,muted);line("Objetivo: "+model.objective,9,muted);gap();
    section("Resumo e controle de carga");table(model.summary);gap();line(model.coverage,9,muted);gap();chart(model.charts[0]);
    page();section("Volume, desempenho e periodização");table(model.comparison);gap();chart(model.charts[1]);
    section("Ciclos");for(const c of model.cycles.slice(0,2))line(c,8);if(!model.cycles.length)line("Sem ciclo no período.",9,muted);
    section("Distribuição muscular");table(model.muscle.slice(0,6));section("Progressão de força");table(model.strength.slice(0,4));
    page();section("Prontidão e recuperação");table(model.ready);gap();chart(model.charts[2]);
    if(model.context||model.observations)line((model.context+" "+model.observations).trim(),8,muted);
    section("Parecer técnico");line(model.note,9);section("Limitações e metodologia");line(model.limits,8,muted);
  }else{
    const p=payload.prescription;if(!p||!Array.isArray(p.days)||!p.days.length)throw new Error("Ficha sem divisões.");
    if(payload.student?.id&&p.studentId&&!["local","sem_aluno"].includes(p.studentId)&&String(p.studentId)!==String(payload.student.id))throw new Error("Ficha não pertence ao aluno selecionado.");
    const days=payload.dayId?p.days.filter(d=>String(d.id)===String(payload.dayId)):p.days;
    if(!days.length)throw new Error("Divisão selecionada não encontrada.");
    line(p.name+" | Elaborada: "+egProFmtDateBr(String(p.createdAt||p.startDate||"").slice(0,10)),11,black,true);
    const w=cfg.weightUnit==="lb"?"lb":"kg",d=cfg.distanceUnit==="mi"?"mi":"km",hide=Boolean(cfg.pdfPrivacyHideSensitive||cfg.privacyHideSensitive||cfg.pdfHideSensitive);
    const catalog=new Map((payload.catalog||egProCatalogService.getAll([],true)).map(e=>[String(e.id),e]));
    for(const division of days){
      need(38);gap();section(division.name||"Treino");
      for(const ex of division.exercises||[]){
        const guide=catalog.get(String(ex.catalogId||""))?.guidance||ex.guidance||"";
        const details=(ex.sets||[]).map((s,i)=>(egProPdfSetText(ex,s,i+1,w,d)+(s.notes&&!hide?" · "+String(s.notes).trim():"")).replace("(preparatoria)","(Preparatória)").replace("(trabalho)","(Efetiva)").replace("(backoff)","(Back-off)").replace("(topset)","(Top set)").replace("(complementar)","(Complementar)"));
        const note=hide?"":String(ex.notes||"").trim();
        const head=(ex.name||"Exercício")+" | "+(ex.muscle||"Grupo não informado")+" | "+(EG_PRO_BLOCKS.find(x=>x[0]===ex.block)?.[1]||"Principal")+" / "+egProMethodLabel(ex.method);
        const len=wrap(head,180,10,true).length+details.reduce((sum,x)=>sum+wrap(x,178,8.5).length,0)+(guide?wrap("Execução: "+guide,178,8.5).length:0)+(note?wrap("Observação: "+note,178,8.5).length:0);
        const required=Math.min(len*4.3+7,220);if(y+required>280){page();section((division.name||"Treino")+" (continuação)");}doc.setDrawColor(border);doc.line(14,y-2,196,y-2);
        line(head,10,ink,true);for(const detail of details)line(detail,8.5,black,false,2);
        if(guide)line("Execução: "+guide,8.5,muted,false,2);
        if(note)line("Observação: "+note,8.5,muted,false,2);gap(2);
      }
    }
  }
  if(cfg.pdfOpinion&&!payload.scope&&!Boolean(cfg.pdfPrivacyHideSensitive||cfg.privacyHideSensitive||cfg.pdfHideSensitive)){gap();section("Parecer técnico");line(cfg.pdfOpinion,9,muted);}
  const pages=doc.getNumberOfPages();
  for(let i=1;i<=pages;i++){doc.setPage(i);doc.setDrawColor(border);doc.line(14,284,196,284);txt("EvoluGym "+(typeof k!=="undefined"?k:"0.1-R216")+" | Página "+i+" de "+pages,14,289,8,muted);}
  const bytes=doc.output("arraybuffer"),sig=new TextDecoder().decode(new Uint8Array(bytes,0,5));
  if(sig!=="%PDF-"||bytes.byteLength<1000||pages<1)throw new Error("O gerador não produziu um PDF válido.");
  return {bytes,pages,fileName:"EvoluGym-"+kind+"-"+egProPdfNativeSlug(student)+".pdf"};
}

/** Carrega o catálogo local para a ficha selecionada; não depende de rede. */
async function egProShareFicha(student,prescription){
  try{
    const catalog=egProCatalogService.getAll(await egProGetAll("custom_exercises"),true);
    return egProOpenPdfReport("ficha",{student,prescription,catalog,forceNative:true,forcePreviewModal:true});
  }catch(err){
    window.dispatchEvent(new CustomEvent("eg-pro-pdf-preview",{detail:{reportType:"ficha",title:"Ficha de treinamento",error:err?.message||"Não foi possível preparar a ficha."}}));
    return {ok:false,error:String(err)};
  }
}

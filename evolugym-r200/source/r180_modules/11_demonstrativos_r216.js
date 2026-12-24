/* R216 — Conjunto demonstrativo local. IDs fixos apenas para os três cadastros;
 * todos os registros associados têm identidade própria. Nenhum indicador é pré-preenchido. */
const EG_DEMO_TAG="evolugym-r216-demo-v1";
const EG_DEMO_PROFILES=[
 {id:"d5148d01-4e1a-4b86-bfb0-8162c2160001",name:"Gabriel Martins",age:28,sex:"Masculino",kg:82,cm:178,goal:"Hipertrofia muscular",level:"intermediario",week:[1,3,5],time:"08:00",split:"ABC",miss:[],days:[
  ["Peito, ombros e tríceps",["0025:40","0314:16","1030:35","0603:25","0334:8","0200:20","1749:12"]],
  ["Costas e bíceps",["2291:45","0027:35","2661:40","1350:35","0238:20","0447:18","0313:10"]],
  ["Membros inferiores",["0043:45","2224:100","0585:35","1543:40","0586:30","1060:45","0605:40"]]]},
 {id:"d5148d01-4e1a-4b86-bfb0-8162c2160002",name:"Mariana Oliveira",age:32,sex:"Feminino",kg:65,cm:165,goal:"Hipertrofia com ênfase em membros inferiores",level:"intermediario",week:[1,2,4,5],time:"09:00",split:"Upper/Lower",miss:[4,12],days:[
  ["Inferiores — quadríceps",["0043:30","2224:80","0585:25","1760:14","2951:60","1383:30","0594:25"]],
  ["Superiores A",["0289:10","2291:30","2661:30","0603:15","0334:5","0447:10","0200:12"]],
  ["Inferiores — posteriores e glúteos",["0085:35","1060:45","0586:25","0599:25","7593:70","5121:16","0605:30"]],
  ["Superiores B",["1299:20","1350:25","7583:30","0602:15","0584:10","0313:6","0607:15"]]]},
 {id:"d5148d01-4e1a-4b86-bfb0-8162c2160003",name:"Rafael Almeida",age:35,sex:"Masculino",kg:88,cm:182,goal:"Hipertrofia e desenvolvimento de força",level:"avancado",week:[1,2,3,4,5],time:"18:00",split:"ABCDE",miss:[4,11,18],days:[
  ["Peito",["0025:65","0047:45","0289:24","1299:45","1030:45","0155:18","0577:40"]],
  ["Costas",["2291:65","0027:55","2661:55","1350:50","0606:45","7583:50","0238:30"]],
  ["Quadríceps e panturrilhas",["0043:75","2224:160","0585:55","8375:110","2951:100","0605:60","0594:45"]],
  ["Ombros e braços",["0603:40","0334:12","0602:30","0447:26","0313:15","0200:30","1749:20"]],
  ["Posteriores e glúteos",["0085:65","0586:45","1060:80","0599:40","7593:120","5121:32","2146:60"]]]}
];
function egProIsDemoStudent(id,meta){return EG_DEMO_PROFILES.some(p=>p.id===id)&&meta?.demoDataset===EG_DEMO_TAG;}
function egProDemoDate(day,delta=0){const d=new Date(day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);}
function egProDemoGuidance(item){
  if(item.guidance)return item.guidance;
  const t=egProNormText(item.name);
  if(t.includes("supino"))return "Estabilize escápulas e pés; desça com controle e empurre sem perder a posição dos ombros.";
  if(t.includes("agachamento")||t.includes("leg press"))return "Mantenha pés apoiados, joelhos alinhados aos pés e amplitude confortável; controle a descida.";
  if(t.includes("stiff")||t.includes("romeno"))return "Leve o quadril para trás com joelhos levemente flexionados e coluna neutra.";
  if(t.includes("remada")||t.includes("puxada"))return "Estabilize o tronco e conduza os cotovelos sem embalo; controle o retorno.";
  if(t.includes("panturrilha"))return "Eleve os calcanhares com controle e retorne à amplitude confortável, sem quicar.";
  if(t.includes("flexora"))return "Ajuste o aparelho, mantenha o quadril apoiado e flexione os joelhos sem impulso.";
  if(t.includes("extensora"))return "Alinhe o joelho ao eixo da máquina e estenda com controle, sem travar o joelho.";
  if(t.includes("pelvica"))return "Apoie os pés e eleve o quadril contraindo os glúteos, sem hiperestender a lombar.";
  if(t.includes("rosca")||t.includes("triceps"))return "Mantenha cotovelos estáveis; execute a flexão ou extensão sem balançar o tronco.";
  if(t.includes("lateral"))return "Eleve os braços com cotovelos levemente flexionados, sem encolher ombros ou usar impulso.";
  if(t.includes("crucifixo")||t.includes("crossover"))return "Mantenha cotovelos semiflexionados e leve os braços em arco com amplitude confortável.";
  return "Ajuste a posição e o equipamento; mantenha estabilidade, amplitude confortável e retorno controlado.";
}
function egProGenerateDemoDataset(end=egProLocalDateIso()){
  const stores=Object.fromEntries(EG_PRO_STORES.map(s=>[s,[]])),rows=[];
  const catalog=new Map(egProCatalogService.getAll([]).filter(e=>e.source==="core").map(e=>[String(e.id),e]));
  const start=egProDemoDate(end,-29),now=end+"T12:00:00.000Z",round=n=>Math.round(n*10)/10;
  for(const [pi,p] of EG_DEMO_PROFILES.entries()){
    const note="Cadastro demonstrativo fictício, exclusivamente para testes. Não constitui prescrição individual real.";
    const student={id:p.id,name:p.name,goals:"Hipertrofia",restrictions:"Nenhuma restrição informada no cenário fictício.",notes:note,createdAt:start+"T12:00:00.000Z",archivedAt:null};
    rows.push({student,training:{id:p.id,revision:0,state:null}});
    const birth=new Date(end+"T12:00:00Z");birth.setUTCFullYear(birth.getUTCFullYear()-p.age);
    const days=p.days.map(([label,items],di)=>({id:egProUid("day"),name:"Treino "+String.fromCharCode(65+di)+" · "+label,exercises:items.map((spec,ei)=>{
      const [cid,b]=spec.split(":"),base=Number(b),c=catalog.get(cid);
      if(!c||c.unilateral||c.bodyweight||c.assisted||c.isometric||c.block==="cardiovascular")throw Error("Exercício demonstrativo incompatível: "+cid);
      const compound=ei<2||/agachamento|supino|leg press|levantamento terra|remada curvada/i.test(c.name),rest=compound?120:90,step=base>=80?10:base>=30?5:base>=15?2.5:1;
      const special=pi===2&&ei===6?di%2===0?"dropset":"restpause":null;
      const backoff=pi===2&&ei===0;
      const normal=[12,10,8].map((reps,i)=>({type:"trabalho",reps:String(reps),weightKg:round(base+i*step),rest,rir:3-i,rpe:7+i,cadence:"3-0-2-0",notes:""}));
      let sets=normal;
      if(backoff)sets=[...normal.slice(0,2),{...normal[2],type:"topset"},{...normal[0],type:"backoff",weightKg:round(base*.85),rir:2,rpe:8,notes:"Reduzir carga após top set."}];
      if(special==="dropset")sets=[normal[0],normal[1],{...normal[2],notes:"Drop set: redução de carga na série complementar."},{...normal[2],type:"complementar",weightKg:round(base*.75),reps:"10",notes:"Redução de carga após série efetiva."}];
      if(special==="restpause")sets=[{...normal[0],reps:"12"},{...normal[1],reps:"12"},{...normal[2],reps:"12"}];
      if(compound)sets=[{...normal[0],type:"preparatoria",weightKg:round(base*.5),reps:"12",rir:5,rpe:5,notes:"Aquecimento específico sem fadiga."},...sets];
      return {id:egProUid("ex"),catalogId:cid,name:c.name,muscle:c.muscle,secondaryMuscles:c.secondaryMuscles||[],equipment:c.equipment,block:"principal",movement:c.movement,unilateral:false,...egProExerciseSemantics(c),method:special||"piramide_cresc",...(special==="restpause"?{segmentPlan:"6+4+2",segmentRestSec:20}:{}),restSec:rest,cadence:"3-0-2-0",rir:2,rpe:8,guidance:egProDemoGuidance(c),notes:"Priorize técnica e registre o esforço.",sets};
    })}));
    const prog={id:egProUid("prog"),demoDataset:EG_DEMO_TAG,demoOwner:p.id,name:p.split+" · "+p.name+" (Demonstrativo)",split:p.split,category:"Hipertrofia",frequency:p.week.length,weeks:6,archived:false,isTemplate:false,notes:note,days:structuredClone(days),version:1,createdAt:start+"T12:00:00.000Z",updatedAt:now};
    const pres={id:egProUid("presc"),demoDataset:EG_DEMO_TAG,studentId:p.id,studentNameSnapshot:p.name,name:p.split+" · "+p.name+" (Demonstrativo)",sourceProgramId:prog.id,sourceProgramName:prog.name,sourceProgramVersion:1,appliedAt:start+"T12:00:00.000Z",startDate:start,reviewDate:egProDemoDate(end,14),active:true,version:1,versions:[],days,createdAt:start+"T12:00:00.000Z",updatedAt:now};
    const meta=egProNormalizeStudentMeta({studentId:p.id,fullName:p.name,preferredName:p.name,birthDate:birth.toISOString().slice(0,10),sex:p.sex,bodyweightKg:p.kg,heightCm:p.cm,startDate:start,primaryGoal:"Hipertrofia",secondaryGoals:p.goal,experience:p.level,frequencyTarget:p.week.length,sessionMinutes:65+pi*5,availableEquipment:"Academia completa: barras, halteres, máquinas e polias.",trainingPreferences:p.split+" · "+p.week.map(d=>["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"][d]).join(", ")+" às "+p.time,quickNotes:note,restrictions:student.restrictions,reviewDate:pres.reviewDate,status:"ativo",statusChangedAt:now,demoDataset:EG_DEMO_TAG,weightHistory:[{date:start,weightKg:round(p.kg-.4),note:"Início demonstrativo"},{date:end,weightKg:p.kg,note:"Revisão demonstrativa"}]},student);
    stores.student_meta.push(meta);stores.programs.push(prog);stores.prescriptions.push(pres);
    let index=0,doneCount=0;
    for(let d=0;d<30;d++){
      const date=egProDemoDate(start,d);
      if(!p.week.includes(new Date(date+"T12:00:00Z").getUTCDay()))continue;
      const idx=index++,di=doneCount%days.length,day=days[di],miss=p.miss.includes(idx);
      const agenda={id:egProUid("ag"),demoDataset:EG_DEMO_TAG,studentId:p.id,studentName:p.name,date,time:p.time,title:day.name,status:miss?"missed":"completed",recurring:false,seriesId:null,editHistory:[],createdAt:date+"T"+p.time+":00.000Z",updatedAt:date+"T"+p.time+":00.000Z"};
      stores.agenda.push(agenda);
      if(miss)continue;
      // Reagendamento mantém compromisso anterior cancelado/justificado e novo realizado.
      if(pi>0&&[2,9].includes(idx))stores.agenda.push({...agenda,id:egProUid("ag"),time:"07:00",title:day.name+" · horário original",status:idx===2?"canceled":"justified",note:"Horário original substituído pelo atendimento realizado."});
      doneCount++;
      const week=Math.floor(d/7),partial=pi>0&&idx===7;
      const exercises=day.exercises.map((ex,ei)=>{
        const sets=ex.sets.map((st,si)=>{
          const completed=!(partial&&ei===6&&si===ex.sets.length-1);
          const warm=["preparatoria","aquecimento"].includes(st.type);
          const stride=st.weightKg>=80?5:st.weightKg>=30?2.5:st.weightKg>=12?1:.5;
          const progression=Math.max(0,Math.floor((week+((ei+di)%3))/2)-(idx%7===5?1:0));
          const gain=warm?0:stride*progression;
          const plan=egProSegmentPlan(ex,st);
          const repetitions=Number(st.reps)+(warm||plan?0:((idx+ei*2+si)%11===0?-1:(idx+ei+si)%9===0?1:0));
          const edit={reps:String(Math.max(1,repetitions)),weightKg:round(st.weightKg+gain),rir:warm?5:Math.min(3,Math.max(1,Number(st.rir)+(idx%5===3?1:0))),rpe:warm?5:Math.min(9,Math.max(7,Number(st.rpe)-(idx%5===3?1:0))),...(plan?.valid?{segmentReps:plan.reps}: {})};
          return {...egProExecutionSet(ex,st,edit,completed),setIndex:si+1,prescribed:structuredClone(st)};
        });
        return {exerciseId:ex.id,catalogId:ex.catalogId,originalCatalogId:ex.catalogId,executedCatalogId:ex.catalogId,block:ex.block,equipment:ex.equipment,unilateral:false,...egProExerciseSemantics(ex),movement:ex.movement,originalName:ex.name,executedName:ex.name,substituted:false,muscle:ex.muscle,secondaryMuscles:ex.secondaryMuscles,method:ex.method,sets};
      });
      const all=exercises.flatMap(e=>e.sets).filter(s=>s.done),work=all.filter(s=>!["aquecimento","preparatoria"].includes(s.type));
      const durationSec=(52+pi*7+(idx*3+di)%13-(partial?8:0))*60,startedAt=date+"T"+p.time+":00.000Z",finishedAt=new Date(Date.parse(startedAt)+durationSec*1000).toISOString();
      const session={id:egProUid("sess"),demoDataset:EG_DEMO_TAG,studentId:p.id,prescriptionId:pres.id,prescriptionVersion:1,prescriptionName:pres.name,appointmentId:agenda.id,studentMode:true,dayIdx:di,dayLabel:day.name,status:"completed",date,startedAt,finishedAt,durationSec,unit:"kg",totalSetsDone:all.length,totalWorkingSets:work.length,totalVolumeKg:round(work.reduce((sum,s)=>sum+s.volumeKg,0)),totalVolumeAllKg:round(all.reduce((sum,s)=>sum+s.volumeKg,0)),totalCardioDurationSec:0,totalCardioDistanceKm:0,exercises,immutableSnapshot:true,notes:partial?"Sessão demonstrativa parcial: última série omitida.":"Sessão demonstrativa; cargas e repetições variaram conforme técnica e esforço.",updatedAt:finishedAt};
      agenda.sessionId=session.id;agenda.updatedAt=finishedAt;stores.sessions.push(session);
    }
  }
  const extras=egPerfDemoExtras(stores,EG_DEMO_PROFILES.map(p=>p.id));for(const [name,records] of Object.entries(extras))stores[name].push(...records);
  return {rows,stores};
}
async function egProDemoBackup(dataset=null){
  if(!dataset){
    const full=JSON.parse(await egProExportBackup()),ids=new Set(EG_DEMO_PROFILES.filter(p=>full.legacy.rows.some(r=>r.student.id===p.id)&&egProIsDemoStudent(p.id,full.stores.student_meta.find(m=>m.id===p.id))).map(p=>p.id));
    if(ids.size===EG_DEMO_PROFILES.length){
      dataset={rows:full.legacy.rows.filter(r=>ids.has(r.student.id)),stores:Object.fromEntries(EG_PRO_STORES.map(s=>[s,full.stores[s].filter(r=>ids.has(r.studentId)||(s==="programs"&&r.demoDataset===EG_DEMO_TAG&&ids.has(r.demoOwner)))]))};
      // Não exportar customizações de outros alunos. Se houve edição com dados externos,
      // a cópia demonstrativa padrão permanece um conjunto autocontido.
      if(dataset.stores.prescriptions.some(p=>p.sourceProgramId&&!dataset.stores.programs.some(r=>r.id===p.sourceProgramId))||dataset.rows.some(r=>r.training.state!==null))dataset=null;
    }
    if(!dataset)dataset=egProGenerateDemoDataset();
  }
  const body={schema:"evolugym-pro-v2",schemaVersion:"2.3",drafts:{active:null,prescriptions:[]},catalogFavorites:[],revision:k,exportedAt:new Date().toISOString(),moduleProfile:{mode:"professional",enabled:EG_PRO_NAV_MODULES.map(m=>m.id)},settings:U6(structuredClone(K6)),counts:Object.fromEntries(EG_PRO_STORES.map(s=>[s,dataset.stores[s].length])),stores:dataset.stores,legacy:{rowsCount:dataset.rows.length,mediaCount:0,rows:dataset.rows,library:{version:1,custom:[],favorites:[]},media:[]}};
  const text=JSON.stringify({...body,checksum:await egProSha256(JSON.stringify(body))},null,2);
  await egProPreviewBackup(text);return text;
}
/** A inclusão/remoção usa a mesma validação, trava e diário da restauração.
 * A transação altera somente as chaves selecionadas; a recuperação usa snapshot íntegro. */
async function egProChangeDemos(remove=false){
  return egProWithRestoreLock(async()=>{
    const original=JSON.parse(await egProExportBackup()),existing=new Map(original.legacy.rows.map(r=>[r.student.id,r]));
    const meta=new Map(original.stores.student_meta.map(r=>[r.id,r]));
    const present=EG_DEMO_PROFILES.filter(p=>existing.has(p.id)&&egProIsDemoStudent(p.id,meta.get(p.id)));
    if(EG_DEMO_PROFILES.some(p=>existing.has(p.id)&&!egProIsDemoStudent(p.id,meta.get(p.id))))throw Error("Identificador reservado ocupado por cadastro não demonstrativo; nenhum dado alterado.");
    const selected=new Set((remove?present:EG_DEMO_PROFILES.filter(p=>!existing.has(p.id))).map(p=>p.id));
    if(remove&&!selected.size)return {changed:0};
    const extras=remove?{}:egPerfDemoExtras(original.stores,present.map(p=>p.id));
    const enriched=Object.values(extras).reduce((n,rows)=>n+rows.length,0);
    if(!selected.size&&!enriched)return {changed:0};
    if(remove&&(selected.has(original.drafts.active?.studentId)||original.drafts.prescriptions.some(d=>selected.has(d.studentId))))throw Error("Finalize ou descarte os rascunhos dos alunos demonstrativos antes de remover.");
    const refs=new Set(original.stores.prescriptions.filter(p=>!selected.has(p.studentId)).map(p=>p.sourceProgramId));
    const data=remove?null:egProGenerateDemoDataset(),addRows=remove?[]:data.rows.filter(r=>selected.has(r.student.id));
    const deleteIds={},add={};
    for(const s of EG_PRO_STORES){
      deleteIds[s]=remove?original.stores[s].filter(r=>selected.has(r.studentId)||(s==="programs"&&r.demoDataset===EG_DEMO_TAG&&selected.has(r.demoOwner)&&!refs.has(r.id))).map(r=>r.id):[];
      add[s]=remove?[]:[...data.stores[s].filter(r=>selected.has(r.studentId)||(s==="programs"&&selected.has(r.demoOwner))),...(extras[s]||[])];
      if(add[s].some(r=>original.stores[s].some(x=>x.id===r.id)))throw Error("Colisão de identidade: nenhum dado alterado.");
    }
    const next={...original,stores:Object.fromEntries(EG_PRO_STORES.map(s=>[s,[...original.stores[s].filter(r=>!deleteIds[s].includes(r.id)),...add[s]]])),legacy:{...original.legacy,rows:[...original.legacy.rows.filter(r=>!remove||!selected.has(r.student.id)),...addRows]}};
    next.legacy.rowsCount=next.legacy.rows.length;next.counts=Object.fromEntries(EG_PRO_STORES.map(s=>[s,next.stores[s].length]));delete next.checksum;
    await egProPreviewBackup({...next,checksum:await egProSha256(JSON.stringify(next))});
    const journal={id:"pending",kind:"restore-v1",snapshot:original.stores,prevLegacy:original.legacy,prevLibrary:gv(),prevFavoritesRaw:localStorage.getItem(EG_PRO_CATALOG_FAVS_KEY),prevModuleProfileRaw:localStorage.getItem(EG_PRO_PROFILE_KEY),prevSettings:W6(),prevDraftsRaw:egProRawDraftSnapshot()};
    await egProTx(EG_PRO_RESTORE_JOURNAL,"readwrite",st=>st.add(journal));
    try{
      const db=await egProOpenDB();
      await new Promise((resolve,reject)=>{const tx=db.transaction(EG_PRO_STORES,"readwrite");for(const s of EG_PRO_STORES){const st=tx.objectStore(s);for(const id of deleteIds[s])st.delete(id);for(const r of add[s])st.add(r);}tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error||Error("Transação demonstrativa abortada."));};});
      await iCe(e5,["students","training"],"readwrite",(tx,done)=>{const st=tx.objectStore("students"),tr=tx.objectStore("training");if(remove)for(const id of selected){st.delete(id);tr.delete(id);}else for(const r of addRows){st.add(r.student);tr.add(r.training);}done(true);});
      await egProClearRestoreJournal();egProNotifySync("all","demo-change");
      return {changed:selected.size,enriched};
    }catch(e){await egProRecoverRestoreJournal();throw e;}
  });
}

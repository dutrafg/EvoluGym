"""Fixture específica R240: usa o gerador real como ponto de partida, sem dados reais."""
import json,pathlib,sys,re,subprocess
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(sys.argv[1]).resolve();out=root/'evidence/fixture-r240';out.mkdir(exist_ok=True,parents=True);base=(root/'candidate/output/R240-CANDIDATA.html').as_uri()
checks=[];errors=[];pdfs=[]
def ck(name,ok,obs=None):
 checks.append({'id':name,'status':'PASS' if ok else 'FAIL','observed':obs});print(name,ok,str(obs)[:180],flush=True)
 if not ok:raise AssertionError((name,obs))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);c=b.new_context(viewport={'width':390,'height':844},locale='pt-BR',accept_downloads=True);p=c.new_page();p.set_default_timeout(20000);p.on('dialog',lambda x:x.accept());p.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):p.goto(base+'#'+r);p.wait_for_selector('.eg-pro-app');p.wait_for_timeout(200)
 def btn(n):return p.get_by_role('button',name=n,exact=True)
 def db():return p.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def native(name,filename):
  btn(name).click();dl=p.get_by_role('button',name='Baixar PDF',exact=True);expect(dl).to_be_visible()
  with p.expect_download(timeout=30000) as d:dl.click()
  f=out/filename;d.value.save_as(f)
  p.get_by_role('button',name='Fechar',exact=True).last.click()
  return f
 def valid_pdf(f,student,others):
  text=subprocess.check_output(['pdftotext',str(f),'-'],text=True);pages=int(re.search(r'Pages:\s+(\d+)',subprocess.check_output(['pdfinfo',str(f)],text=True)).group(1))
  ok=f.read_bytes().startswith(b'%PDF-') and student in text and all(n not in text for n in others) and pages>=1 and all(x.strip() for x in text.split('\f')[:-1])
  pdfs.append({'file':f.name,'pages':pages,'bytes':f.stat().st_size,'student':student,'status':'PASS' if ok else 'FAIL'});ck('PDF '+f.name,ok,{'pages':pages,'bytes':f.stat().st_size})
 try:
  route('/settings');btn('Carregar alunos demonstrativos').click();expect(p.get_by_text(re.compile('3 alunos demonstrativos carregados'))).to_be_visible(timeout=30000)
  fixture=p.evaluate("""async()=>{
    const d=JSON.parse(await __EG_PRO__.exportBackup()),s=d.stores,students=d.legacy.rows.map(r=>r.student);
    const gab=students.find(x=>x.name==='Gabriel Martins'),mar=students.find(x=>x.name==='Mariana Oliveira'),raf=students.find(x=>x.name==='Rafael Almeida');
    const names={[gab.id]:'Gabriel Martins',[mar.id]:'Mariana Oliveira',[raf.id]:'Rafael Souza'};
    const goals={[gab.id]:'Hipertrofia',[mar.id]:'Condicionamento',[raf.id]:'Força e performance'};
    const uid=prefix=>prefix+'_'+crypto.randomUUID(),round=v=>Math.round(v*100)/100;
    for(const stu of students){stu.name=names[stu.id];stu.goals=goals[stu.id];const meta=s.student_meta.find(m=>m.id===stu.id);meta.fullName=stu.name;meta.preferredName=stu.name;meta.primaryGoal=goals[stu.id];if(stu.id===raf.id){meta.bodyweightKg=92;meta.heightCm=180;const bd=new Date(meta.birthDate+'T12:00:00Z');bd.setUTCFullYear(bd.getUTCFullYear()-6);meta.birthDate=bd.toISOString().slice(0,10);meta.weightHistory=(meta.weightHistory||[]).map(w=>({...w,weightKg:92}));}}
    const sizeBy={[gab.id]:7,[mar.id]:6,[raf.id]:8};
    for(const stu of students){
      const p=s.prescriptions.find(p=>p.studentId===stu.id),prog=s.programs.find(p=>p.id===s.prescriptions.find(q=>q.studentId===stu.id).sourceProgramId);
      const orig=structuredClone(p.days),rename=stu.id===raf.id?['Treino A · Upper','Treino B · Lower','Treino C · Full Body','Treino D · Upper complementar','Treino E · Lower complementar']:null;
      if(stu.id===mar.id){prog.split='ABCD';p.days=p.days.map((d,i)=>({...d,name:'Treino '+String.fromCharCode(65+i)+' · '+d.name.replace(/^Treino [A-Z] · /,''),exercises:d.exercises.slice(0,6)}));}
      if(stu.id===raf.id){
        prog.split='Upper/Lower/Full Body + complementares';
        const combinations=[[0,1,3],[2,4],[0,2,1,4],[3,1,0],[4,2]];
        p.days=p.days.map((day,i)=>{const picks=[],seen=new Set();for(const j of combinations[i])for(const ex of orig[j].exercises.slice(0,i===2?2:4))if(!seen.has(ex.catalogId)&&picks.length<8){seen.add(ex.catalogId);picks.push({...structuredClone(ex),id:uid('ex')});}return {...day,name:rename[i],exercises:picks};});
      }
      if(stu.id!==gab.id){prog.name=prog.split+' · '+stu.name+' (QA fictício)';p.name=prog.name; p.sourceProgramName=prog.name;p.studentNameSnapshot=stu.name;
       prog.days=p.days.map(day=>({...structuredClone(day),id:uid('day'),exercises:day.exercises.map(ex=>({...structuredClone(ex),id:uid('ex')}))}));
       for(const cy of s.cycles.filter(c=>c.studentId===stu.id)){cy.programName=prog.name;cy.name='Ciclo QA fictício · '+stu.name;}
       const ss=s.sessions.filter(x=>x.studentId===stu.id).sort((a,b)=>a.date.localeCompare(b.date));
       for(const [ix,session] of ss.entries()){
        const day=p.days[session.dayIdx],old=session.exercises;session.prescriptionName=p.name;session.dayLabel=day.name;
        if(stu.id===mar.id){const ids=new Set(day.exercises.map(e=>e.id));session.exercises=old.filter(e=>ids.has(e.exerciseId));}
        else session.exercises=day.exercises.map((ex,ei)=>({exerciseId:ex.id,catalogId:ex.catalogId,originalCatalogId:ex.catalogId,executedCatalogId:ex.catalogId,originalName:ex.name,executedName:ex.name,block:ex.block,muscle:ex.muscle,secondaryMuscles:ex.secondaryMuscles||[],equipment:ex.equipment,unilateral:!!ex.unilateral,assisted:!!ex.assisted,isometric:!!ex.isometric,bodyweight:!!ex.bodyweight,movement:ex.movement,method:ex.method,sets:ex.sets.map((st,si)=>{
         const reps=Number(String(st.reps||10).split(/[-–]/)[0]),base=Number(st.weightKg||0),w=round(base+(st.type==='preparatoria'?0:Math.floor(ix/5)*2.5+(ei%3===0&&ix%4===2?2.5:0))),left=ex.unilateral?round(Number(st.weightLeftKg??w)):null,right=ex.unilateral?round(Number(st.weightRightKg??w)):null;
         return {...st,setIndex:si+1,done:true,reps:String(reps),weightKg:ex.unilateral?round((left+right)/2):w,...(ex.unilateral?{weightLeftKg:left,weightRightKg:right}:{}),volumeKg:ex.assisted||ex.isometric?0:round((ex.unilateral?left+right:w)*reps),prescribed:structuredClone(st)};
        })}));
        const done=session.exercises.flatMap(e=>e.sets).filter(st=>st.done),work=done.filter(st=>!['aquecimento','preparatoria'].includes(st.type));
        session.totalSetsDone=done.length;session.totalWorkingSets=work.length;session.totalVolumeAllKg=round(done.reduce((a,b)=>a+Number(b.volumeKg||0),0));session.totalVolumeKg=round(work.reduce((a,b)=>a+Number(b.volumeKg||0),0));session.plannedStrengthVolumeKg=__EG_PRO__.analyzePrescription({name:p.name,days:[day]}).strengthVolumeKg;
        const ap=s.agenda.find(a=>a.id===session.appointmentId);if(ap)ap.title=day.name;
       }
      }
      for(const r of s.agenda.filter(a=>a.studentId===stu.id))r.studentName=stu.name;
      for(const r of s.checkins.filter(a=>a.studentId===stu.id))r.studentName=stu.name;
    }
    delete d.checksum;d.checksum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(d))))).map(x=>x.toString(16).padStart(2,'0')).join('');
    await __EG_PRO__.previewBackup(JSON.stringify(d));await __EG_PRO__.importBackup(JSON.stringify(d));return d;
  }""")
  (out/'backup-demonstrativo-r240.json').write_text(json.dumps(fixture,ensure_ascii=False,indent=2))
  d=db();students=[x['student'] for x in d['legacy']['rows']];names=[s['name'] for s in students]
  for i,stu in enumerate(students):
   pres=next(p for p in d['stores']['prescriptions'] if p['studentId']==stu['id']);expected=7 if stu['name']=='Gabriel Martins' else 6 if stu['name']=='Mariana Oliveira' else 8
   ss=[x for x in d['stores']['sessions'] if x['studentId']==stu['id']];dates=sorted(x['date'] for x in ss)
   ck('fichas/histórico '+stu['name'],all(len(day['exercises'])==expected for day in pres['days']) and all(len(x['exercises'])==expected for x in ss),{'divisions':len(pres['days']),'exercises':[len(day['exercises']) for day in pres['days']],'sessions':len(ss),'dateRange':[dates[0],dates[-1]]})
   others=[n for n in names if n!=stu['name']]
   route('/alunos/'+stu['id']);p.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Treinos',exact=True).click();p.get_by_label('Subseções de Treinos').get_by_role('tab',name=re.compile('Fichas')).click()
   p.get_by_role('button',name='Compartilhar ficha de treino',exact=True).first.click();dl=btn('Baixar PDF');expect(dl).to_be_visible()
   with p.expect_download(timeout=30000) as download:dl.click()
   file=out/(str(i+1)+'-ficha.pdf');download.value.save_as(file);valid_pdf(file,stu['name'],others);btn('Fechar').last.click()
   route('/evolucao?student='+stu['id'])
   with p.expect_popup(timeout=30000) as pop:btn('PDF Evolução').click()
   tab=pop.value;tab.wait_for_load_state();file=out/(str(i+1)+'-evolucao.pdf');tab.pdf(path=str(file),format='A4',print_background=True);tab.close();valid_pdf(file,stu['name'],others)
   file=native('PDF Aderência',str(i+1)+'-aderencia.pdf');valid_pdf(file,stu['name'],others)
   p.get_by_text('Exportar dados (CSV / PDF histórico)',exact=True).click();file=native('PDF Histórico',str(i+1)+'-historico.pdf');valid_pdf(file,stu['name'],others)
  ck('sem erros de página',not errors,errors)
 except Exception as e:checks.append({'id':'exception','status':'FAIL','observed':str(e)});print('FAIL',e,flush=True);p.screenshot(path=str(out/'erro.png'))
 finally:(out/'results.json').write_text(json.dumps({'checks':checks,'pdfs':pdfs,'errors':errors},ensure_ascii=False,indent=2));b.close()

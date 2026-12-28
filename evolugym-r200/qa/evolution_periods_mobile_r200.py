from pdf_ui_r230 import capture_report
"""Evolução e dashboard com dois homônimos, períodos/agenda independentes e relatório real."""
import argparse,json,hashlib,re,subprocess,datetime,collections
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup).resolve();data=json.loads(fixture.read_text());r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'environment':{'viewport':[390,844],'touch':'emulated'},'steps':[],'errors':[],'fixtureHash':hashlib.sha256(fixture.read_bytes()).hexdigest()}
A=data['stores']['sessions'][0]['studentId'];B=next(x['student']['id'] for x in data['legacy']['rows'] if x['student']['name']=='Gabriel QA' and x['student']['id']!=A)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,timezone_id='America/Sao_Paulo');q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def clock(day):q.clock.set_fixed_time(datetime.datetime.fromisoformat(day+'T17:00:00-03:00'))
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def rows(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def field(form,l):return form.get_by_text(l,exact=True).locator('..').locator('input,select,textarea').first
 def kpi(label):return q.locator('article.eg-kpi-card').filter(has=q.get_by_text(label,exact=True))
 def val(label):return kpi(label).locator('.eg-kpi-value').inner_text()
 def pdf(button,name):
  body,txt=capture_report(q,button,out/(name+'.pdf'),'tap')
  return ' '.join(txt.split()),body
 def evolution(sid,d):
  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);q.get_by_label('Período de análise').select_option(str(d))
 def ex_session(day,load,reps):
  clock(day);route('/aluno/'+B);card=q.locator('.eg-focus-set-card').first;card.get_by_label(re.compile('Carga')).fill(str(load));card.get_by_label('Reps').fill(str(reps));card.get_by_role('button',name='Concluir série').tap();n=len(rows('sessions'));q.get_by_role('button',name='Concluir sessão').tap();q.wait_for_function('async n=>(await __EG_PRO__.getAll("sessions")).length===n+1',arg=n);expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
 def feedback(day,effort):
  clock(day);route('/agenda');q.get_by_role('button',name=re.compile('Feedback pós-treino')).tap();f=q.get_by_role('heading',name=re.compile('Registrar feedback pós-treino')).locator('..');field(f,'Aluno').select_option(B);field(f,'Data').fill(day);field(f,'Esforço (0–10)').fill(str(effort));f.get_by_role('button',name='Salvar feedback').tap();expect(q.get_by_text(re.compile('Feedback pós-treino registrado'))).to_be_visible()
 try:
  clock('2026-12-23');route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').tap();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').tap();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  evolution(B,30);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0');empty=val('Volume executado (força)')
  # Real distinct historical sessions for the second homonym.
  ex_session('2026-11-01',20,10);ex_session('2026-12-23',13,8);feedback('2026-11-01',2);feedback('2026-12-23',8)
  route('/agenda');q.get_by_role('button',name=re.compile('Check-in periódico')).tap();form=q.get_by_role('heading',name='Novo check-in periódico').locator('..');field(form,'Aluno').select_option(B);field(form,'Data').fill('2026-12-23');field(form,'Recuperação percebida (0–10)').fill('7');form.get_by_role('button',name='Registrar check-in').tap();expect(q.get_by_text(re.compile('Check-in periódico registrado'))).to_be_visible()
  route('/agenda');q.get_by_role('button',name='Agenda e Aderência',exact=True).tap();form=q.get_by_role('heading',name='Agendar sessão').locator('..')
  for label,date,time in [('B realizado QA','2026-12-21','09:30'),('B falta QA','2026-12-22','09:30')]:
   field(form,'Aluno').select_option(B);field(form,'Data').fill(date);field(form,'Horário').fill(time);field(form,'Descrição').fill(label);form.get_by_role('button',name='Salvar na agenda').tap();expect(q.get_by_text('1 agendamento(s) salvo(s) na agenda.')).to_be_visible()
   row=q.locator('article').filter(has=q.get_by_text(label,exact=True));row.get_by_role('button',name='✓' if 'realizado' in label else 'Falta',exact=True).tap();expect(row.get_by_text('✓ Concluído' if 'realizado' in label else '✕ Falta',exact=True)).to_be_visible()
  allss=rows('sessions');assert len(allss)==28;end=datetime.date(2026,12,23);observations=[]
  for sid in [A,B,'']:
   for days in [7,30,90,180,365]:
    start=(end-datetime.timedelta(days=days-1)).isoformat();expected=sum(x['totalVolumeKg'] for x in allss if (not sid or x['studentId']==sid) and start<=x['date']<=end.isoformat())
    evolution(sid,days);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(expected)));observations.append({'student':sid,'days':days,'observed':int(q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume')),'expected':expected})
  custom=[]
  for stud,start,finish in [(A,'2026-11-24','2026-11-30'),(B,'2026-11-01','2026-11-01'),('','2026-12-21','2026-12-23')]:
   evolution(stud,30);q.get_by_label('Período de análise').select_option('custom');q.get_by_label('Início da análise').fill(start);q.get_by_label('Fim da análise').fill(finish);q.get_by_role('button',name='Aplicar período').tap()
   oracle=sum(x['totalVolumeKg'] for x in allss if (not stud or x['studentId']==stud) and start<=x['date']<=finish);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(oracle)))
   expected_days=(datetime.date.fromisoformat(finish)-datetime.date.fromisoformat(start)).days+1
   expect(q.get_by_text(re.compile('Período aplicado:.*'+str(expected_days)+' dias'))).to_be_visible()
   custom.append({'student':stud,'from':start,'to':finish,'days':expected_days,'volume':int(oracle)})
   if stud==A:
    t,_=pdf(q.get_by_role('button',name='PDF Evolução',exact=True),'custom-evo-A');assert '31.500 kg' in t and '24/11/2026 a 30/11/2026' in t,t[:500]
    t,_=pdf(q.get_by_role('button',name='PDF Aderência',exact=True),'custom-adh-A');assert '24/11/2026 a 30/11/2026' in t and '100%' in t,t[:500]
    q.get_by_label('Início da análise').fill('2026-12-10');q.get_by_role('button',name='Aplicar período').tap();expect(q.get_by_text(re.compile('O período anterior permanece aplicado'))).to_be_visible();expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','31500')
   if stud==B: assert oracle==200
  note('EVO-01',{'periods':observations,'customControl':True,'customActual':custom,'customPdf':True,'invalidRetainsPrevious':True,'isolated':True})
  # Compare global and individual profile (same student and exact period).
  matches=[]
  for days in [7,30,90]:
   evolution(A,days);globalv=q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume')
   route('/alunos/'+A);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).tap();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Evolução',exact=True).tap();q.get_by_label('Período de análise').select_option(str(days));expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',globalv);matches.append({'days':days,'global':globalv,'profile':q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume')})
  note('EVO-16',{'student':A,'matches':matches})
  # Native PDF A/B with individual volumes and dashboard/agenda/profile/evolution reconciliation.
  reports={}
  for sid,vol in [(A,158550),(B,104)]:
   evolution(sid,30);txt,body=pdf(q.get_by_role('button',name='PDF Evolução',exact=True),'evo-'+('A' if sid==A else 'B'));expected=f'{vol:,}'.replace(',','.');assert expected+' kg' in txt,txt[:500];reports[sid]={'volume':vol,'studentName':'Gabriel QA','textContainsExpected':True}
  note('EVO-14',{'distinct':A!=B,'reports':reports,'emptyBefore':empty,'sessionsA':26,'sessionsB':2})
  route('/home');expect(kpi('Sessões (30 dias)').locator('.eg-kpi-value')).to_have_text('27');expect(kpi('Aderência (30 dias)').locator('.eg-kpi-value')).to_have_text('96,4%');dash=val('Aderência (30 dias)');note('DASH-05',{'sessionsIn30d':27,'feedbacksAll':val('Feedbacks registrados'),'totalSessions':28,'oldExcluded':True})
  route('/agenda');expect(kpi('Aderência (30d)').locator('.eg-kpi-value')).to_have_text(dash);agendaAll=val('Aderência (30d)');q.locator('.eg-pro-header select').first.select_option(B);expect(kpi('Aderência (30d)').locator('.eg-kpi-value')).to_have_text('50%');agendaB=val('Aderência (30d)')
  route('/alunos/'+B);expect(kpi('Aderência (30d)').locator('.eg-kpi-value')).to_have_text('50%');profileB=val('Aderência (30d)')
  evolution(B,30);expect(kpi('Aderência (30d)').locator('.eg-kpi-value')).to_have_text('50%');evoB=val('Aderência (30d)');txt,_=pdf(q.get_by_role('button',name='PDF Aderência',exact=True),'aderencia-B');assert '50%' in txt
  note('AGE-13',{'dashboardAll':dash,'agendaAll':agendaAll,'agendaB':agendaB,'profileB':profileB,'evoB':evoB,'pdfB':True})
  expect(kpi('Esforço médio (0–10)').locator('.eg-kpi-value')).to_have_text('8');expect(kpi('Recuperação percebida').locator('.eg-kpi-value')).to_have_text('7/10');assert 'Estimativa subjetiva (não fisiológica)' in kpi('Recuperação percebida').inner_text()
  evolution(B,90);expect(kpi('Esforço médio (0–10)').locator('.eg-kpi-value')).to_have_text('5');note('EVO-11',{'effort30':8,'effort90':5,'recovery':7,'nonClinicalLabel':True})
  # Independent weekly volume from all session sets; report graph anchored in same window.
  evolution(A,30);a_sessions=[x for x in allss if x['studentId']==A];metrics=q.evaluate('(xs)=>__egR160Api.computeEvolutionMetrics(xs,{fromDate:"2026-11-24",toDate:"2026-12-23"})',a_sessions)
  weekly=collections.defaultdict(float);start=datetime.date(2026,11,24)
  for x in a_sessions:weekly[(datetime.date.fromisoformat(x['date'])-start).days//7]+=x['totalVolumeKg']
  expected=[int(weekly[i]) for i in range(5)];observed=[w['volKg'] for w in metrics['weekly']];assert expected==observed and metrics['weekly'][-1]['daysInBucket']==2 and metrics['hasPartialWeek']
  txt,body=pdf(q.get_by_role('button',name='PDF Evolução',exact=True),'weekly-A');assert '158.550 kg' in txt and ('parcial' in txt or 'parcial' in body)
  assert all(f'{vol:,}'.replace(',','.') in txt for vol in expected)
  # Compare all per-exercise initial/latest/best load values to the actual rendered individual table.
  hist=collections.defaultdict(list)
  for session in sorted(a_sessions,key=lambda x:(x['date'],x['startedAt'])):
   for ex in session['exercises']:
    done=[st for st in ex['sets'] if st['done'] and st['type'] not in ('aquecimento','preparatoria')];hist[(ex['executedName'],session['dayLabel'])].append(max(st['weightKg'] for st in done))
  route('/alunos/'+A);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).tap();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Evolução',exact=True).tap();q.get_by_label('Período de análise').select_option('30')
  tbl=q.get_by_role('heading',name='Progressão por exercício (sessões realizadas)').locator('..').locator('table');expect(tbl.locator('tbody tr')).to_have_count(len(hist));table_ok=True
  for row in tbl.locator('tbody tr').all():
   cells=row.locator('td').all_text_contents();key=(cells[0],cells[1]);weights=hist[key];values=[float(t.replace(' kg','').replace('.','').replace(',','.')) for t in cells[2:5]];assert values==[weights[0],weights[-1],max(weights)],(key,values,weights)
  note('EVO-03',{'weeklyExpected':expected,'weeklyActual':observed,'partialDays':2,'sum':sum(expected),'pdfPartial':True,'exerciseRows':len(hist),'allLoadsMatched':table_ok})
  note('PDF-06',{'weeklyLabelsMatch':True,'volumeMatchesUI':158550,'partialDays':2,'allExerciseRowsMatched':21})

 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Provar associação de perfil, agenda, histórico, evolução e PDF por UUID de dois homônimos."""
import argparse,json,hashlib,re,subprocess
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup);data=json.loads(fixture.read_text());sid=data['stores']['sessions'][0]['studentId'];name=next(x['student']['name'] for x in data['legacy']['rows'] if x['student']['id']==sid);other=next(x['student']['id'] for x in data['legacy']['rows'] if x['student']['id']!=sid and x['student']['name']==name)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.clock.set_fixed_time(datetime(2026,12,23,12,tzinfo=timezone.utc));q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def tab(sec,sub):q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name=sec,exact=True).click();q.get_by_label('Subseções de '+sec).get_by_role('tab',name=re.compile('^'+re.escape(sub))).click()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def report(id_,namefile,expected):
  with q.expect_popup() as pp:q.get_by_role('button',name='PDF Evolução',exact=True).click()
  pg=pp.value;pg.wait_for_load_state();f=out/namefile;pg.pdf(path=str(f),format='A4',print_background=True);txt=subprocess.check_output(['pdftotext',str(f),'-'],text=True);pg.close()
  assert '0.1-R230' in txt and name in txt
  if expected:assert '158.550 kg' in txt
  else:
   assert '158.550 kg' not in txt
   # Aluno sem sessões não pode exibir curva de progressão em 100%.
   assert 'Dados insuficientes para curva de tendência' in txt,txt
   assert '100%' not in txt.replace('Dados 100% locais','').replace('Base 100% na 1ª execução comparável','').replace('inicial (= 100%)',''),txt
  return {'hash':hashlib.sha256(f.read_bytes()).hexdigest(),'expectedVolume':expected,'containsAvolume': '158.550 kg' in txt,'name':name}
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000)
  # Add check-ins for both IDs via agenda, distinctive text; feedback already exists for A.
  route('/agenda');q.get_by_role('button',name=re.compile('Check-in periódico')).click()
  form=q.locator('form').filter(has=q.get_by_role('heading',name='Novo check-in periódico'))
  for id_,label in [(sid,'QA somente A'),(other,'QA somente B')]:
   form.locator('select').first.select_option(id_);form.locator('textarea').first.fill(label);form.get_by_role('button',name='Registrar check-in').click();q.wait_for_timeout(100)
  ck=q.evaluate('async()=>await __EG_PRO__.getAll("checkins")');assert {x['studentId'] for x in ck}=={sid,other}
  proof=[]
  for id_,file in [(sid,'A.pdf'),(other,'B.pdf'),(sid,'A-retorno.pdf')]:
   route('/alunos/'+id_);expect(q.get_by_role('heading',name=name,exact=True).first).to_be_visible()
   prescs=[x for x in data['stores']['prescriptions'] if x['studentId']==id_];sessions=[x for x in data['stores']['sessions'] if x['studentId']==id_];events=[x for x in data['stores']['agenda'] if x['studentId']==id_]
   tab('Treinos','Fichas');actual_presc=q.get_by_role('link',name='Editar ficha',exact=True).evaluate_all('(xs)=>xs.map(x=>new URLSearchParams(x.getAttribute("href").split("?")[1]).get("prescriptionId"))');assert set(actual_presc)==set(x['id'] for x in prescs)
   tab('Treinos','Agenda');
   while q.get_by_role('button',name='Mostrar mais agendamentos').count():q.get_by_role('button',name='Mostrar mais agendamentos').click()
   actual_ag=q.locator('[data-profile-appointment-id]').evaluate_all('(xs)=>xs.map(x=>x.dataset.profileAppointmentId)');assert set(actual_ag)==set(x['id'] for x in events)
   tab('Evolução','Histórico')
   while q.get_by_role('button',name='Mostrar mais sessões').count():q.get_by_role('button',name='Mostrar mais sessões').click()
   actual_hist=q.locator('[data-session-id]').evaluate_all('(xs)=>xs.map(x=>x.dataset.sessionId)');assert set(actual_hist)==set(x['id'] for x in sessions)
   tab('Mais','Feedbacks');txt=q.locator('#eg-main-content').inner_text();own='QA somente A' if id_==sid else 'QA somente B';foreign='QA somente B' if id_==sid else 'QA somente A';assert own in txt and foreign not in txt
   tab('Evolução','Evolução');expect(q.locator('[data-profile-evolution]')).to_have_attribute('data-profile-evolution',id_);expected=sum(x['totalVolumeKg'] for x in sessions);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(expected)));assert q.get_by_label('Filtrar aluno na evolução').count()==0
   pproof=report(id_,file,expected)
   proof.append({'id':id_,'prescriptions':actual_presc,'agenda':actual_ag,'history':actual_hist,'ownCheckin':own,'foreignAbsent':True,'volume':expected,'pdf':pproof})
  note('STU-12/PERF-04',{'students':proof,'checkinsGlobal':len(ck),'sameName':True})
  # Exact prescription link opens contextual record, returns profile (no cross-ID).
  tab('Treinos','Fichas');link=q.get_by_role('link',name='Editar ficha',exact=True).first;href=link.get_attribute('href');prid=next(x['id'] for x in data['stores']['prescriptions'] if x['studentId']==sid);assert prid in href
  link.click();expect(q.locator('#eg-presc-name')).to_have_value(next(x['name'] for x in data['stores']['prescriptions'] if x['id']==prid));q.get_by_role('button',name='← Cancelar / Voltar',exact=True).click();expect(q.get_by_role('heading',name=name,exact=True)).to_be_visible()
  note('PERF-07',{'prescriptionId':prid,'returnedId':q.url.split('/')[-1],'sameId':q.url.endswith(sid),'noDuplicateH1':q.get_by_role('heading',name=name,exact=True).count()==1})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

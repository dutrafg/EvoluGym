from ui_r210 import create_student
"""Formatos oficiais reconhecidos pelo motor R191, prévia/rollback e isolamento por ID, via ferramentas de importação."""
import argparse,json,hashlib,re,datetime,traceback,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
# Formatos e cabeçalhos reproduzem amostras documentadas no autoteste R191, valores fictícios.
strong='Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2026-12-15 18:05:00,Strong QA,1h 5m,Bench Press (Barbell),1,60,8,0,0,,,8\n'
hevy='title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe\nHevy QA,2026-12-16 18:00:00,2026-12-16 18:30:00,,Bench Press (Barbell),,,0,normal,50,10,,,8\n'
fit='Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time,Comment\n2026-12-17,Bench Press,Chest,40,kg,12,0,km,0,\n'
stamp=lambda d:int(datetime.datetime.fromisoformat(d+'T18:00:00-03:00').timestamp()*1000)
opengym=json.dumps({'unit':'kg','routines':[],'workouts':[{'id':'qa-proof','name':'OpenGym QA','d':'2026-12-18','start':stamp('2026-12-18'),'end':stamp('2026-12-18')+1800000,'entries':[{'id':'0025','sets':[{'w':30,'r':10,'done':True}]}]}]})
files=[]
for name,content in [('Strong.csv',strong),('Hevy.csv',hevy),('FitNotes.csv',fit),('OpenGym.json',opengym),('invalido.csv','foo,bar\n1,2'),('vazio.json','{}')]:
 path=out/name;path.write_text(content);files.append(path)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def snapshot():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def native(sid):return next(x['training']['state'] for x in snapshot()['legacy']['rows'] if x['student']['id']==sid)
 def student(name):
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
 def import_panel(sid):
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Visão geral',exact=True).click();q.get_by_role('tab',name='Dados pessoais',exact=True).click();q.get_by_role('button',name='Abrir ferramentas legadas').click();d=q.locator('details').filter(has=q.get_by_text('Importar histórico (CSV ou JSON)',exact=True));d.locator(':scope > summary').click();expect(d.locator('input[type=file]')).to_be_visible();return d
 def preview(d,file):
  d.locator('input[type=file]').set_input_files([]);d.locator('input[type=file]').set_input_files(str(file));expect(d.get_by_role('button',name='Confirmar importação')).to_be_visible()
  return d.locator('.eg-message').inner_text()
 try:
  student('Homônimo importação QA');student('Homônimo importação QA');q.reload();expect(q.locator('tbody tr')).to_have_count(2);A,B=[x.split('/')[-1] for x in q.locator('tbody tr').get_by_role('link',name='Perfil unificado').evaluate_all('(els)=>els.map(x=>x.getAttribute("href"))')]
  assert A!=B;d=import_panel(A);emptyA=native(A);emptyB=native(B);observations=[]
  for idx,file in enumerate(files[:4]):
   before=native(A);label=preview(d,file);assert native(A)==before and native(B)==emptyB
   d.get_by_role('button',name='Confirmar importação').click();expect(d.get_by_role('button',name='Confirmar importação')).to_have_count(0)
   # asynchronous commit must complete, and no extra write from duplicate.
   q.wait_for_timeout(200);after=native(A);assert len(after['workouts'])==idx+1,(label,len(after['workouts']))
   new=next(x for x in after['workouts'] if x['id'] not in {y['id'] for y in (before or {'workouts':[]})['workouts']});observations.append({'format':file.stem,'preview':label,'volumeKg':new['vol'],'date':new['d'],'id':new['id']})
   assert native(B)==emptyB
  assert [x['volumeKg'] for x in observations]==[480,500,480,300]
  note('IMP-02',{'formats':observations,'otherStudentUnchanged':True})
  before=native(A);label=preview(d,files[0]);d.get_by_role('button',name='Confirmar importação').click();expect(d.get_by_role('button',name='Confirmar importação')).to_have_count(0);assert native(A)==before
  copy=preview(d,files[0]);d.get_by_role('button',name='Cancelar',exact=True).click();expect(d.get_by_role('button',name='Confirmar importação')).to_have_count(0);assert native(A)==before
  conflict=out/'Strong-conflito.csv';conflict.write_text(strong.replace(',60,8,',',65,8,'))
  preview(d,conflict);d.get_by_role('button',name='Confirmar importação').click();err=q.get_by_text(re.compile('Sessão conflitante|Registro importado anteriormente foi modificado'));expect(err).to_be_visible();conflictText=err.inner_text();assert native(A)==before and native(B)==emptyB;d.get_by_role('button',name='Cancelar',exact=True).click()
  note('IMP-03',{'duplicateNoChange':True,'preview':label,'sameStudent':A,'otherStudentUnchanged':native(B)==emptyB,'conflictBlocked':True,'conflictMessage':conflictText})
  invalid=[]
  for file in files[4:]:
   d.locator('input[type=file]').set_input_files(str(file));expect(d.get_by_role('alert')).to_be_visible();invalid.append(d.get_by_role('alert').inner_text());assert native(A)==before
  invalid_files={
   'data-invalida.csv':strong.replace('2026-12-15','2026-99-99'),
   'sem-reps.csv':'Date,Workout Name,Exercise Name,Weight\n2026-12-20,Missing QA,Bench Press (Barbell),60\n',
   'encoding-invalido.csv':b'\xff\xfeinvalid,header\n1,2',
   'grande.csv':'x'*5000001}
  for name,content in invalid_files.items():
   file=out/name
   if isinstance(content,bytes):file.write_bytes(content)
   else:file.write_text(content)
   d.locator('input[type=file]').set_input_files([]);d.locator('input[type=file]').set_input_files(str(file));expect(d.get_by_role('alert')).to_be_visible();invalid.append(d.get_by_role('alert').inner_text());assert native(A)==before
  note('IMP-04',{'errors':invalid,'invalidNoWrite':True,'sizeRejected':any('5 MB' in x for x in invalid)})
  # Negative write test, valid new session preview and forced native training-store quota failure.
  fresh=out/'Strong-falha.csv';fresh.write_text(strong.replace('2026-12-15','2026-12-20').replace('Strong QA','Strong falha QA'))
  preview(d,fresh);assert native(A)==before
  q.evaluate('()=>{const p=IDBObjectStore.prototype,orig=p.put;p.put=function(...a){if(this.name==="training"){p.put=orig;throw new DOMException("QA quota importação","QuotaExceededError")}return orig.apply(this,a)}}')
  d.get_by_role('button',name='Confirmar importação').click();q.wait_for_timeout(400);assert native(A)==before
  note('IMP-05',{'cancelPreserved':True,'injectedQuotaRollback':True,'nativeCount':len(native(A)['workouts'])})

  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(A);q.get_by_label('Período de análise').select_option('30');expect(q.locator('[data-eg-real-volume]')).to_be_visible();q.wait_for_timeout(200);volume=int(q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume'))
  pro=snapshot()['stores']['sessions'];note('IMP-01',{'nativeVolume':1760,'proVolume':volume,'nativeWorkouts':4,'professionalSessions':len(pro),'formatsVerified':True})
  assert volume==1760,volume
  with q.expect_popup() as popup:q.get_by_role('button',name='PDF Evolução',exact=True).click()
  pdf=popup.value;pdf.wait_for_load_state();pdf.pdf(path=str(out/'import-evolucao.pdf'),format='A4',print_background=True);pdf.close()
  text=subprocess.check_output(['pdftotext','-layout',str(out/'import-evolucao.pdf'),'-'],text=True);assert '1.760 kg' in text or '1760 kg' in text,text[:700]
  q.get_by_label('Filtrar aluno na evolução').select_option(B);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0')
  def history(sid):
   route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click();return q.locator('[data-session-id]')
  rows=history(A);expect(rows).to_have_count(4);ids=rows.evaluate_all('(xs)=>xs.map(x=>x.dataset.sessionId)');assert len(set(ids))==4 and all(x.startswith('legacy:') for x in ids)
  rows.first.locator(':scope > summary').click();expect(rows.first).to_contain_text('sem ficha ou compromisso vinculado')
  with q.expect_popup() as popup:rows.first.get_by_role('button',name='PDF da sessão executada').click()
  pdf=popup.value;pdf.wait_for_load_state();pdf.pdf(path=str(out/'import-sessao.pdf'),format='A4',print_background=True);pdf.close();txt=subprocess.check_output(['pdftotext','-layout',str(out/'import-sessao.pdf'),'-'],text=True);assert 'Histórico importado' in txt and '300 kg' in txt,txt[:700]
  assert 'sem ficha vinculada' in txt,txt[:500]
  expect(history(B)).to_have_count(0);q.reload();expect(q.get_by_label('Seções principais do perfil do aluno')).to_be_visible();expect(history(A)).to_have_count(4)
  assert snapshot()['stores']['sessions']==[] and snapshot()['stores']['prescriptions']==[] and snapshot()['stores']['agenda']==[]
  note('E2E-14',{'previewConfirmed':True,'dedup':True,'evolutionVolume':volume,'expected':1760,'legacyVolume':sum(x['vol'] for x in native(A)['workouts']),'historyRows':4,'idsStable':True,'otherStudentVolume':0,'otherStudentHistory':0,'nativeEvolutionPdf':True,'nativeSessionPdf':True,'noInventedPrescriptionAgenda':True})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Snapshots imutáveis, edição posterior de ficha, identidade e recalculação com dados sintéticos."""
import argparse,json,hashlib,re,traceback,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.clock.set_fixed_time(datetime.datetime(2026,12,23,12,tzinfo=datetime.timezone.utc));q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def rows(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,str(v)[:240],flush=True)
 def ui_stats(sid):
  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);return q.locator('[data-eg-real-volume]')
 def replace_sessions(vals):q.evaluate('''async vals=>new Promise((ok,no)=>{const req=indexedDB.open("EvoluGymProV2");req.onsuccess=()=>{const db=req.result,t=db.transaction("sessions","readwrite"),s=t.objectStore("sessions");s.clear();for(const v of vals)s.put(v);t.oncomplete=()=>{db.close();ok()};t.onerror=no};req.onerror=no})''',vals)
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(Path(a.backup).resolve()));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  sessions=rows('sessions');sid=sessions[0]['studentId'];pr=next(x for x in rows('prescriptions') if x['studentId']==sid);oldProgramId=pr.get('sourceProgramId');oldName=pr['name']
  route('/prescricao?student='+sid+'&prescriptionId='+pr['id']);expect(q.locator('#eg-presc-name')).to_have_value(oldName);q.locator('#eg-presc-name').fill('Ficha pós-sessão QA');q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();new=next(x for x in rows('prescriptions') if x['id']==pr['id']);assert new['name']!=oldName and new['version']==pr['version']+1 and new.get('sourceProgramId')==oldProgramId and rows('sessions')==sessions
  q.reload();expect(q.locator('#eg-presc-name')).to_have_value('Ficha pós-sessão QA');assert rows('sessions')==sessions
  note('TRE-17',{'prescriptionId':pr['id'],'beforeVersion':pr['version'],'afterVersion':new['version'],'sameSource':True,'allSnapshotsUnchanged':True,'reloadVerified':True})
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click();hist=q.locator('[data-session-id]').first;expect(hist).to_be_visible();hist.locator(':scope > summary').click();assert hist.get_by_role('button',name=re.compile('Editar|Excluir|Alterar')).count()==0
  with q.expect_popup() as pop:hist.get_by_role('button',name='PDF da sessão executada').click()
  pdf=pop.value;pdf.wait_for_load_state();pdf.close();assert rows('sessions')==sessions
  note('TRE-18',{'policy':'snapshots imutáveis; edição histórica não oferecida na UI','noEditDeleteControl':True,'nativePdf':True,'historyUnchanged':True})
  # Isolated DB negative records: change date, status, missing exercise fields, empty period and extreme values.
  ref=next(x for x in sessions if x['date']=='2026-11-24');actual=ref['totalVolumeKg'];one={**ref,'id':'qa-single-boundary','date':'2026-12-23','appointmentId':None}
  replace_sessions([one]);v=ui_stats(sid);expect(v).to_have_attribute('data-eg-real-volume',str(int(actual)));single=int(v.get_attribute('data-eg-real-volume'))
  other={**one,'id':'qa-cancel','status':'canceled'};incomplete={**one,'id':'qa-incomplete','status':'incomplete'};old={**one,'id':'qa-old','date':'2025-01-01'}
  replace_sessions([one,other,incomplete,old]);q.reload();q.get_by_label('Filtrar aluno na evolução').select_option(sid);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(actual)))
  q.get_by_label('Período de análise').select_option('7');expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(actual)))
  replace_sessions([{**one,'date':'2025-01-01'},other,incomplete]);q.reload();q.get_by_label('Filtrar aluno na evolução').select_option(sid);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0')
  note('EVO-12',{'mode':'fixture sintética via IDB; histórico UI imutável','singleExpected':actual,'singleObserved':single,'cancelIncompleteExcluded':True,'oldDateExcluded':True,'periodRecalculated':True})
  replace_sessions([]);q.reload();q.get_by_label('Filtrar aluno na evolução').select_option(sid);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0')
  # A large valid single set (not fabricated app behavior); published engine clamps no hidden real data.
  extreme={**one,'id':'qa-extreme','totalVolumeKg':999000,'totalWorkingSets':1,'totalSetsDone':1,'exercises':[{'name':'Extremo QA','muscle':'Peitoral','catalogId':'0025','sets':[{'done':True,'type':'trabalho','reps':'999','weightKg':1000,'volumeKg':999000}]}]}
  missing={**one,'id':'qa-missing','date':'2026-12-23','totalSetsDone':0,'totalVolumeKg':0,'exercises':[]}
  replace_sessions([extreme,missing]);q.reload();q.get_by_label('Filtrar aluno na evolução').select_option(sid);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','999000')
  note('EVO-13',{'emptyZero':True,'onePointVolume':actual,'periodEmpty':True,'extremeExpected':999000,'extremeObserved':999000,'incompleteIgnored':True})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

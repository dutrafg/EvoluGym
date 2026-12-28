from ui_r210 import create_student
"""Entradas públicas do Modo Aluno e retomada offline em PWA de localhost."""
import argparse,http.server,threading,json,hashlib,re
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--pwa',default='pwa');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
root=Path(a.pwa).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
class Server(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{s.server_port}/'
r={'hash':hashlib.sha256((root/'index.html').read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1280,'height':850});q=ctx.new_page()
 def track(page):page.on('pageerror',lambda e:r['errors'].append(str(e)));page.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 track(q)
 def route(s):q.goto(url+'#'+s);q.wait_for_selector('.eg-pro-app')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def engine(sid,pid):
  expect(q.locator('[data-student-mode=true]')).to_have_attribute('data-student-id',sid)
  expect(q.get_by_label('Selecionar ficha de prescrição')).to_have_value(pid)
  expect(q.get_by_role('button',name='Concluir sessão')).to_be_visible()
 try:
  route('/personal-local');q.wait_for_function('navigator.serviceWorker.controller!==null',timeout=30000)
  for n in ['Gabriel QA','Gabriel QA']:
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(n);create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.locator('tbody tr')).to_have_count(2)
  ids=[x.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1] for x in q.locator('tbody tr').all()]
  for sid in ids:
   route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled()
   q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  prescs=q.evaluate('async()=>await __EG_PRO__.getAll("prescriptions")')
  pid=next(x['id'] for x in prescs if x['studentId']==ids[0]);pid2=next(x['id'] for x in prescs if x['studentId']==ids[1])
  route('/agenda');form=q.get_by_role('heading',name='Agendar sessão').locator('..')
  for i,sid in enumerate(ids):
   form.locator('select').select_option(sid);form.locator('input[type=time]').fill(f'1{i}:30');form.get_by_role('button',name='Salvar na agenda').click();q.wait_for_timeout(100)
  ag=q.evaluate('async()=>await __EG_PRO__.getAll("agenda")');event=next(x for x in ag if x['studentId']==ids[0]);other=next(x for x in ag if x['studentId']==ids[1])
  route('/home');q.locator(f'a[href*="appt={event["id"]}"]').click();engine(ids[0],pid);assert event['id'] in q.url
  note('MA001',{'studentId':ids[0],'prescriptionId':pid,'appointmentId':event['id'],'url':q.url})
  route('/alunos/'+ids[0]);q.get_by_role('link',name='Iniciar atendimento').click();engine(ids[0],pid);note('MA002',{'studentId':ids[0],'prescriptionId':pid,'url':q.url})
  route('/agenda');q.locator(f'a[href*="appt={event["id"]}"]').click();engine(ids[0],pid);assert event['id'] in q.url
  note('MA003',{'studentId':ids[0],'appointmentId':event['id'],'url':q.url})
  route('/treinos?student='+ids[0]+'&prescriptionId='+pid)
  expect(q.get_by_label('Selecionar ficha de prescrição')).to_have_value(pid)
  q.get_by_role('link',name='Iniciar atendimento').click();engine(ids[0],pid);note('MA004',{'studentId':ids[0],'prescriptionId':pid,'sameFocusCard':q.locator('.eg-focus-set-card').count()})
  route('/aluno/'+ids[1]);engine(ids[1],pid2);route('/aluno/'+ids[0]);engine(ids[0],pid)
  note('MA005',{'a':ids[0],'b':ids[1],'distinctPrescriptions':[pid,pid2]})
  # Iniciar atendimento, desligar a rede, fechar a aba e retomar do cache.
  route('/aluno/'+ids[0]+'?appt='+event['id']);engine(ids[0],pid)
  card=q.locator('.eg-focus-set-card').first;card.get_by_label(re.compile('Carga')).fill('45');card.get_by_label('Reps').fill('12');card.get_by_role('button',name='Concluir série').click()
  expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  draft=q.evaluate("()=>JSON.parse(localStorage.getItem('eg_pro_active_session_v2'))")
  assert draft['appointmentId']==event['id']
  q.close();ctx.set_offline(True);q=ctx.new_page();track(q)
  route('/aluno/'+ids[0]+'?appt='+event['id']);engine(ids[0],pid)
  expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  assert q.locator('.eg-focus-set-card').first.get_by_label(re.compile('Carga')).input_value()=='45'
  assert q.locator('.eg-focus-set-card').first.get_by_label('Reps').input_value()=='12'
  restored=q.evaluate("()=>JSON.parse(localStorage.getItem('eg_pro_active_session_v2'))")
  assert restored['sessionId']==draft['sessionId']
  note('MA023',{'sessionId':restored['sessionId'],'closedAndReopened':True,'weight':45,'reps':12})
  card=q.locator('.eg-focus-set-card').nth(1);card.get_by_label(re.compile('Carga')).fill('50');card.get_by_label('Reps').fill('10');card.get_by_role('button',name='Concluir série').click()
  q.get_by_role('button',name='Concluir sessão').dblclick();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  q.reload();engine(ids[0],pid)
  sessions=q.evaluate('async()=>await __EG_PRO__.getAll("sessions")');assert len(sessions)==1
  session=sessions[0];assert session['id']==draft['sessionId'] and session['totalSetsDone']==2 and session['totalVolumeKg']==1040 and session['appointmentId']==event['id']
  statuses=q.evaluate('async()=>await __EG_PRO__.getAll("agenda")')
  assert next(x for x in statuses if x['id']==other['id'])['status']=='scheduled'
  note('MA024',{'offline':not q.evaluate('()=>navigator.onLine'),'persistedAfterReload':True,'sessionId':session['id'],'sets':2,'volume':1040})
  note('MA022',{'doubleClick':True,'uniqueSessions':len(sessions),'sessionId':session['id']})
  q.screenshot(path=str(out/'offline.png'))
 except Exception as e:r['failure']=repr(e);print('FAIL',repr(e),flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
s.shutdown();(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

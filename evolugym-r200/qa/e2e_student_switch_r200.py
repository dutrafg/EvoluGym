from ui_r210 import create_student
"""Dois homônimos: editor, voltar, deep link e atendimento ativo não misturam dados."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900})
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def draft():return q.evaluate('()=>JSON.parse(localStorage.getItem("eg_pro_active_session_v2"))')
 try:
  route('/personal-local')
  for _ in range(2):
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Gabriel Troca QA');create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  A,B=[x.split('/')[-1] for x in q.locator('tbody tr').get_by_role('link',name='Perfil unificado').evaluate_all('(xs)=>xs.map(x=>x.getAttribute("href"))')];assert A!=B
  for sid,name in [(A,'Ficha A QA'),(B,'Ficha B QA')]:
   route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill(name);q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  pA,pB=[next(x for x in db('prescriptions') if x['studentId']==s) for s in [A,B]]
  route('/prescricao?student='+A+'&prescriptionId='+pA['id']);expect(q.locator('#eg-presc-name')).to_have_value(pA['name']);q.locator('#eg-presc-name').fill('Rascunho A não salvo')
  q.get_by_role('button',name='← Cancelar / Voltar',exact=True).click();q.get_by_role('button',name='Descartar e sair').click();assert next(x for x in db('prescriptions') if x['id']==pA['id'])==pA
  route('/prescricao?student='+B+'&prescriptionId='+pA['id']);expect(q.get_by_text(re.compile('ficha.*não pertence|ficha.*não encontrada|ficha.*não disponível',re.I))).to_be_visible()
  assert db('prescriptions')==sorted([pA,pB],key=lambda x:x['id']) or all(next(x for x in db('prescriptions') if x['id']==p['id'])==p for p in [pA,pB])
  route('/aluno/'+A);c=q.locator('.eg-focus-set-card').first;expect(c).to_be_visible();c.get_by_label(re.compile('Carga')).fill('25');c.get_by_label('Reps').fill('9');c.get_by_role('button',name='Concluir série').click();expect(c.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();d=draft()
  route('/aluno/'+B);expect(q.get_by_role('heading',name='Outro atendimento em andamento')).to_be_visible();assert q.locator('.eg-focus-set-card').count()==0 and draft()['sessionId']==d['sessionId']
  q.get_by_role('link',name='Retomar atendimento anterior').click();expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();assert draft()['studentId']==A
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();s=db('sessions');assert len(s)==1 and s[0]['studentId']==A and s[0]['totalVolumeKg']==225
  route('/aluno/'+B);expect(q.locator('.eg-focus-set-card').first).to_be_visible();assert not q.get_by_role('heading',name='Outro atendimento em andamento').count();assert len([v for v in db('sessions') if v['studentId']==B])==0
  r['steps'].append({'step':'E2E-12','observed':{'students':[A,B],'draftDiscardedOnlyA':True,'wrongDeepLinkRejected':True,'BBlockedWhileAActive':True,'returnedToA':True,'sessionStudent':s[0]['studentId'],'volume':225,'BNoHistory':True,'BAvailableAfterACompleted':True}})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Regressões complementares: ações visíveis, vocabulário, isolamento feedback/check-in e vazio."""
import json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
app=Path('EvoluGym-R215-CANDIDATA.html').resolve();out=Path('output/r210-remaining');out.mkdir(exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'checks':{},'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)))
 def route(s):q.goto(app.as_uri()+'#/'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 try:
  route('home');link=q.get_by_role('link',name='Ver alunos',exact=True);expect(link).to_be_visible();link.click();expect(q.get_by_role('heading',name='Alunos',exact=True)).to_be_visible()
  q.get_by_role('button',name='Cadastrar primeiro aluno').click();expect(q.locator('#eg-new-stu-name')).to_be_visible();r['checks']['UX210-15']={'navigationLabel':'Ver alunos','destination':q.url.split('#')[-1]};r['checks']['UX210-17']={'emptyCTAOpened':True};q.screenshot(path=str(out/'empty-cta.png'))
  for i in range(2):
   if not q.locator('#eg-new-stu-name').is_visible():q.get_by_role('button',name='+ Novo aluno').click()
   q.locator('#eg-new-stu-name').fill('João QA' if i==0 else 'JOAO QA')
   if i:q.once('dialog',lambda d:d.accept())
   q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  expect(q.locator('tbody tr')).to_have_count(2)
  route('agenda');q.get_by_role('button',name=re.compile('Feedback pós-treino')).click();sel=q.get_by_label('Aluno do feedback');expect(sel).to_have_value('');q.get_by_role('button',name='Salvar feedback').click();expect(q.get_by_role('status')).to_have_text('Selecione um aluno.');assert db('feedbacks')==[]
  ids=sel.locator('option').evaluate_all('(xs)=>xs.map(x=>x.value).filter(Boolean)');sel.select_option(ids[1]);q.get_by_role('button',name='Salvar feedback').click();expect(q.get_by_text(re.compile('Feedback pós-treino registrado'))).to_be_visible();assert db('feedbacks')[0]['studentId']==ids[1]
  q.get_by_role('button',name=re.compile('Check-in periódico')).click();sel=q.get_by_label('Aluno do check-in');expect(sel).to_have_value('');q.get_by_role('button',name='Registrar check-in').click();expect(q.get_by_role('status')).to_have_text('Selecione um aluno.');assert not db('checkins');sel.select_option(ids[0]);q.get_by_role('button',name='Registrar check-in').click();expect(q.get_by_text(re.compile('Check-in periódico registrado'))).to_be_visible();assert db('checkins')[0]['studentId']==ids[0]
  r['checks']['UX210-05-extra']={'feedbackStudentId':ids[1],'checkinStudentId':ids[0],'blankRejectedBoth':True,'isolated':ids[0]!=ids[1]}
  route('prescricao');header=q.locator('.eg-pro-header .eg-pro-actions').first;expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_visible();assert header.get_by_role('button',name='PDF A4').count()==0
  header.get_by_text('Mais ações',exact=True).click();expect(header.get_by_role('button',name='PDF A4')).to_be_visible();expect(header.get_by_role('button',name='Salvar nova versão')).to_be_visible();r['checks']['UX210-10']={'collapsedSecondary':True,'expandedPDFVersion':True}
  q.set_viewport_size({'width':390,'height':844});nav=q.get_by_role('navigation',name='Navegação inferior móvel');expect(nav).to_be_visible();labels=nav.locator('.eg-pro-bottom-item').all_text_contents();assert labels==['Início','Alunos','Prescrição','Treinamento','Mais'];r['checks']['UX210-13']=labels
  route('settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();t=q.locator('body').inner_text();assert 'SHA-256' not in t;route('treinos');t=q.locator('body').inner_text();assert 'Timestamps' not in t and 'Motor único de execução multidia' not in t;r['checks']['UX210-16']={'settingsNoSHA':True,'trainingNoTechnicalTerms':True}
  # Base real de teste iniciada vazia; gerador sintético não cadastrou nenhum aluno automaticamente.
  route('personal-local');expect(q.locator('tbody tr')).to_have_count(2);assert 'Gabriel' not in q.locator('#eg-main-content').inner_text();r['checks']['UX210-18']={'onlyTwoUserCreated':True,'noSyntheticUI':True}
  assert not r['errors']
 except Exception as e:r['failure']=str(e) or repr(e);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps(r,ensure_ascii=False));raise SystemExit(2 if 'failure' in r else 0)

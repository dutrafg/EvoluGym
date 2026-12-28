from pdf_ui_r230 import capture_report
from ui_r210 import create_student
"""Cenário integrado incremental por interface, sem popular bancos por APIs."""
import argparse, hashlib, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
result={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':1360,'height':900},accept_downloads=True);q=ctx.new_page()
 q.on('pageerror',lambda e:result['errors'].append(str(e)));q.on('console',lambda m:result['errors'].append(m.text) if m.type=='error' else None)
 def route(s):
  q.goto(app.as_uri()+'#'+s);q.wait_for_selector('.eg-pro-app')
 def db(store):
  return q.evaluate('async (store)=>await new Promise((ok,ng)=>{let r=indexedDB.open("EvoluGymProV2");r.onsuccess=()=>{let d=r.result;let t=d.transaction(store).objectStore(store).getAll();t.onsuccess=()=>{ok(t.result);d.close()};t.onerror=ng};r.onerror=ng})',store)
 def note(step,observed):
  result['steps'].append({'step':step,'observed':observed});print(step,observed,flush=True)
 def field(label):
  return q.get_by_text(label,exact=True).locator('..').locator('input')
 try:
  route('/personal-local')
  for name in ['Gabriel QA','Gabriel QA','Ângela QA']:
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);q.locator('#eg-new-stu-goal').fill('Hipertrofia');create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.locator('tbody tr')).to_have_count(3)
  ids=[row.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1] for row in q.locator('tbody tr').filter(has_text='Gabriel QA').all()];assert len(set(ids))==2;note('IDs homônimos',ids)
  route('/alunos/'+ids[0]);expect(q.get_by_role('heading',name='Gabriel QA')).to_be_visible();q.get_by_text('Experiência',exact=True).locator('..').locator('select').select_option('iniciante');field('Frequência planejada (x/sem)').fill('6');q.get_by_role('button',name='Salvar contexto do aluno').click();expect(q.get_by_text('Metadados do perfil salvos com segurança.')).to_be_visible()
  route('/programas');expect(q.get_by_role('heading',name='Divisão ABC Clássica')).to_be_visible()
  # Duplicação de modelo, edição de uma cópia de QA.
  q.get_by_role('button',name='Duplicar',exact=True).first.click();expect(q.get_by_role('heading',name='Divisão ABC Clássica (cópia)')).to_be_visible()
  card=q.get_by_role('heading',name='Divisão ABC Clássica (cópia)').locator('..').locator('..')
  card.get_by_role('button',name='Editar',exact=True).click();expect(q.get_by_role('heading',name=re.compile('Editar programa:'))).to_be_visible()
  field('Nome do programa').fill('Gabriel ABC QA')
  field('Frequência semanal').fill('6')
  # Modelos podem ter dias sem exercícios: selecionar sete entradas distintas por dia, via catálogo público.
  expected_ids=[]
  for i,group in enumerate(['Peitoral','Costas','Quadríceps']):
   # Dia existente do modelo ABC, por ordem.
   days=q.get_by_role('button',name=re.compile(r'\(\d+\)$')).filter(has_not_text=re.compile('Biblioteca|Ciclos'))
   # Usar texto dos botões no editor, excluindo demais botões.
   editor=q.get_by_role('heading',name=re.compile('Editar programa:')).locator('..').locator('..').locator('..')
   daybuttons=editor.get_by_role('button',name=re.compile(r'Treino.*\(\d+\)'))
   if daybuttons.count()<3:
    note('editor buttons',editor.get_by_role('button').all_text_contents());raise AssertionError('dias ABC não localizados')
   daybuttons.nth(i).click()
   picker=q.locator('[data-eg-catalog-picker="programas"]')
   picker.locator('select').first.select_option(group)
   items=picker.locator('[data-catalog-id]');expect(items.first).to_be_visible()
   choice=items.evaluate_all('(els)=>els.slice(0,7).map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
   assert len(choice)==7,choice
   for x in choice:picker.locator('[data-catalog-id="'+x['id']+'"]').get_by_role('button',name='Adicionar '+x['name'],exact=True).click()
   expected_ids.append([x['id'] for x in choice]);note('seleção dia '+str(i),choice)
  q.get_by_role('button',name='Salvar programa').click();expect(q.get_by_role('heading',name='Gabriel ABC QA')).to_be_visible()
  prog=next(x for x in db('programs') if x['name']=='Gabriel ABC QA');actual=[[e['catalogId'] for e in d['exercises']] for d in prog['days']];assert actual==expected_ids,(actual,expected_ids);assert prog['frequency']==6;note('programa persisted',{'id':prog['id'],'counts':[len(x) for x in actual],'frequency':prog['frequency']})
  card=q.get_by_role('heading',name='Gabriel ABC QA').locator('..').locator('..')
  for sid in ids:
   card.get_by_role('button',name='Aplicar a aluno').click();q.locator('.eg-pro-drawer-backdrop select').select_option(sid);q.get_by_role('button',name='Confirmar aplicação individualizada').click();expect(q.locator('.eg-pro-drawer-backdrop')).to_have_count(0)
  prescs=db('prescriptions');assert len(prescs)==2 and set(x['studentId'] for x in prescs)==set(ids);assert len(set(x['id'] for x in prescs))==2;note('association persisted',[(x['id'],x['studentId'],[len(d['exercises']) for d in x['days']]) for x in prescs])
  route('/alunos/'+ids[0]);q.get_by_role('link',name='Iniciar atendimento').click();expect(q.get_by_text('Atendimento Presencial',exact=True)).to_be_visible();expect(q.get_by_role('button',name='Concluir sessão')).to_be_visible()
  q.screenshot(path=str(out/'atendimento.png'));note('UI atendimento',q.locator('body').inner_text()[:1700])
  q.get_by_role('button',name='Concluir sessão').click();q.wait_for_timeout(450)
  sessions=db('sessions');note('controle conclusão sem séries',{'count':len(sessions),'sets':[x.get('totalSetsDone') for x in sessions]})
  assert not sessions,'Sessão fantasma concluída sem nenhuma série'
  route('/agenda');expect(q.get_by_role('heading',name='Agendar sessão')).to_be_visible()
  for idx,sid in enumerate(ids):
   form=q.get_by_role('heading',name='Agendar sessão').locator('..')
   form.locator('select').select_option(sid);form.locator('input[type=time]').fill(f'1{idx}:30')
   form.get_by_role('button',name='Salvar na agenda').click()
   q.wait_for_timeout(250)
  ag=db('agenda');assert len(ag)==2,ag
  event=next(x for x in ag if x['studentId']==ids[0]);other=next(x for x in ag if x['studentId']==ids[1])
  link=q.locator(f'a[href*="appt={event["id"]}"]');expect(link).to_be_visible();link.click()
  expect(q.get_by_text('Atendimento Presencial',exact=True)).to_be_visible()
  cards=q.locator('.eg-focus-set-card');expect(cards).to_have_count(4,timeout=15000)
  assert 'preparatória' in cards.first.inner_text().lower(), cards.first.inner_text()
  assert all('trabalho' in cards.nth(i).inner_text().lower() for i in (1,2,3))
  card=cards.first
  card.get_by_label(re.compile('Carga')).fill('20')
  card.get_by_label('Reps').fill('10')
  card.get_by_role('button',name='Concluir série').click()
  expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  q.get_by_role('button',name='Pausar sessão').click()
  expect(q.get_by_role('button',name='Retomar sessão')).to_be_visible()
  q.get_by_role('button',name='Retomar sessão').click();expect(q.get_by_role('button',name='Pausar sessão')).to_be_visible()
  q.reload();expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  assert q.locator('.eg-focus-set-card').first.get_by_label(re.compile('Carga')).input_value()=='20'
  assert q.locator('.eg-focus-set-card').first.get_by_label('Reps').input_value()=='10'
  expect(q.get_by_role('button',name='Pausar sessão')).to_be_visible();note('reload sessão real',{'load':20,'reps':10,'setDone':True,'setType':'preparatoria','appointmentId':event['id']})
  for i in [1,2,3]:
   card=q.locator('.eg-focus-set-card').nth(i)
   card.get_by_label(re.compile('Carga')).fill('45');card.get_by_label('Reps').fill(str([12,10,8][i-1]))
   card.get_by_role('button',name='Concluir série').click()
  q.get_by_role('button',name='Concluir sessão').click()
  expect(q.get_by_text(re.compile('concluída e salva como snapshot imutável'))).to_be_visible()
  q.wait_for_timeout(300);sessions=db('sessions');assert len(sessions)==1,sessions
  ss=sessions[0];assert ss['studentId']==ids[0] and ss['totalSetsDone']==4 and ss['totalWorkingSets']==3 and ss['totalVolumeKg']==45*30 and ss['totalVolumeAllKg']==1550, {'studentMatch':ss['studentId']==ids[0],'sets':ss['totalSetsDone'],'volumeKg':ss['totalVolumeKg'],'executed':[(x.get('weightKg'),x.get('reps'),x.get('done')) for ex in ss.get('exercises',[]) for x in ex.get('sets',[])]}
  assert ss['appointmentId']==event['id']
  ag=db('agenda');assert next(x for x in ag if x['id']==event['id'])['status']=='completed'
  assert next(x for x in ag if x['id']==other['id'])['status']=='scheduled'
  note('execução e agenda reconciliadas',{'sessionId':ss['id'],'volumeKg':ss['totalVolumeKg'],'series':ss['totalWorkingSets'],'allSeries':ss['totalSetsDone'],'volumeAllKg':ss['totalVolumeAllKg'],'studentId':ss['studentId'],'otherAppointmentStatus':'scheduled'})
  q.reload();expect(q.get_by_text(re.compile('Sessões concluídas recentes'))).to_be_visible();assert len(db('sessions'))==1
  route('/evolucao');expect(q.get_by_role('heading',name='Evolução e Estatísticas')).to_be_visible()
  q.get_by_label('Filtrar aluno na evolução').select_option(ids[0])
  q.wait_for_timeout(250)
  for kind,button in [('evolucao','PDF Evolução'),('aderencia','PDF Aderência')]:
   text,pdftext=capture_report(q,q.get_by_role('button',name=button,exact=True),out/(kind+'.pdf'),'click')
   assert 'Gabriel QA' in text and 'Gabriel QA' in pdftext,text[:700]
   note('PDF nativo '+kind,text[:700])
  # Create feedback and a custom exercise in the SAME application context.
  route('/agenda');q.get_by_role('button',name=re.compile('Feedback pós-treino')).click();fb=q.get_by_role('heading',name=re.compile('Registrar feedback pós-treino')).locator('..');fb.locator('select').first.select_option(ids[0]);fb.locator('textarea').fill('Feedback integrado QA');fb.get_by_role('button',name='Salvar feedback').click();expect(q.get_by_text(re.compile('Feedback pós-treino registrado'))).to_be_visible()
  route('/biblioteca');picker=q.locator('[data-eg-catalog-picker="biblioteca"]');picker.get_by_role('button',name='+ Novo exercício personalizado').click();form=picker.locator('form');form.get_by_placeholder('Ex.: Supino articulado convergente').fill('Exercício integrado QA');form.get_by_role('button',name='Salvar exercício').click();expect(q.get_by_text(re.compile('Exercício personalizado salvo'))).to_be_visible()
  snap=lambda page:page.evaluate('async()=>{const d=JSON.parse(await __EG_PRO__.exportBackup());return {stores:d.stores,legacy:d.legacy.rows}}')
  allBefore=snap(q);counts={k:len(allBefore['stores'][k]) for k in ['programs','prescriptions','agenda','sessions','feedbacks','custom_exercises']};assert all(counts.values()) and len(allBefore['legacy'])==3
  q.close();q=ctx.new_page();q.on('pageerror',lambda e:result['errors'].append(str(e)));route('/personal-local');expect(q.locator('tbody tr')).to_have_count(3);assert snap(q)==allBefore
  note('DB-02',{'counts':counts,'students':3,'closedAndReopened':True,'exactAllStores':True})
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click()
  with q.expect_download() as d:q.get_by_role('button',name='Exportar backup completo').click()
  backup=out/'backup.json';d.value.save_as(backup);original=json.loads(backup.read_text())
  note('backup nativo',{'bytes':backup.stat().st_size,'keys':list(original)})
  corrupt=out/'backup-corrompido.json';corrupt.write_text(backup.read_text()[:-20])
  before=db('sessions')
  q.locator('input[type=file][accept*="json"]').first.set_input_files(str(corrupt))
  expect(q.get_by_text(re.compile('Backup rejeitado na validação'))).to_be_visible()
  assert db('sessions')==before
  note('backup truncado rejeitado','sessão original preservada')
  # Teste de restauração em um contexto novo, banco vazio; usar o mesmo botão e arquivo real.
  q2=b.new_page(viewport={'width':1360,'height':900},accept_downloads=True);q2.goto(app.as_uri()+'#/settings')
  q2.get_by_role('button',name='Gerenciar módulos e backup').click()
  q2.locator('input[type=file][accept*="json"]').first.set_input_files(str(backup))
  expect(q2.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible()
  q2.get_by_role('button',name='Confirmar restauração integral').click()
  expect(q2.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=20000)
  q2.goto(app.as_uri()+'#/personal-local');expect(q2.locator('tbody tr')).to_have_count(3)
  restored=q2.evaluate('async()=>await new Promise((ok,ng)=>{let r=indexedDB.open("EvoluGymProV2");r.onsuccess=()=>{let d=r.result;let t=d.transaction("sessions").objectStore("sessions").getAll();t.onsuccess=()=>{ok(t.result);d.close()};t.onerror=ng};r.onerror=ng})')
  assert restored==before,(restored,before)
  note('restauração nativa',{'students':3,'sessionId':restored[0]['id'],'studentId':restored[0]['studentId'],'recordsIdentical':True})
  # Actual restored context: verify all stores and navigate every module.
  assert snap(q2)==allBefore
  routes={'home':'Dashboard','personal-local':'Alunos','prescricao':'Prescrição','programas':'Programas','treinos':'Treinamento','agenda':'Agenda','evolucao':'Evolução','biblioteca':'Catálogo','settings':'Configurações'}
  visited=[]
  for path,heading in routes.items():
   q2.goto(app.as_uri()+'#/'+path);expect(q2.get_by_role('heading',name=re.compile(heading)).first).to_be_visible();visited.append(path)
  assert snap(q2)==allBefore
  note('E2E-10',{'newContext':True,'allStoresEqual':True,'visited':visited,'afterNavigationEqual':True,'bothHomonyms':True})
  q2.close()


 except Exception as e:
  import traceback; traceback.print_exc()
  result['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
  q.screenshot(path=str(out/'failure.png'))
 finally:
  result['url']=q.url;result['body']=q.locator('body').inner_text()[:3500];b.close()
  (out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
raise SystemExit(2 if result.get('failure') or result['errors'] else 0)

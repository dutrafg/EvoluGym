from pdf_ui_r230 import capture_report
from ui_r210 import create_student
from ui_r210 import open_catalog,presc_action
"""Cenário integrado incremental por interface, sem popular bancos por APIs."""
import argparse, hashlib, json, re
from datetime import datetime, timedelta, timezone
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
result={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'environment':{'viewport':[390,844],'touch':'emulated'},'steps':[],'errors':[],'clock':'Playwright Date fixo para histórico simulado; ações realizadas exclusivamente pela UI'}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 q=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,accept_downloads=True).new_page()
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
  end=datetime(2026,12,23,12,tzinfo=timezone.utc);start=end-timedelta(days=29);q.clock.set_fixed_time(start)
  route('/personal-local')
  for name in ['Gabriel QA','Gabriel QA','Ângela QA']:
   q.get_by_role('button',name='+ Novo aluno').tap();q.locator('#eg-new-stu-name').fill(name);q.locator('#eg-new-stu-goal').fill('Hipertrofia');create_student(q,"tap");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.locator('tbody tr')).to_have_count(3)
  ids=[row.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1] for row in q.locator('tbody tr').filter(has_text='Gabriel QA').all()];assert len(set(ids))==2;note('IDs homônimos',ids)
  route('/alunos/'+ids[0]);expect(q.get_by_role('heading',name='Gabriel QA')).to_be_visible();q.get_by_text('Experiência',exact=True).locator('..').locator('select').select_option('iniciante');field('Frequência planejada (x/sem)').fill('6');q.get_by_role('button',name='Salvar contexto do aluno').tap();expect(q.get_by_text('Metadados do perfil salvos com segurança.')).to_be_visible()
  route('/programas');expect(q.get_by_role('heading',name='Divisão ABC Clássica')).to_be_visible()
  # Duplicação de modelo, edição de uma cópia de QA.
  q.get_by_role('button',name='Duplicar',exact=True).first.tap();expect(q.get_by_role('heading',name='Divisão ABC Clássica (cópia)')).to_be_visible()
  card=q.get_by_role('heading',name='Divisão ABC Clássica (cópia)').locator('..').locator('..')
  card.get_by_role('button',name='Editar',exact=True).tap();expect(q.get_by_role('heading',name=re.compile('Editar programa:'))).to_be_visible()
  field('Nome do programa').fill('Gabriel ABC QA')
  field('Frequência semanal').fill('6')
  # Modelos podem ter dias sem exercícios: selecionar sete entradas distintas por dia, via catálogo público.
  expected_ids=[]
  for i,group in enumerate(['Peitoral','Costas','Quadríceps']):
   editor=q.get_by_role('heading',name=re.compile('Editar programa:')).locator('..').locator('..').locator('..')
   daybuttons=editor.get_by_role('button',name=re.compile(r'Treino.*\(\d+\)'))
   daybuttons.nth(i).tap();picker=q.locator('[data-eg-catalog-picker="programas"]')
   picker.locator('select').first.select_option(group)
   items=picker.locator('[data-catalog-id]');expect(items.first).to_be_visible()
   candidates=items.evaluate_all('(els)=>els.map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
   oracle={str(x['id']):x for x in q.evaluate('()=>egProCatalogService.getAll()')}
   choice=[x for x in candidates if not oracle[x['id']].get('unilateral') and 'assistid' not in x['name'].lower() and 'barra fixa' not in x['name'].lower()][:7]
   assert len(choice)==7,choice
   for x in choice:picker.locator('[data-catalog-id="'+x['id']+'"]').get_by_role('button',name='Adicionar '+x['name'],exact=True).tap()
   expected_ids.append([x['id'] for x in choice]);note('seleção dia '+str(i),choice)
  q.get_by_role('button',name='Salvar programa').tap();expect(q.get_by_role('heading',name='Gabriel ABC QA')).to_be_visible()
  prog=next(x for x in db('programs') if x['name']=='Gabriel ABC QA');actual=[[e['catalogId'] for e in d['exercises']] for d in prog['days']];assert actual==expected_ids,(actual,expected_ids);assert prog['frequency']==6;note('programa persisted',{'id':prog['id'],'counts':[len(x) for x in actual],'frequency':prog['frequency']})
  card=q.get_by_role('heading',name='Gabriel ABC QA').locator('..').locator('..')
  for sid in ids:
   card.get_by_role('button',name='Aplicar a aluno').tap();q.locator('.eg-pro-drawer-backdrop select').select_option(sid);q.get_by_role('button',name='Confirmar aplicação individualizada').tap();expect(q.locator('.eg-pro-drawer-backdrop')).to_have_count(0)
  prescs=db('prescriptions');assert len(prescs)==2 and set(x['studentId'] for x in prescs)==set(ids);assert len(set(x['id'] for x in prescs))==2;note('association persisted',[(x['id'],x['studentId'],[len(d['exercises']) for d in x['days']]) for x in prescs])
  target=next(x for x in prescs if x['studentId']==ids[0]);other=next(x for x in prescs if x['studentId']==ids[1])
  route('/prescricao?student='+ids[0]+'&prescriptionId='+target['id'])
  expect(q.locator('#eg-presc-name')).to_have_value(target['name'])
  for didx,day in enumerate(target['days']):
   q.get_by_role('button',name=day['name'],exact=True).tap()
   tables=q.locator('table.eg-table').filter(has=q.get_by_role('columnheader',name='Reps',exact=True))
   expect(tables).to_have_count(7)
   # Preencher 12–10–8 nas séries prescritas de 21 exercícios, não apenas na execução.
   for table in tables.all():
    rows=table.locator('tbody tr');expect(rows).to_have_count(3)
    for j,row in enumerate(rows.all()):
     row.locator('td').nth(2).locator('input').fill(str([12,10,8][j]))
     row.locator('td').nth(3).locator('input').fill(str(20+didx*5))
     row.locator('td').nth(-2).locator('input').fill('90')
  q.get_by_role('button',name='Salvar ficha',exact=True).tap();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  trained=next(x for x in db('prescriptions') if x['id']==target['id'])
  assert all([str(st['reps']) for st in ex['sets']]==['12','10','8'] and all(int(st['rest'])==90 for st in ex['sets']) for day in trained['days'] for ex in day['exercises'])
  assert next(x for x in db('prescriptions') if x['id']==other['id'])==other
  note('prescrição individual persistida 21 × 3',{'count':sum(len(d['exercises']) for d in trained['days']),'sets':63,'reps':[12,10,8],'rest':90})
  workdays=[start+timedelta(days=i) for i in range(30) if (start+timedelta(days=i)).weekday()!=6]
  ground=[]
  for n,day in enumerate(workdays):
   q.clock.set_fixed_time(day)
   assert q.evaluate('()=>new Date().toISOString().slice(0,10)')==day.date().isoformat()
   dayidx=n%3
   route('/agenda');expect(q.get_by_role('heading',name='Agendar sessão')).to_be_visible()
   form=q.get_by_role('heading',name='Agendar sessão').locator('..');form.locator('select').select_option(ids[0]);form.locator('input[type=date]').fill(day.date().isoformat());form.locator('input[type=time]').fill('12:00')
   form.get_by_role('button',name='Salvar na agenda').tap()
   q.wait_for_timeout(70)
   matches=[x for x in db('agenda') if x['studentId']==ids[0] and x['date']==day.date().isoformat()]
   assert len(matches)==1,matches
   event=matches[0];link=q.locator(f'a[href*="appt={event["id"]}"]')
   expect(link).to_be_visible();link.tap()
   expect(q.get_by_text('Atendimento Presencial',exact=True)).to_be_visible()
   q.get_by_label('Selecionar dia do treino').select_option(str(dayidx))
   weight=20+dayidx*5+((day-start).days//7)*2.5
   for exidx in range(7):
    cards=q.locator('.eg-focus-set-card');expect(cards).to_have_count(3)
    for setidx,reps in enumerate([12,10,8]):
     card=cards.nth(setidx)
     card.get_by_label(re.compile('Carga')).fill(str(weight))
     # Repetições prescritas completas, também conferidas na interface.
     expect(card.get_by_label('Reps')).to_have_value(str(reps))
     card.get_by_role('button',name='Concluir série').tap()
   # A data fixa é proposital: duração precisa ser realista e não negativa, simulação explicitada.
   q.clock.set_fixed_time(day+timedelta(minutes=45))
   q.get_by_role('button',name='Concluir sessão').tap()
   expect(q.get_by_text(re.compile('concluída e salva como snapshot imutável'))).to_be_visible()
   sessions=db('sessions');assert len(sessions)==n+1,(n,len(sessions))
   session=next(x for x in sessions if x['appointmentId']==event['id'])
   expected_volume=7*30*weight
   assert session['totalSetsDone']==21 and session['totalVolumeKg']==expected_volume and session['dayIdx']==dayidx and session['date']==day.date().isoformat(),session
   ground.append({'id':session['id'],'date':session['date'],'day':dayidx,'sets':21,'volumeKg':expected_volume,'weightKg':weight,'appointmentId':event['id']})
   note('sessão '+str(n+1),ground[-1])
  q.clock.set_fixed_time(end+timedelta(minutes=50))
  sessions=db('sessions');agenda=db('agenda')
  assert len(sessions)==len(workdays)==len(set(x['id'] for x in sessions))
  assert all(x['studentId']==ids[0] and x['immutableSnapshot'] for x in sessions)
  assert len(agenda)==len(workdays) and all(x['status']=='completed' for x in agenda)
  expected_volume=sum(x['volumeKg'] for x in ground)
  assert sum(x['totalVolumeKg'] for x in sessions)==expected_volume
  note('oráculo independente 30 dias',{'days':30,'sessions':len(workdays),'sets':len(workdays)*21,'volumeKg':expected_volume,'homonymSessions':0,'agendaCompleted':len(agenda)})
  (out/'sessions.json').write_text(json.dumps(sessions,ensure_ascii=False,indent=2))
  (out/'agenda.json').write_text(json.dumps(agenda,ensure_ascii=False,indent=2))
  route('/home');expect(q.get_by_role('heading',name='Dashboard Operacional')).to_be_visible()
  sessionsKpi=q.get_by_text('Sessões (30 dias)',exact=True).locator('..');expect(sessionsKpi.locator('strong')).to_have_text(str(len(workdays)))
  note('dashboard reconciliado',len(workdays))
  route('/agenda');q.get_by_role('button',name=re.compile('Feedback pós-treino')).tap()
  fbform=q.get_by_role('heading',name='Registrar feedback pós-treino (opcional)').locator('..')
  fbform.locator('select').first.select_option(ids[0]);fbform.locator('input[type=date]').fill(end.date().isoformat());fbform.locator('textarea').fill('Acompanhamento sintético QA')
  fbform.get_by_role('button',name='Salvar feedback').tap();expect(q.get_by_text(re.compile('Feedback pós-treino registrado'))).to_be_visible()
  fb=db('feedbacks');assert len(fb)==1 and fb[0]['studentId']==ids[0]
  note('feedback pela interface',{'id':fb[0]['id'],'studentId':ids[0]})
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').tap()
  with q.expect_download() as d:q.get_by_role('button',name='Exportar backup completo').tap()
  d.value.save_as(out/'backup-gabriel.json')
  note('backup nativo do cenário 30 dias',{'file':'backup-gabriel.json','studentId':ids[0],'otherStudentId':ids[1],'prescriptionId':target['id']})

  route('/alunos/'+ids[0]);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).tap();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).tap()
  section=q.locator('[data-eg-pro-history=true]');expect(section).to_be_visible()
  expect(section.locator('[data-session-id]')).to_have_count(20);section.get_by_role('button',name='Mostrar mais sessões').tap()
  expect(section.locator('[data-session-id]')).to_have_count(len(workdays))
  assert set(section.locator('[data-session-id]').evaluate_all('(els)=>els.map(e=>e.dataset.sessionId)'))==set(x['id'] for x in ground)
  section.locator('details').first.locator(':scope > summary').tap();expect(section.locator('details').first).to_have_attribute('open','')
  note('histórico no perfil',{'sessions':len(workdays),'allIdsMatched':True})
  route('/alunos/'+ids[1]);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).tap();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).tap()
  expect(q.locator('[data-eg-pro-history=true] [data-session-id]')).to_have_count(0)
  note('histórico do homônimo sem mistura',0)
  route('/evolucao');expect(q.get_by_role('heading',name='Evolução e Estatísticas')).to_be_visible()
  q.get_by_label('Filtrar aluno na evolução').select_option(ids[0])
  q.get_by_label('Período de análise').select_option('7')
  last7=[v for v in ground if v['date'] >= (end.date()-timedelta(days=6)).isoformat()]
  vol7=sum(v['volumeKg'] for v in last7)
  expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(vol7)))
  with q.expect_popup() as pop:q.get_by_role('button',name='PDF Evolução',exact=True).tap()
  pp=pop.value;pp.wait_for_load_state();txt7=pp.locator('body').inner_text();assert f'{int(vol7):,}'.replace(',','.') in txt7,txt7[:750]
  pp.pdf(path=str(out/'evolucao-7dias.pdf'),format='A4',print_background=True);pp.close()
  note('filtro real 7 dias',{'volumeKg':vol7,'sessions':len(last7)})
  q.get_by_label('Período de análise').select_option('30')
  expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(expected_volume)))
  q.get_by_label('Filtrar aluno na evolução').select_option(ids[1])
  expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0')
  q.get_by_label('Filtrar aluno na evolução').select_option(ids[0])
  expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(expected_volume)))
  note('filtro 30 dias e homônimo',{'volumeKg':expected_volume,'otherVolumeKg':0})

  for kind,label in [('evolucao','PDF Evolução'),('aderencia','PDF Aderência')]:
   text,pdftext=capture_report(q,q.get_by_role('button',name=label,exact=True),out/(kind+'.pdf'),'tap')
   assert 'Gabriel QA' in text and 'Gabriel QA' in pdftext,text[:700]
   note('PDF nativo '+kind,text[:1100])
  q.screenshot(path=str(out/'evolucao-30dias.png'))
  route('/prescricao?student='+ids[0]+'&prescriptionId='+target['id'])
  expect(presc_action(q,"PDF A4")).to_be_visible()
  with q.expect_popup() as pop:presc_action(q,"PDF A4").tap()
  ficha=pop.value;ficha.wait_for_load_state();text=ficha.locator('body').inner_text()
  complete_names=[e['name'] for d in trained['days'] for e in d['exercises']]
  assert all(name in text for name in complete_names),[name for name in complete_names if name not in text]
  assert 'Gabriel QA' in text
  ficha.pdf(path=str(out/'ficha.pdf'),format='A4',print_background=True);ficha.close()
  note('PDF nativo ficha',{'nameCount':len(complete_names),'names':complete_names,'studentId':ids[0]})

 except Exception as e:
  result['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
  q.screenshot(path=str(out/'failure.png'))
 finally:
  result['url']=q.url;result['body']=q.locator('body').inner_text()[:3500];b.close()
  (out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
raise SystemExit(2 if result.get('failure') or result['errors'] else 0)

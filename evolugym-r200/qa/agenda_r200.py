from ui_r210 import create_student
"""Agenda e dashboard: dados civis, estados, recorrência, isolamento e feedback via UI."""
import argparse,json,hashlib,re,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},timezone_id='America/Sao_Paulo')
 def track(q):q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 track(q);q.clock.set_fixed_time(datetime.datetime(2026,12,23,20,0,tzinfo=datetime.timezone(datetime.timedelta(hours=-3))))
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def put_student(name):
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();return q.locator('tbody tr').last.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
 def rows(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def field(form,label):return form.get_by_text(label,exact=True).locator('..').locator('input,select,textarea').first
 def agform():return q.get_by_role('heading',name='Agendar sessão').locator('..')
 def agenda(sid,title,date,time,weeks=1):
  form=agform();field(form,'Aluno').select_option(sid);field(form,'Data').fill(date);field(form,'Horário').fill(time);field(form,'Recorrência (sem.)').fill(str(weeks));field(form,'Descrição').fill(title);form.get_by_role('button',name='Salvar na agenda').click();expect(q.get_by_text(re.compile(str(weeks)+' agendamento\\(s\\) salvo'))).to_be_visible();q.wait_for_timeout(150)
 def record(title):return q.locator('article').filter(has=q.get_by_text(title,exact=True))
 def home():route('/home');expect(q.get_by_role('heading',name='Dashboard Operacional')).to_be_visible()
 def kpi(label,val):expect(q.locator('article.eg-kpi-card').filter(has=q.get_by_text(label,exact=True)).locator('.eg-kpi-value')).to_have_text(val)
 try:
  sid1=put_student('Homônimo Agenda QA');before={s['student']['id'] for s in q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup()).legacy.rows')}
  put_student('Homônimo Agenda QA');after={s['student']['id'] for s in q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup()).legacy.rows')};sid2=next(iter(after-before));assert sid1!=sid2
  route('/prescricao?student='+sid1);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  route('/agenda');agenda(sid1,'Sessão hoje A','2026-12-23','08:30');agenda(sid2,'Sessão hoje B','2026-12-23','11:30')
  agenda(sid1,'Recorrência A','2026-12-28','09:00',3)
  initial=rows('agenda');A=next(x for x in initial if x['title']=='Sessão hoje A');B=next(x for x in initial if x['title']=='Sessão hoje B');rec=sorted(x['date'] for x in initial if x['title']=='Recorrência A')
  # Cancelar edição, alterar data/hora, verificar ID/histórico e reabrir no horário original.
  record('Sessão hoje A').get_by_role('button',name='Editar compromisso').click()
  edit=q.get_by_role('heading',name='Editar compromisso').locator('..');field(edit,'Data').fill('2026-12-24');field(edit,'Horário').fill('09:15')
  edit.get_by_role('button',name='Cancelar edição do compromisso').click()
  assert next(x for x in rows('agenda') if x['id']==A['id'])==A
  def edit_date(title,date,time,button='Editar compromisso'):
   record(title).get_by_role('button',name=button,exact=True).click()
   edit=q.get_by_role('heading',name='Editar compromisso').locator('..')
   field(edit,'Data').fill(date);field(edit,'Horário').fill(time);edit.get_by_role('button',name='Salvar alterações do compromisso').click();expect(q.get_by_text('Compromisso atualizado e histórico preservado.')).to_be_visible()
  edit_date('Sessão hoje A','2026-12-24','09:15');updated=next(x for x in rows('agenda') if x['id']==A['id'])
  assert updated['studentId']==sid1 and updated['date']=='2026-12-24' and updated['time']=='09:15' and updated['editHistory'][0]['date']=='2026-12-23'
  q.reload();expect(record('Sessão hoje A')).to_be_visible();assert next(x for x in rows('agenda') if x['id']==A['id'])==updated
  edit_date('Sessão hoje A','2026-12-23','08:30')
  A=next(x for x in rows('agenda') if x['id']==A['id']);assert len(A['editHistory'])==2
  note('AGE-01',{'createdOne':len([x for x in initial if x['title']=='Sessão hoje A'])==1,'student':A['studentId'],'expected':sid1,'date':A['date'],'time':A['time'],'editControl':True,'editedDate':updated['date'],'editedTime':updated['time'],'cancelPreserved':True,'sameId':updated['id']==A['id'],'historyPreserved':len(A['editHistory'])==2,'reloadPersisted':True})
  note('AGE-02',{'dates':rec,'unique':len({x['id'] for x in initial})==5,'allSameStudent':all(x['studentId']==sid1 for x in initial if x['title']=='Recorrência A')})
  views={}
  for mode in ['Dia','Semana','Mês','Lista']:
   q.get_by_role('button',name=mode,exact=True).click();q.wait_for_timeout(100);views[mode]=q.locator('article').filter(has=q.get_by_role('link',name='Iniciar atendimento')).count()
  q.get_by_role('button',name='Semana',exact=True).click();q.get_by_role('button',name='Próximo',exact=True).click();expect(record('Recorrência A')).to_have_count(1);assert record('Sessão hoje A').count()==0
  q.get_by_role('button',name='Anterior',exact=True).click();expect(record('Sessão hoje A')).to_be_visible();assert record('Recorrência A').count()==0
  q.get_by_role('button',name='Mês',exact=True).click();q.get_by_role('button',name='Próximo',exact=True).click();expect(record('Recorrência A')).to_have_count(2);q.get_by_role('button',name='Hoje',exact=True).click();expect(record('Recorrência A')).to_have_count(1)
  q.get_by_role('button',name='Lista',exact=True).click()
  note('AGE-03',{'viewCounts':views,'calendarNavigation':True,'weekNextPrevious':True,'monthNextToday':True})
  f=q.locator('.eg-pro-header select').first;f.select_option(sid2);expect(record('Sessão hoje B')).to_be_visible();assert record('Sessão hoje A').count()==0 and record('Recorrência A').count()==0
  f.select_option(sid1);expect(record('Sessão hoje A')).to_be_visible();assert record('Sessão hoje B').count()==0
  note('AGE-04',{'homonymsDistinct':sid1!=sid2,'filterExclusive':True,'periodOptions':q.locator('.eg-pro-header select').nth(1).locator('option').all_text_contents()})
  f.select_option('');home();kpi('Treinos de hoje','0 / 2');link=q.locator('a[href*="appt='+A['id']+'"]');expect(link).to_be_visible();link.click();expect(q.locator('.eg-focus-set-card').first).to_be_visible();q.locator('.eg-focus-set-card').first.get_by_role('button',name='Concluir série').click();q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();home();kpi('Treinos de hoje','1 / 2');assert q.locator('a[href*="appt='+A['id']+'"]').count()==0;expect(q.locator('a[href*="appt='+B['id']+'"]')).to_be_visible()
  s=rows('sessions')[0];a1=next(x for x in rows('agenda') if x['id']==A['id']);note('DASH-03',{'initial':'0 / 2','after':'1 / 2','completedLinkRemoved':True,'pendingLinkPreserved':True,'appointmentMatch':s['appointmentId']==A['id'],'status':a1['status']})
  route('/agenda');q.get_by_role('button',name='Lista',exact=True).click();row=record('Sessão hoje B')
  states=[]
  for button,expected in [('Falta','missed'),('Justif.','justified'),('Cancelar','canceled'),('✓','completed')]:
   row.get_by_role('button',name=button,exact=True).click();q.wait_for_timeout(200);states.append(next(x['status'] for x in rows('agenda') if x['id']==B['id']))
  assert row.get_by_role('link',name='Iniciar atendimento').count()==0
  edit_date('Sessão hoje B','2026-12-24','12:30','Reagendar');rescheduled=next(x for x in rows('agenda') if x['id']==B['id']);assert rescheduled['status']=='scheduled' and rescheduled['date']=='2026-12-24' and rescheduled['time']=='12:30' and rescheduled['studentId']==sid2
  assert rescheduled['editHistory'][-1]['status']=='completed'
  edit_date('Sessão hoje B','2026-12-23','11:30');row.get_by_role('button',name='✓',exact=True).click();q.wait_for_timeout(200)
  note('AGE-05',{'states':states,'reconcilePreserved':next(x for x in rows('agenda') if x['id']==A['id'])['sessionId']==s['id'],'rescheduleControl':True,'date':rescheduled['date'],'time':rescheduled['time'],'status':rescheduled['status'],'sameId':rescheduled['id']==B['id'],'linkedControlsDisabled':record('Sessão hoje A').get_by_role('button',name='Falta',exact=True).is_disabled()})
  agenda(sid1,'Falta antiga QA','2026-12-10','08:00');record('Falta antiga QA').get_by_role('button',name='Falta',exact=True).click();q.wait_for_timeout(200)
  period=q.locator('.eg-pro-header select').nth(1);f=q.locator('.eg-pro-header select').first;f.select_option(sid1);period.select_option('7');kpi('Aderência (7d)','100%');period.select_option('30');kpi('Aderência (30d)','50%');f.select_option(sid2);kpi('Aderência (30d)','100%')
  note('AGE-04 período',{'A7':'100%','A30':'50%','B30':'100%','futureExcluded':True})
  f.select_option('');before=rows('agenda');form=agform();field(form,'Aluno').select_option(sid1);field(form,'Data').fill('2026-12-21');field(form,'Horário').fill('09:00');field(form,'Recorrência (sem.)').fill('3');field(form,'Descrição').fill('Colisão QA');form.get_by_role('button',name='Salvar na agenda').click();expect(q.get_by_text(re.compile('nenhum item da recorrência foi salvo'))).to_be_visible();assert rows('agenda')==before
  field(form,'Data').fill('');field(form,'Recorrência (sem.)').fill('1');form.get_by_role('button',name='Salvar na agenda').click();expect(q.get_by_text(re.compile('Informe data, horário'))).to_be_visible();assert rows('agenda')==before
  field(form,'Data').fill('2026-12-25');field(form,'Horário').fill('10:00');form.get_by_role('button',name='Salvar na agenda').dblclick();expect(q.get_by_text('1 agendamento(s) salvo(s) na agenda.')).to_be_visible();assert len([x for x in rows('agenda') if x['date']=='2026-12-25' and x['studentId']==sid1 and x['time']=='10:00'])==1
  note('AGE-08',{'atomicConflictRollback':True,'blankDateRejected':True,'doubleClickUnique':True,'futureExcluded':True})

  q.get_by_role('button',name=re.compile('Feedback pós-treino')).click();form=q.get_by_role('heading',name=re.compile('Registrar feedback pós-treino')).locator('..');field(form,'Aluno').select_option(sid1);field(form,'Data').fill('2026-12-23');v={'Esforço (0–10)':'8','Disposição (0–10)':'7','Dificuldade (0–10)':'6','Satisfação (0–10)':'9'}
  for label,value in v.items():field(form,label).fill(value)
  form.get_by_role('checkbox').check();field(form,'Local informado').fill('Ombro QA');field(form,'Intensidade (0–10)').fill('5');field(form,'Observações').fill('Feedback QA');form.get_by_role('button',name='Salvar feedback').click();expect(q.get_by_text(re.compile('Feedback pós-treino registrado'))).to_be_visible()
  fb=rows('feedbacks')[0];q.reload();q.get_by_role('button',name=re.compile('Feedback pós-treino')).click();expect(q.get_by_text(re.compile('Ombro QA')).first).to_be_visible();assert rows('feedbacks')[0]==fb;note('AGE-10',{'student':fb['studentId'],'expected':sid1,'effort':fb['effort'],'difficulty':fb['difficulty'],'disposition':fb['disposition'],'satisfaction':fb['satisfaction'],'discomfort':fb['discomfort'],'intensity':fb['discomfortIntensity'],'location':fb['discomfortLocation'],'notes':fb['notes'],'persisted':True})
  # O feedback é imutável pela interface atual; compromisso permite editar/reagendar, não apagar.
  feedbackControls=q.get_by_role('button').all_text_contents()
  assert not any(re.search(r'(excluir|editar|apagar).*feedback',v,re.I) for v in feedbackControls),feedbackControls
  persistedBefore=rows('agenda');q.get_by_role('button',name='Agenda e Aderência',exact=True).click();q.get_by_role('button',name='Lista',exact=True).click()
  article=record('Sessão hoje B');expect(article.get_by_role('button',name='Reagendar')).to_be_visible()
  assert article.get_by_role('button',name=re.compile('Excluir|Apagar')).count()==0
  edit_date('Sessão hoje B','2026-12-24','12:45','Reagendar')
  afterEdit=next(x for x in rows('agenda') if x['id']==B['id'])
  assert afterEdit['status']=='scheduled' and afterEdit['time']=='12:45'
  q.reload();q.get_by_role('button',name='Lista',exact=True).click();expect(record('Sessão hoje B')).to_be_visible();assert next(x for x in rows('agenda') if x['id']==B['id'])==afterEdit
  assert rows('feedbacks')==[fb] and all(next(x for x in rows('agenda') if x['id']==old['id'])==old for old in persistedBefore if old['id']!=B['id'])
  note('AGE-12',{'feedbackImmutable':True,'agendaDeleteNotOffered':True,'reloadedSameId':afterEdit['id']==B['id'],'reloadedStatus':afterEdit['status'],'time':afterEdit['time'],'feedbackUnchanged':True,'otherAppointmentsUnchanged':True})
  q.get_by_role('button',name=re.compile('Check-in periódico')).click();form=q.get_by_role('heading',name='Novo check-in periódico').locator('..');field(form,'Aluno').select_option(sid2);field(form,'Data').fill('2026-12-23')
  for label,value in [('Disposição (0–10)','6'),('Recuperação percebida (0–10)','7'),('Aderência percebida (0–10)','8'),('Dificuldades da semana','Dificuldade QA'),('Observações e preferências','Preferência QA')]:field(form,label).fill(value)
  form.get_by_role('button',name='Registrar check-in').click();expect(q.get_by_text(re.compile('Check-in periódico registrado'))).to_be_visible();ck=rows('checkins')[0];q.reload();q.get_by_role('button',name=re.compile('Check-in periódico')).click();expect(q.get_by_text('Dificuldade QA',exact=False)).to_be_visible();assert rows('checkins')[0]==ck;note('AGE-11',{'student':ck['studentId'],'expected':sid2,'disposition':ck['disposition'],'recovery':ck['recovery'],'adherence':ck['adherence'],'difficulties':ck['difficulties'],'notes':ck['notes'],'persisted':True})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

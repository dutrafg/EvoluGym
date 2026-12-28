"""Quatro seções e dez abas do perfil, comparar as renderizações com dados reais de fixture."""
import argparse,json,hashlib,re
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup);data=json.loads(fixture.read_text());sid=data['stores']['sessions'][0]['studentId'];prescs=[x for x in data['stores']['prescriptions'] if x['studentId']==sid];events=[x for x in data['stores']['agenda'] if x['studentId']==sid];name=next(x['student']['name'] for x in data['legacy']['rows'] if x['student']['id']==sid);sessions=[x for x in data['stores']['sessions'] if x['studentId']==sid]
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 q.clock.set_fixed_time(datetime(2026,12,23,12,tzinfo=timezone.utc)) # fixture Gabriel fecha em 23/12; não depende do relógio do executor
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  q.goto(app.as_uri()+'#/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000)
  q.goto(app.as_uri()+'#/alunos/'+sid);expect(q.get_by_role('heading',name=name,exact=True).first).to_be_visible();main=q.get_by_label('Seções principais do perfil do aluno');expect(main.get_by_role('tab')).to_have_count(4)
  specs=[('Visão geral','Resumo','Contexto operacional, revisão e restrições'),('Visão geral','Dados pessoais','Cadastro Profissional do Aluno'),('Treinos','Fichas','Fichas prescritas e versões'),('Treinos','Programas e ciclos','Programas e ciclos vinculados'),('Treinos','Agenda','Agenda e frequência do aluno'),('Evolução','Evolução','Evolução individual'),('Evolução','Estatísticas','Estatísticas individuais'),('Evolução','Histórico','Histórico de atendimentos presenciais'),('Mais','Feedbacks','Feedbacks pós-treino e check-ins periódicos'),('Mais','Relatórios PDF','Relatórios profissionais em PDF')]
  for i,(sec,sub,heading) in enumerate(specs):
   main.get_by_role('tab',name=sec,exact=True).click();tabs=q.get_by_label('Subseções de '+sec);tabs.get_by_role('tab',name=re.compile('^'+re.escape(sub))).click();p=q.locator('#eg-main-content');q.wait_for_timeout(100)
   if sub in ['Evolução','Estatísticas']:
    expect(p.locator('[data-profile-evolution]')).to_be_visible(timeout=10000)
    expect(p.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(sum(x['totalVolumeKg'] for x in sessions))))
   headings=p.get_by_role('heading').all_text_contents();text=p.inner_text()
   valid=any(heading in h for h in headings) if heading else len(headings)>1 and bool(re.search('evolução|progressão|estatística|histórico',text,re.I))
   observed={'section':sec,'subtab':sub,'headings':headings,'headingValid':valid}
   if sub=='Fichas':observed['allPrescriptionNames']=all(x['name'] in text for x in prescs)
   if sub=='Agenda':
    while p.get_by_role('button',name='Mostrar mais agendamentos').count():p.get_by_role('button',name='Mostrar mais agendamentos').click()
    observed['eventsCount']=p.locator('[data-profile-appointment-id]').count();observed['eventsIdsCorrect']=set(p.locator('[data-profile-appointment-id]').evaluate_all('(xs)=>xs.map(x=>x.dataset.profileAppointmentId)'))==set(x['id'] for x in events)
   if sub=='Histórico':observed['historyCount']=len(sessions);observed['actualCountLabel']=f'{len(sessions)} sessão(ões)' in text
   if sub in ['Evolução','Estatísticas']:
    observed['actualText']=text[:1500];observed['volume30']=float(p.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume'));observed['lockedId']=p.locator('[data-profile-evolution]').get_attribute('data-profile-evolution');observed['noOtherFilter']=p.get_by_label('Filtrar aluno na evolução').count()==0;observed['actualSessionsText']=p.locator('[data-eg-real-volume]').inner_text()
    p.get_by_label('Período de análise').select_option('7');q.wait_for_timeout(100);observed['volume7']=float(p.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume'))
    p.get_by_label('Período de análise').select_option('30')
    if sub=='Evolução':observed['exerciseRows']=p.locator('[data-profile-evolution] table tbody tr').count()
   if sub=='Relatórios PDF':observed['reportButtons']=p.get_by_role('button',name=re.compile('Gerar PDF')).count()
   q.screenshot(path=str(out/f'{i:02d}.png'));note(f'{i:02d}',observed)
  # Homônimo sem sessões: rota direta, mesmo nome mas ID distinto, filtro obrigatório e volume zero.
  other=next(x['student'] for x in data['legacy']['rows'] if x['student']['id']!=sid and x['student']['name']==name)
  q.goto(app.as_uri()+'#/alunos/'+other['id']);main=q.get_by_label('Seções principais do perfil do aluno');main.get_by_role('tab',name='Evolução',exact=True).click();expect(q.locator('[data-profile-evolution]')).to_have_attribute('data-profile-evolution',other['id']);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0')
  note('homonimo',{'id':other['id'],'originalId':sid,'volume':0,'sameName':True,'noOtherFilter':q.get_by_label('Filtrar aluno na evolução').count()==0})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

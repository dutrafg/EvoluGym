"""Valida painel por ações e oráculos de data civil, não apenas abertura de rota."""
import argparse,json,hashlib,re,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},timezone_id='America/Sao_Paulo');q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 q.clock.set_fixed_time(datetime.datetime(2026,12,23,23,30,tzinfo=datetime.timezone(datetime.timedelta(hours=-3))))
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def kpi(s):return q.locator('article.eg-kpi-card').filter(has=q.get_by_text(s,exact=True))
 def val(s):return kpi(s).locator('.eg-kpi-value').inner_text()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def add(name):
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();return q.locator('tbody tr').filter(has_text=name).get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
 def dashboard():route('/home');expect(q.get_by_role('heading',name='Dashboard Operacional')).to_be_visible()
 try:
  dashboard();expect(kpi('Alunos ativos').locator('.eg-kpi-value')).to_have_text('0')
  note('DASH-01',{'active':val('Alunos ativos'),'today':val('Treinos de hoje'),'adherence':val('Aderência (30 dias)'),'sessions':val('Sessões (30 dias)'),'emptyAgenda':q.get_by_text(re.compile('Nenhum atendimento agendado para hoje')).is_visible(),'emptyStudents':q.get_by_text(re.compile('Sem alunos ativos cadastrados')).is_visible()})
  # Create three separate students; save past, seven-day boundary and distant review dates.
  ids=[add(x) for x in ['Aluno QA Vencido','Aluno QA Próximo','Aluno QA Futuro']]
  dashboard();expect(kpi('Alunos ativos').locator('.eg-kpi-value')).to_have_text('3')
  for sid,date in zip(ids,['2026-12-21','2026-12-30','2027-01-02']):
   route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-start').fill('2026-12-01');q.locator('#eg-presc-rev').fill(date);q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  dashboard();expect(kpi('Revisões próximas / vencidas').locator('.eg-kpi-value')).not_to_have_text('0');q.wait_for_timeout(200)
  alert=q.get_by_role('heading',name='Alunos que precisam de atenção').locator('../..').inner_text()
  note('DASH-04',{'reviews':val('Revisões próximas / vencidas'),'past':bool(re.search(r'Ficha vencida há 2d',alert)),'next':bool(re.search(r'Revisão em 7d',alert)),'futureAbsent':'Aluno QA Futuro' not in alert,'alert':alert})
  route('/alunos/'+ids[0]);q.get_by_role('tab',name='Dados pessoais',exact=True).click();q.locator('select').filter(has=q.locator('option[value=inativo]')).select_option('inativo');q.once('dialog',lambda d:d.accept());q.get_by_role('button',name='Salvar cadastro profissional').click();expect(q.get_by_text('Dados profissionais salvos localmente.')).to_be_visible()
  dashboard();expect(kpi('Alunos ativos').locator('.eg-kpi-value')).to_have_text('2');q.wait_for_timeout(250);note('DASH-02',{'created':len(ids),'active':val('Alunos ativos'),'archived':kpi('Alunos ativos').locator('.eg-kpi-sub').inner_text(),'archivedVisibleInActive':q.locator('a[href$="/alunos/'+ids[0]+'"]').count()>0,'reviewCountAfterArchive':val('Revisões próximas / vencidas')})
  # Each action opens the distinct functional module and can navigate back.
  links=[]
  for label,path,heading in [('Ver alunos','/personal-local','Alunos'),('Nova ficha','/prescricao','Prescrição'),('Iniciar treino','/treinos','Treinamento'),('Agenda','/agenda','Agenda')]:
   dashboard();action=q.locator('.eg-pro-header').get_by_role('link',name=label,exact=True);action.click();expect(q.locator('.eg-pro-page h1')).to_contain_text(heading);assert path in q.url;h=q.locator('.eg-pro-page h1').inner_text();links.append({'action':label,'path':path,'heading':h,'expectedHeading':heading});q.go_back();expect(q.get_by_role('heading',name='Dashboard Operacional')).to_be_visible()
  note('DASH-06',links)
  dashboard();q.get_by_role('button',name='Personalizar').click();cb=q.get_by_role('checkbox',name='Feedbacks registrados');cb.uncheck();expect(kpi('Feedbacks registrados')).to_have_count(0);q.reload();expect(kpi('Feedbacks registrados')).to_have_count(0);q.get_by_role('button',name='Personalizar').click();q.get_by_role('checkbox',name='Feedbacks registrados').check();expect(kpi('Feedbacks registrados')).to_have_count(1)
  note('DASH-07',{'hiddenPersisted':True,'restored':True,'activeCountAfterPreference':val('Alunos ativos')})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

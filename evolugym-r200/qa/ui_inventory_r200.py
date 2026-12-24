"""Inventário observável das rotas, botões, controles e diagnóstico; não confunde presença com execução."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]};fixture=Path(a.backup).resolve();d=json.loads(fixture.read_text());sid=d['stores']['sessions'][0]['studentId']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},accept_downloads=True);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def item(name):
  v=q.evaluate('''()=>{const root=document.querySelector('#eg-main-content')||document.querySelector('main');const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden";return {heading:root.querySelector('h1,h2')?.textContent||document.querySelector('h1')?.textContent,controls:[...root.querySelectorAll("button,a[href],input,select,textarea,[role=tab]")].filter(visible).map(e=>({tag:e.tagName,type:e.type||null,name:(e.getAttribute('aria-label')||e.labels?.[0]?.textContent||e.textContent||e.placeholder||'').trim().slice(0,140),href:e.getAttribute('href'),disabled:!!e.disabled,id:e.id||null}))}}''');v['surface']=name;r['steps'].append({'step':name,'observed':v})
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000)
  for path in ['home','personal-local','prescricao','programas','treinos','agenda','evolucao','biblioteca','settings','diagnostic','alunos/'+sid,'aluno/'+sid]:
   route('/'+path);q.wait_for_timeout(150);item(path)
  route('/settings')
  for name in ['Perfil profissional','Treino','Temporizadores e alertas','Plano e agenda','Métodos e progressão','Unidades e idioma','Equipamentos','Aparência e início','Módulos','Alunos','Relatórios e PDFs','Estatísticas','Importação e exportação','Dados e backup','Privacidade e segurança','Diagnóstico','Sobre e atualizações']:
   route('/settings');q.reload();expect(q.locator('.eg-pro-app')).to_be_visible();q.get_by_role('button',name=re.compile(re.escape(name))).first.click();expect(q.get_by_role('heading',name=name,exact=True)).to_be_visible();item('settings/'+name)
  route('/settings');q.reload();q.get_by_role('button',name='Gerenciar módulos e backup').click();item('settings/backup-pro')
  route('/agenda')
  for name in ['Agenda e Aderência','Feedback pós-treino','Check-in periódico']:
   q.get_by_role('button',name=re.compile(name)).click();item('agenda/'+name)
  route('/programas');q.get_by_role('button',name='Ciclos e Periodização',exact=False).click();item('programas/ciclos')
  route('/alunos/'+sid)
  main=q.get_by_label('Seções principais do perfil do aluno');expect(main.get_by_role('tab')).to_have_count(4)
  specs=[('Visão geral','Resumo'),('Visão geral','Dados pessoais'),('Treinos','Fichas'),('Treinos','Programas e ciclos'),('Treinos','Agenda'),('Evolução','Evolução'),('Evolução','Estatísticas'),('Evolução','Histórico'),('Mais','Feedbacks'),('Mais','Relatórios PDF')]
  for group,sub in specs:
   main.get_by_role('tab',name=group,exact=True).click()
   label=q.get_by_label('Subseções de '+group)
   tab=label.get_by_role('tab',name=re.compile('^'+re.escape(sub)));expect(tab).to_be_visible();tab.click()
   q.wait_for_timeout(120);item('perfil/'+group+'/'+sub)
  # Também inventariar controles do catálogo aberto e ações secundárias da Prescrição.
  route('/prescricao?student='+sid);q.get_by_role('button',name='+ Exercício',exact=True).click();expect(q.locator('[data-eg-catalog-picker="prescricao"]')).to_be_visible();item('prescricao/catalogo-aberto')
  q.locator('.eg-presc-more-actions summary').click();expect(q.get_by_role('button',name='PDF A4',exact=True)).to_be_visible();item('prescricao/mais-acoes')
  route('/diagnostic');q.locator('#eg-diag-mode').select_option('audit');q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=90000)
  with q.expect_download() as dl:q.get_by_role('button',name='Exportar JSON',exact=True).click()
  f=out/'diagnostic.json';dl.value.save_as(f);j=json.loads(f.read_text())
  r['diagnosticIds']=[x['id'] for x in j['checks']];assert len(set(r['diagnosticIds']))==len(r["diagnosticIds"])==131
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True)
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('surfaces',len(r['steps']),'controls',sum(len(x['observed']['controls']) for x in r['steps']));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

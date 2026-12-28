"""Configurações reais: índice, versão, unidades não destrutivas e perfis de módulos."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup).resolve()
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def settings():route('/settings');q.reload();expect(q.locator('.eg-pro-app')).to_be_visible()
 def section(n):settings();q.get_by_role('button',name=re.compile(re.escape(n))).first.click()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def database():return q.evaluate('async()=>{const x=JSON.parse(await __EG_PRO__.exportBackup());return {stores:x.stores,legacy:x.legacy}}')
 try:
  settings();q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  before=database()
  categories=['Perfil profissional','Treino','Temporizadores e alertas','Plano e agenda','Métodos e progressão','Unidades e idioma','Equipamentos','Aparência e início','Módulos','Alunos','Relatórios e PDFs','Estatísticas','Importação e exportação','Dados e backup','Privacidade e segurança','Diagnóstico','Sobre e atualizações']
  visited=[]
  for n in categories:
   section(n);expect(q.get_by_role('heading',name=n,exact=True)).to_be_visible();visited.append(n)
  expect(q.get_by_text('EvoluGym 0.1-R241',exact=True)).to_be_visible();note('BASE-08',{'version':'0.1-R241','licenseVisible':True if 'AGPL-3.0' in q.locator('body').inner_text() else False})
  note('CFG-01',{'visited':visited,'count':len(visited)})
  for weight,dist in [('lb','mi'),('kg','km'),('lb','mi'),('kg','km')]:
   section('Unidades e idioma');q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)')).select_option(weight);q.locator('select').filter(has=q.get_by_role('option',name='Quilômetros (km)')).select_option(dist);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload();q.get_by_role('button',name=re.compile('Unidades e idioma')).click()
   expect(q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)'))).to_have_value(weight);expect(q.locator('select').filter(has=q.get_by_role('option',name='Quilômetros (km)'))).to_have_value(dist);assert database()==before
  note('CFG-04',{'changes':4,'originalStoresIdentical':True,'unitsRestored':['kg','km']})
  settings();q.get_by_role('button',name='Gerenciar módulos e backup').click();q.get_by_role('button',name='Essencial',exact=True).click()
  expect(q.locator('.eg-pro-sidebar .eg-pro-nav-link')).to_have_count(6)
  # Existing route access must not expose hidden module through navigation; inspect route response.
  core=q.locator('.eg-pro-sidebar .eg-pro-nav-link').all_text_contents();assert any('Prescrição' in x for x in core) and any('Treinamento' in x for x in core)
  blocked=[]
  for path in ['/programas','/agenda','/biblioteca']:
   route(path);expect(q.get_by_role('heading',name='Módulo desativado',exact=True)).to_be_visible();blocked.append(path)
  for path,heading in [('/home','Dashboard'),('/prescricao','Prescrição'),('/treinos','Treinamento'),('/personal-local','Alunos'),('/evolucao','Evolução e Estatísticas')]:
   route(path);assert q.get_by_role('heading',name='Módulo desativado',exact=True).count()==0
  settings();q.get_by_role('button',name='Gerenciar módulos e backup').click()
  q.get_by_role('button',name='Professional (9 módulos)').click();expect(q.locator('.eg-pro-sidebar .eg-pro-nav-link')).to_have_count(9)
  cb=q.get_by_role('checkbox',name='Agenda',exact=True);cb.uncheck();expect(q.locator('.eg-pro-sidebar .eg-pro-nav-link')).to_have_count(8)
  route('/agenda');expect(q.get_by_role('heading',name='Módulo desativado',exact=True)).to_be_visible()
  route('/agenda');q.reload();expect(q.get_by_role('heading',name='Módulo desativado',exact=True)).to_be_visible()
  settings();q.get_by_role('button',name='Recolher menu lateral').click();q.reload();expect(q.locator('.eg-pro-app')).to_have_attribute('data-sidebar','collapsed');expect(q.locator('.eg-pro-sidebar .eg-pro-nav-link')).to_have_count(8);assert database()==before
  q.get_by_role('button',name='Gerenciar módulos e backup').click();q.get_by_role('checkbox',name='Agenda',exact=True).check();expect(q.locator('.eg-pro-sidebar .eg-pro-nav-link')).to_have_count(9);q.get_by_role('button',name='Expandir menu lateral').click()
  note('CFG-07/08',{'modes':[6,9,8,9],'requiredCore':core,'blockedEssential':blocked,'customAgendaBlockedAfterReload':True,'sidebarPersisted':True,'originalStoresIdentical':database()==before})
  # Native opening and reset for units must not remove records
  section('Unidades e idioma');q.locator('select').filter(has=q.get_by_role('option',name='Libras (lb)')).select_option('lb');q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
  q.get_by_role('button',name='Restaurar padrões desta seção').click();expect(q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)'))).to_have_value('kg');assert database()==before
  note('reset de seção não destrutivo',True)
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

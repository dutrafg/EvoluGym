"""HTML portátil limpo e offline, nove rotas reais, deep links e navegação móvel."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[],'remoteRequests':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1366,'height':900},offline=True);q=ctx.new_page()
 def track(q):
  q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None);q.on('request',lambda x:r['remoteRequests'].append(x.url) if x.url.startswith(('https://','http://')) else None)
 track(q)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def heading(s):expect(q.locator('#eg-main-content h1').first).to_contain_text(s)
 try:
  route('/home');heading('Dashboard Operacional');expect(q.locator('article.eg-kpi-card').filter(has=q.get_by_text('Alunos ativos',exact=True)).locator('.eg-kpi-value')).to_have_text('0')
  for _ in range(3):q.reload();heading('Dashboard Operacional');expect(q.get_by_text(re.compile('Cadastre seu primeiro aluno'))).to_be_visible()
  note('BASE-02',{'reloads':3,'emptyStudents':True,'offline':not q.evaluate('()=>navigator.onLine')})
  pages=[('home','Dashboard Operacional'),('personal-local','Alunos'),('prescricao','Prescrição'),('programas','Programas e Periodização'),('treinos','Treinamento e Execução'),('agenda','Agenda, Aderência e Feedbacks'),('evolucao','Evolução e Estatísticas'),('biblioteca','Catálogo de Exercícios'),('settings','Configurações')]
  visited=[]
  for path,h in pages:
   nav=q.locator('.eg-pro-sidebar a.eg-pro-nav-link[href="#/'+path+'"]');nav.click();expect(q.locator('.eg-pro-page')).to_be_visible();heading(h);assert q.url.endswith('/'+path);visited.append({'path':path,'heading':q.locator('#eg-main-content h1').first.inner_text()})
  q.go_back();heading('Catálogo de Exercícios');q.go_forward();heading('Configurações')
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Offline portátil QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();link=q.locator('tbody tr').get_by_role('link',name='Perfil unificado');sid=link.get_attribute('href').split('/')[-1];link.click();heading('Offline portátil QA')
  q.get_by_role('link',name='Criar ficha').first.click() if q.get_by_role('link',name='Criar ficha',exact=True).count() else route('/prescricao?student='+sid)
  expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();pid=q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions"))[0].id')
  route('/aluno/'+sid+'?prescriptionId='+pid);expect(q.locator('.eg-focus-set-card').first).to_be_visible();card=q.locator('.eg-focus-set-card').filter(has_text=re.compile(r'Série \d+ \(Trabalho\)')).first;expect(card).to_be_visible();card.get_by_label(re.compile('Carga')).fill('22');card.get_by_label('Reps').fill('11');card.get_by_role('button',name='Concluir série').click();q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();q.reload();expect(q.locator('.eg-focus-set-card').first).to_be_visible();ss=q.evaluate('async()=> (await __EG_PRO__.getAll("sessions"))[0]');assert ss['studentId']==sid and ss['prescriptionId']==pid and ss['totalVolumeKg']==242 and not q.evaluate('()=>navigator.onLine'), {'sid':sid,'pid':pid,'student':ss['studentId'],'prescription':ss['prescriptionId'],'volume':ss['totalVolumeKg'],'online':q.evaluate('()=>navigator.onLine'),'exercise':ss.get('exercises',[{}])[0]}
  note('PWA-01',{'offline':True,'student':sid,'prescription':pid,'session':ss['id'],'volume':ss['totalVolumeKg'],'sets':ss['totalSetsDone'],'reload':True})
  route('/alunos/'+sid);heading('Offline portátil QA');route('/alunos/inexistente-qa');heading('Aluno não encontrado')
  route('/aluno/'+sid+'?prescriptionId=impossivel-qa');expect(q.get_by_role('heading',name='A ficha solicitada não está vigente')).to_be_visible();q.get_by_role('link',name='Abrir ficha vigente').click();expect(q.get_by_label('Selecionar ficha de prescrição')).to_have_value(pid)
  note('BASE-03',{'visited':visited,'backForward':True,'profileDeepLink':True,'invalidStudent':True,'invalidPrescription':True})
  note('UX-02',{'profileCorrect':True,'invalidStudent':True,'invalidPrescription':True,'recoveredPrescription':pid})
  note('BASE-05',{'errors':r['errors'][:],'remoteRequests':r['remoteRequests'][:],'offlineFlow':True})
  # Real touch-emulated mobile context; all primary and drawer links are distinct and usable.
  mobile=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,offline=True);q=mobile.new_page();track(q);route('/home')
  nav=q.get_by_role('navigation',name='Navegação inferior móvel');expect(nav).to_be_visible();primary=nav.locator('.eg-pro-bottom-item').all_text_contents();assert [x.strip() for x in primary]==['Início','Alunos','Prescrição','Treinamento','Mais'],primary
  nav.get_by_role('button',name='Mais').tap();drawer=q.get_by_role('dialog',name='Módulos adicionais');expect(drawer).to_be_visible();targets=drawer.get_by_role('link').evaluate_all('(els)=>els.map(x=>x.getAttribute("href"))');assert len(set(targets))==5
  drawer.get_by_role('link',name='Agenda').tap();heading('Agenda, Aderência e Feedbacks');expect(drawer).to_have_count(0);nav.get_by_role('button',name='Mais').tap();expect(drawer).to_be_visible();drawer.get_by_role('button',name='Fechar').tap();expect(drawer).to_have_count(0)
  nav.get_by_role('link',name='Alunos').tap();heading('Alunos');nav.get_by_role('link',name='Início').tap();heading('Dashboard Operacional')
  note('UX-01',{'primary':primary,'drawerRoutes':targets,'touchNavigation':True,'closedAfterSelect':True,'explicitClose':True})
 except Exception as e:__import__('traceback').print_exc();r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

from ui_r210 import open_catalog,presc_action
"""Fluxo canônico de Dashboard até ficha ABC direta e retorno; desktop/celular emulado."""
import argparse,json,hashlib,re,subprocess,time
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--oracle',required=True);p.add_argument('--mobile',action='store_true');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);oracle=json.loads(Path(a.oracle).read_text())
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[],'startedAt':datetime.now(timezone.utc).isoformat()}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':390 if a.mobile else 1366,'height':844 if a.mobile else 900},has_touch=a.mobile,is_mobile=a.mobile)
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def click(x):x.tap() if a.mobile else x.click()
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  route('/home');expect(q.get_by_role('heading',name='Dashboard Operacional')).to_be_visible();click(q.get_by_role('link',name='Ver alunos'));expect(q.get_by_role('heading',name='Alunos',exact=True)).to_be_visible()
  click(q.get_by_role('button',name='+ Novo aluno'));q.locator('#eg-new-stu-name').fill('Gabriel A QA');click(q.get_by_role('button',name='Cadastrar aluno'));expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  link=q.locator('tbody tr').filter(has_text='Gabriel A QA').get_by_role('link',name='Perfil unificado');sid=link.get_attribute('href').split('/')[-1];click(link);expect(q.get_by_role('heading',name='Gabriel A QA',exact=True)).to_be_visible()
  click(q.get_by_role('link',name='Abrir no Construtor 3.0'));expect(q.locator('#eg-presc-stu')).to_have_value(sid);q.locator('#eg-presc-name').fill('Gabriel ABC direto QA')
  while q.get_by_role('button',name='Remover',exact=True).count():click(q.get_by_role('button',name='Remover',exact=True).first)
  pk=open_catalog(q,"prescricao");expect(pk).to_be_visible();click(pk.get_by_role('button',name=re.compile('Mostrar todos')));ids=pk.locator('[data-catalog-id]').evaluate_all('(xs)=>xs.map(x=>x.dataset.catalogId)');assert len(ids)==532 and set(ids)=={x['id'] for x in oracle}
  picked=[]
  for i,g in enumerate(['Peitoral','Costas','Quadríceps']):
   if i:click(q.get_by_role('button',name='+ Dia',exact=True))
   pk.locator('select').first.select_option(g)
   items=pk.locator('[data-catalog-id]');expect(items.first).to_be_visible();selected=items.evaluate_all('(xs)=>xs.slice(0,7).map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))');assert len(selected)==7
   for item in selected:click(pk.locator('[data-catalog-id="'+item['id']+'"]').get_by_role('button',name='Adicionar '+item['name'],exact=True))
   picked.append([x['id'] for x in selected])
  click(q.get_by_role('button',name='Salvar ficha',exact=True));expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();doc=q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions"))[0]');assert doc['studentId']==sid and [[x['catalogId'] for x in d['exercises']] for d in doc['days']]==picked
  click(q.get_by_role('button',name='← Cancelar / Voltar',exact=True));expect(q.get_by_role('heading',name='Gabriel A QA',exact=True)).to_be_visible();assert q.url.endswith(sid)
  click(q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Treinos',exact=True));click(q.get_by_label('Subseções de Treinos').get_by_role('tab',name=re.compile('Fichas')));expect(q.get_by_text(doc['name'],exact=True)).to_be_visible()
  with q.expect_popup() as pp:click(q.get_by_role('button',name='PDF da ficha',exact=True))
  pg=pp.value;pg.wait_for_load_state();pdf=out/'ficha.pdf';pg.pdf(path=str(pdf),format='A4',print_background=True);txt=subprocess.check_output(['pdftotext',str(pdf),'-'],text=True);pg.close();assert 'Gabriel A QA' in txt and '0.1-R241' in txt
  route('/aluno/'+sid);expect(q.get_by_text('Atendimento Presencial',exact=True)).to_be_visible();expect(q.get_by_text(re.compile(doc['name'])).first).to_be_visible();q.reload();expect(q.get_by_text(re.compile(doc['name'])).first).to_be_visible();assert q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions"))[0]')==doc
  note('E2E-01',{'studentId':sid,'prescriptionId':doc['id'],'catalogCount':len(ids),'counts':[len(x) for x in picked],'selected':picked,'saved':True,'returnProfile':True,'training':True,'reload':True,'nativePDF':True,'viewport':[390,844] if a.mobile else [1366,900],'touchEmulated':a.mobile})
  q.screenshot(path=str(out/'training.png'))
 except Exception as e:r['failure']=repr(e);print(e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
r['endedAt']=datetime.now(timezone.utc).isoformat();(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

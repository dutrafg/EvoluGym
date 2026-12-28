from ui_r210 import open_catalog,presc_action
"""Todos os 11 métodos no editor e snapshot de execução, verifica recursos de agrupamento."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Métodos QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Métodos QA')
  # Start with eleven occurrences with distinct IDs, using real catalog.
  q.get_by_role('button',name='Remover',exact=True).click();pk=open_catalog(q,"prescricao");pk.locator('select').first.select_option('Peitoral');items=pk.locator('[data-catalog-id]');expect(items.first).to_be_visible()
  selected=items.evaluate_all('(xs)=>xs.slice(0,11).map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
  for x in selected:pk.locator('[data-catalog-id="'+x['id']+'"]').get_by_role('button',name='Adicionar '+x['name'],exact=True).click()
  methods=['tradicional','piramide_cresc','piramide_decr','dropset','restpause','cluster','biset','triset','superset','circuito','isometria']
  for i,m in enumerate(methods):
   tbl=q.locator('table.eg-table').nth(i);art=tbl.locator('../..');art.get_by_text('Método',exact=True).locator('..').locator('select').select_option(m)
   while tbl.locator('tbody tr').count()>1:tbl.get_by_role('button',name='Remover série').last.click()
   row=tbl.locator('tbody tr').first;row.locator('td').nth(2).locator('input').fill('30' if m=='isometria' else '10')
  # A partir da R234, uma única série não é pirâmide válida. Testar recusa real e corrigir.
  q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('pirâmide requer 2 a 10 séries efetivas')).first).to_be_visible()
  assert not q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions")).some(x=>x.name==="Métodos QA")')
  for i in [1,2]:
   tbl=q.locator('table.eg-table').nth(i);tbl.locator('../..').get_by_role('button',name='+ Adicionar série',exact=True).click();tbl.locator('tbody tr').last.locator('td').nth(2).locator('input').fill('8' if i==1 else '12')
  groupingControls=q.get_by_text(re.compile('Identificador do grupo|Grupo do método|Grupo de séries|Intervalo intra-série')).count()
  q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  doc=q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions"))[0]');prescribed=[x['method'] for x in doc['days'][0]['exercises']]
  assert prescribed==methods
  route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card')).to_have_count(1)
  for i,m in enumerate(methods):
   expect(q.get_by_text(re.compile('Exercício '+str(i+1)+'/11:'))).to_be_visible()
   count=2 if i in [1,2] else 1
   for j in range(count):q.locator('.eg-focus-set-card').nth(j).get_by_role('button',name='Concluir série').click()
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  snapshot=q.evaluate('async()=> (await __EG_PRO__.getAll("sessions"))[0]');executed=[x['method'] for x in snapshot['exercises']]
  note('FIC-07',{'prescribed':prescribed,'executed':executed,'expected':methods,'sets':snapshot['totalSetsDone'],'isometricDuration':snapshot['exercises'][-1]['sets'][0]['durationSec'],'groupingControls':groupingControls,'pyramidNegativeRejected':True,'groupFieldsPresent':any(any('group' in k.lower() or 'cluster' in k.lower() for k in ex) for ex in doc['days'][0]['exercises'])})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

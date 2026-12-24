from ui_r210 import open_catalog,presc_action
"""Catálogo e seleção múltipla em tela de celular, toque e teclado em Chromium emulado."""
import argparse,json,hashlib,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--oracle',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);oracle=json.loads(Path(a.oracle).read_text());r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,str(v)[:260],flush=True)
 def search(p,text):
  p.locator('input[type=search]').fill(text);more=p.get_by_role('button',name=re.compile('Mostrar todos'))
  if more.count():more.click()
 def rows(p):return p.locator('[data-catalog-id]').evaluate_all('(xs)=>xs.map(x=>x.dataset.catalogId)')
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').tap();q.locator('#eg-new-stu-name').fill('Catálogo celular QA');q.get_by_role('button',name='Cadastrar aluno').tap();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Ficha multisseleção QA');q.get_by_role('button',name='Remover',exact=True).tap()
  pick=open_catalog(q,"prescricao");expect(pick).to_be_visible()
  # Equipment filter matches independent frozen R191 catalogue for each equipment.
  eq=pick.locator('select').nth(1);counts=[]
  for label in sorted({x['equipment'] for x in oracle}):
   eq.select_option(label);more=pick.get_by_role('button',name=re.compile('Mostrar todos'))
   if more.count():more.tap()
   ids=sorted(rows(pick));wanted=sorted(x['id'] for x in oracle if x['equipment']==label);assert ids==wanted,(label,len(ids),len(wanted))
   counts.append({'equipment':label,'expected':len(wanted),'actual':len(ids)})
  eq.select_option('');note('CAT-15',{'filterCounts':counts,'allMatch':True})
  # Load all by touch, scroll last exercise, alternate keyboard search rapidly.
  search(pick,'');more=pick.get_by_role('button',name=re.compile('Mostrar todos'))
  if more.count():more.tap()
  ids=rows(pick);assert set(ids)=={x['id'] for x in oracle} and len(ids)==532
  last=pick.locator('[data-catalog-id]').last;last.scroll_into_view_if_needed();expect(last).to_be_in_viewport()
  text=pick.locator('input[type=search]');cases=[]
  for term,id_ in [('Supino reto','0025'),('Corrida','0685'),('Barra fixa assistida','0017'),('Remada unilateral','1236')]:
   text.focus();text.press('Control+a');text.press_sequentially(term,delay=7);expect(pick.locator(f'[data-catalog-id="{id_}"]')).to_be_visible();cases.append({'term':term,'id':id_})
  note('CAT-19',{'allCount':len(ids),'idsExact':True,'lastInViewport':True,'keyboardQueries':cases,'mobileWidth':390,'touchEmulated':True})
  # Similar names across three distinct IDs; toggle via touch, uncheck one, insert two.
  search(pick,'Supino');chosen=['0025','0151','0577']
  for id_ in chosen:pick.locator(f'[data-catalog-id="{id_}"] input[type=checkbox]').tap()
  expect(pick.get_by_role('button',name='Inserir (3)')).to_be_visible();pick.locator('[data-catalog-id="0151"] input[type=checkbox]').tap();expect(pick.get_by_role('button',name='Inserir (2)')).to_be_visible();pick.get_by_role('button',name='Inserir (2)').tap();expect(pick.get_by_role('button',name=re.compile('Inserir'))).to_have_count(0)
  # Add actual cardio, unilateral and assisted variants by ID.
  for id_,term in [('0685','Corrida'),('1236','Remada unilateral'),('0017','Barra fixa assistida')]:
   search(pick,term);row=pick.locator(f'[data-catalog-id="{id_}"]');row.get_by_role('button',name=re.compile('Adicionar')).tap()
  q.get_by_role('button',name='Salvar ficha',exact=True).tap();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();doc=q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions"))[0]');exercises=doc['days'][0]['exercises'];savedIds=[x['catalogId'] for x in exercises]
  assert savedIds==['0025','0577','0685','1236','0017'],savedIds
  note('CAT-16',{'selected':chosen,'deselected':'0151','savedFirstTwo':savedIds[:2],'noDeselected':True})
  note('CAT-17',{'cardio':exercises[2],'unilateral':exercises[3],'assisted':exercises[4]})
  assert exercises[2]['block']=='cardiovascular' and exercises[3]['unilateral'] and exercises[4]['assisted']
  q.reload();expect(q.locator('#eg-presc-name')).to_have_value('Ficha multisseleção QA');assert q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions"))[0]')==doc
  if not q.locator('#eg-presc-name').is_visible():q.get_by_role('button',name=re.compile('Editar dados da ficha')).tap()
  q.locator('#eg-presc-name').fill('Alteração descartada QA');q.get_by_role('button',name='← Cancelar / Voltar').tap();q.get_by_role('button',name='Descartar e sair').tap();route('/prescricao?student='+sid+'&prescriptionId='+doc['id']);expect(q.locator('#eg-presc-name')).to_have_value('Ficha multisseleção QA');assert q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions"))[0]')==doc
  note('FIC-22',{'mobileWidth':390,'typed':True,'touchEmulated':True,'catalogFull':True,'savedIds':savedIds,'reloadPreserved':True,'cancelPreserved':True})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

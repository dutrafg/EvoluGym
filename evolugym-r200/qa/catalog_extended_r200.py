from ui_r210 import open_catalog,presc_action
"""Catálogo real: IDs, busca, favoritos, filtros e personalizado homônimo."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--oracle',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);base=json.loads(Path(a.oracle).read_text());baseIds={x['id'] for x in base}
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page()
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def enter(ctx):
  route({'biblioteca':'/biblioteca','prescricao':'/prescricao','programas':'/programas'}[ctx])
  if ctx=='programas':q.get_by_role('heading',name='Divisão ABC Clássica').locator('..').locator('..').get_by_role('button',name='Editar',exact=True).click()
  picker=open_catalog(q,ctx);expect(picker).to_be_visible();return picker
 def search(picker,t):
  picker.locator('input[type=search],#eg-cat-search').first.fill(t)
  q.wait_for_timeout(100)
  more=picker.get_by_role('button',name=re.compile('Mostrar todos'))
  if more.count():more.click()
  return picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)')
 try:
  picker=enter('biblioteca')
  for i in [0,len(base)//2,len(base)-1]:
   item=base[i];ids=search(picker,item['name']);assert item['id'] in ids;note('busca '+str(i),{'id':item['id'],'name':item['name'],'found':ids})
  assert search(picker,'00099 inexistente QA')==[];expect(picker.get_by_text(re.compile('Nenhum exercício corresponde'))).to_be_visible();picker.get_by_role('button',name='Limpar filtros').click();expect(picker.locator('[data-catalog-id]')).to_have_count(30)
  ids=search(picker,'  TRÍCEPS  ');assert len(ids)==92;note('filtros e estado vazio',{'spacesUpperAccent':len(ids),'clearCount':30,'empty':0})
  picker.get_by_role('button',name='Limpar filtros').click()
  # Verificar todos os grupos e equipamentos pelo catálogo de referência, independentemente.
  for field,selector in [('primary','#eg-cat-group'),('equipment','#eg-cat-equip')]:
   sel=picker.locator(selector)
   if not sel.count():sel=picker.locator('select').nth(1)
   actual={}
   for val in sorted(set(x[field] for x in base)):
    sel.select_option(val);more=picker.get_by_role('button',name=re.compile('Mostrar todos'))
    if more.count():more.click()
    ids=picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)')
    expected=sorted(x['id'] for x in base if x[field]==val);assert sorted(ids)==expected,(field,val,len(ids),len(expected))
    actual[val]=len(ids)
   sel.select_option('');note('filtros '+field,actual)
  # Criar homônimo de exercício existente, verificar IDs estáveis por UI.
  picker.get_by_role('button',name='+ Novo exercício personalizado').click()
  form=picker.locator('form');form.get_by_placeholder('Ex.: Supino articulado convergente').fill('Supino reto com barra')
  form.get_by_role('button',name='Salvar exercício').click();expect(q.get_by_text(re.compile('Exercício personalizado salvo'))).to_be_visible()
  custom=q.evaluate('async()=>await __EG_PRO__.getAll("custom_exercises")');assert len(custom)==1;cid=custom[0]['id'];ids=search(picker,'Supino reto com barra');assert '0025' in ids and cid in ids and cid not in baseIds
  picker.locator('[data-catalog-id="'+cid+'"]').get_by_role('button',name='Favoritar Supino reto com barra').click()
  expect(picker.locator('[data-catalog-id="'+cid+'"]').get_by_role('button',name='Remover Supino reto com barra dos favoritos')).to_be_visible()
  for context in ['biblioteca','prescricao','programas']:
   picker=enter(context);ids=search(picker,'Supino reto com barra');assert '0025' in ids and cid in ids
   fav=picker.get_by_role('button',name=re.compile('Fav\.|Favoritos')).filter(has_not_text='Supino');fav.first.click()
   ids=picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)');assert ids==[cid],(context,ids)
   note('favorito e homônimo '+context,{'customId':cid,'baseId':'0025','favIds':ids})
  picker=enter('biblioteca');ids=search(picker,'Supino reto com barra');picker.locator('[data-catalog-id="'+cid+'"]').get_by_role('button',name='Remover Supino reto com barra dos favoritos').click();q.reload();picker=q.locator('[data-eg-catalog-picker="biblioteca"]');search(picker,'Supino reto com barra');expect(picker.locator('[data-catalog-id="'+cid+'"]').get_by_role('button',name='Favoritar Supino reto com barra')).to_be_visible()
  # Inventário completo pós personalização (532 base + um ID novo).
  picker.get_by_role('button',name='Limpar filtros').click();picker.get_by_role('button',name='Mostrar todos (533)').click();allids=picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)')
  assert len(allids)==len(set(allids))==533 and set(allids)==baseIds|{cid};note('inventário personalizado',{'catalogIds':allids,'newId':cid,'unfavoritePersisted':True})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

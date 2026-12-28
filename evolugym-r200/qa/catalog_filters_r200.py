from ui_r210 import open_catalog,presc_action
"""Comparação independente das categorias, equipamentos, grupos e busca direta nos três consumidores."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--baseline',default='EvoluGym-R191-CANDIDATA.html');p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();baseline=Path(a.baseline).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'baselineHash':hashlib.sha256(baseline.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page()
 q.goto(baseline.as_uri()+'#/biblioteca');q.wait_for_function('window.egProCatalogService');oracle=q.evaluate('()=>egProCatalogService.getAll().map(x=>({id:x.id,name:x.name,muscle:x.muscle,equipment:x.equipment,movement:x.movement}))');assert len(oracle)==532;q.close()
 (out/'oracle.json').write_text(json.dumps(oracle,ensure_ascii=False))
 q=b.new_page(viewport={'width':1360,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def enter(ctx):
  route({'biblioteca':'/biblioteca','prescricao':'/prescricao','programas':'/programas'}[ctx])
  if ctx=='programas':q.get_by_role('heading',name='Divisão ABC Clássica').locator('..').locator('..').get_by_role('button',name='Editar',exact=True).click()
  p=open_catalog(q,ctx);expect(p).to_be_visible();return p
 def ids(p):
  more=p.get_by_role('button',name=re.compile('Mostrar todos'))
  if more.count():more.click()
  return p.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)')
 try:
  for ctx in ['biblioteca','prescricao','programas']:
   p=enter(ctx);selectors={'muscle':p.locator('select').nth(0),'equipment':p.locator('select').nth(1),'movement':p.get_by_label(re.compile('Padrão de movimento'))}
   proof={}
   for field,sel in selectors.items():
    for value in sorted({x[field] for x in oracle}):
     sel.select_option(value);actual=ids(p);expected=sorted(x['id'] for x in oracle if x[field]==value);assert sorted(actual)==expected,(ctx,field,value,len(actual),len(expected))
     proof[field+':'+value]=len(actual)
    sel.select_option('')
   # Combined independent intersection from frozen R191.
   item=next(x for x in oracle if x['muscle']=='Tríceps' and x['equipment']=='Polia')
   for f in selectors:selectors[f].select_option(item[f])
   actual=ids(p);expected=sorted(x['id'] for x in oracle if all(x[f]==item[f] for f in selectors));assert sorted(actual)==expected
   for sel in selectors.values():sel.select_option('')
   direct=[]
   for index in [0,266,531]:
    x=oracle[index];p.locator('input[type=search],#eg-cat-search').first.fill(x['name']);found=ids(p);assert x['id'] in found
    if ctx!='biblioteca':
     loc=q.get_by_text(re.compile(r'^\d+\. '+re.escape(x['name'])+'$'))
     before=loc.count() if ctx=='prescricao' else q.get_by_role('textbox',name=re.compile('Nome do exercício')).evaluate_all('(xs)=>xs.map(x=>x.value)').count(x['name'])
     p.locator('[data-catalog-id="'+x['id']+'"]').get_by_role('button',name='Adicionar '+x['name'],exact=True).click()
     if ctx=='prescricao':expect(loc).to_have_count(before+1)
     else:assert q.get_by_role('textbox',name=re.compile('Nome do exercício')).evaluate_all('(xs)=>xs.map(x=>x.value)').count(x['name'])==before+1
    direct.append({'id':x['id'],'name':x['name'],'foundIds':found,'added':ctx!='biblioteca'})
   r['steps'].append({'step':ctx,'observed':{'filterCounts':proof,'combinedIds':actual,'direct':direct}});print(ctx,len(proof),len(actual),flush=True)
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

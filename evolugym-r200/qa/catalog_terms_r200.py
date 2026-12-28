from ui_r210 import open_catalog,presc_action
"""Busca de variações: oráculo de nomes do R191 e consultas compostas em três consumidores."""
import argparse,json,hashlib,re,unicodedata,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--oracle',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);oracle=json.loads(Path(a.oracle).read_text())
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
norm=lambda x:''.join(c for c in unicodedata.normalize('NFD',x.lower()) if unicodedata.category(c)!='Mn')
terms=['pulley','corda','testa','francês','frances','tríceps corda','testa barra','frances barra','pulley barra']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 try:
  aggregate={}
  for ctx in ['biblioteca','prescricao','programas']:
   q.goto(app.as_uri()+'#/'+ctx);expect(q.locator('.eg-pro-app')).to_be_visible()
   if ctx=='programas':q.get_by_role('heading',name='Divisão ABC Clássica').locator('..').locator('..').get_by_role('button',name='Editar',exact=True).click()
   picker=open_catalog(q,ctx);expect(picker).to_be_visible();proof=[]
   for term in terms:
    picker.locator('input[type=search],#eg-cat-search').first.fill(term)
    more=picker.get_by_role('button',name=re.compile('Mostrar todos'))
    if more.count():more.click()
    ids=sorted(picker.locator('[data-catalog-id]').evaluate_all('(xs)=>xs.map(x=>x.dataset.catalogId)'))
    required=sorted(x['id'] for x in oracle if all(t in norm(x['name']) for t in norm(term).split()))
    assert required and set(required)<=set(ids),(ctx,term,required,ids)
    assert len(ids)==len(set(ids))
    if term in aggregate:assert aggregate[term]==ids,(ctx,term)
    else:aggregate[term]=ids
    proof.append({'query':term,'required':required,'returned':ids})
   assert aggregate['frances']==aggregate['francês'];r['steps'].append({'step':ctx,'observed':proof})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

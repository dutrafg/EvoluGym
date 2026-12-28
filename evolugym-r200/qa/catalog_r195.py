from ui_r210 import open_catalog,presc_action
"""Comparação de cada consumidor visual com o conjunto congelado da R191."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--baseline',default='EvoluGym-R191-CANDIDATA.html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
records=[];errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 base=b.new_page();base.goto(Path(a.baseline).resolve().as_uri()+'#/biblioteca');base.wait_for_function('window.egProCatalogService && egProCatalogService.getAll().length===532')
 oracle=base.evaluate('()=>egProCatalogService.getAll().map(e=>({id:String(e.id),name:e.name,primary:e.primaryMuscle||e.muscle,equipment:e.equipment}))')
 canonical={e['id'] for e in oracle};assert len(canonical)==532
 (out/'baseline.json').write_text(json.dumps(oracle,ensure_ascii=False,indent=2));base.close()
 q=b.new_page();q.on('pageerror',lambda e:errors.append(str(e)));q.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 def route(r):
  q.goto(app.as_uri()+'#'+r);q.wait_for_selector('.eg-pro-app')
 def ids(picker):return picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(x=>x.dataset.catalogId)')
 for ctx,r,cid in [('biblioteca','/biblioteca','CAT-02'),('prescricao','/prescricao','CAT-03'),('programas','/programas','CAT-04')]:
  before=len(errors)
  try:
   route(r)
   if ctx=='programas':
    q.get_by_role('heading',name='Divisão ABC Clássica').locator('..').locator('..').get_by_role('button',name='Editar',exact=True).click()
   picker=open_catalog(q,ctx)
   expect(picker).to_be_visible()
   q.get_by_role('button',name='Mostrar todos (532)').click()
   shown=ids(picker)
   assert len(shown)==len(set(shown))==532 and set(shown)==canonical,{'count':len(shown),'missing':sorted(canonical-set(shown))[:20],'extra':sorted(set(shown)-canonical)[:20]}
   assert len(errors)==before,errors[before:]
   lastName=picker.locator('[data-catalog-id]').last.locator('strong').inner_text()
   if ctx in ['prescricao','programas']:
    picker.locator('[data-catalog-id]').last.get_by_role('button',name='Adicionar '+lastName,exact=True).click()
    if ctx=='programas':
     assert lastName in q.get_by_role('textbox',name=re.compile('Nome do exercício')).evaluate_all('(xs)=>xs.map(x=>x.value)')
    else:
     expect(q.get_by_text(re.compile(r'^\d+\. '+re.escape(lastName)+'$'))).to_be_visible()
   records.append({'caseId':cid,'status':'PASS','count':len(shown),'ids':shown,'last':shown[-1],'lastName':lastName,'lastSelectable':ctx in ['prescricao','programas']})
   search=picker.locator('input[type=search],#eg-cat-search').first
   accents={}
   for term in ['tríceps','triceps']:
    search.fill(term);q.wait_for_timeout(150)
    more=picker.get_by_role('button',name=re.compile('Mostrar todos'))
    if more.count():more.click()
    accents[term]=ids(picker)
   assert set(accents['tríceps'])==set(accents['triceps']) and len(accents['tríceps'])==92, {k:len(v) for k,v in accents.items()}
   records.append({'caseId':'CAT-05-'+ctx,'status':'PASS','queryIds':accents})
   search.fill('')
   q.wait_for_timeout(100);picker.locator('select').first.select_option('Tríceps')
   more=picker.get_by_role('button',name=re.compile('Mostrar todos'))
   if more.count():more.click()
   triceps=ids(picker);assert len(triceps)==36,len(triceps)
   records.append({'caseId':'CAT-06-'+ctx,'status':'PASS','ids':triceps})
   q.screenshot(path=str(out/(ctx+'.png')))
  except Exception as e:
   records.append({'caseId':cid,'status':'FAIL','reason':str(e),'errors':errors[before:]});q.screenshot(path=str(out/(ctx+'-failure.png')))
  print(ctx,[(x['caseId'],x['status']) for x in records],flush=True)
 b.close()
(out/'result.json').write_text(json.dumps({'revisionHash':hashlib.sha256(app.read_bytes()).hexdigest(),'baselineHash':hashlib.sha256(Path(a.baseline).read_bytes()).hexdigest(),'cases':records,'console':errors},ensure_ascii=False,indent=2))
raise SystemExit(2 if errors or any(x['status']=='FAIL' for x in records) else 0)

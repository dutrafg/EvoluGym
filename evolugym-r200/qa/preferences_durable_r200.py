"""Preferências de unidades persistidas e recuperadas após perda de cache local."""
import argparse,json,hashlib,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 key='evolugym-personal-settings-v1'
 def route():
  q.goto(app.as_uri()+'#/settings');q.reload();expect(q.locator('.eg-pro-app')).to_be_visible();q.get_by_role('button',name=re.compile('Unidades e idioma')).click()
 def stored():return q.evaluate('(k)=>JSON.parse(localStorage.getItem(k)||"null")',key)
 def journal():return q.evaluate('''async()=>await new Promise((ok,no)=>{const r=indexedDB.open("EvoluGymProV2");r.onsuccess=()=>{const db=r.result,x=db.transaction("active_draft").objectStore("active_draft").get("preferences");x.onsuccess=()=>{db.close();ok(x.result?.settings)};x.onerror=no};r.onerror=no})''')
 try:
  proofs=[]
  for weight,dist in [('lb','mi'),('kg','km'),('lb','mi')]:
   route();q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)')).select_option(weight);q.locator('select').filter(has=q.get_by_role('option',name='Quilômetros (km)')).select_option(dist);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
   saved=stored();assert saved==journal();assert (saved['weightUnit'],saved['distanceUnit'])==(weight,dist)
   q.evaluate('(k)=>localStorage.removeItem(k)',key);assert stored() is None;q.reload();expect(q.locator('.eg-pro-app')).to_be_visible();q.get_by_role('button',name=re.compile('Unidades e idioma')).click()
   expect(q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)'))).to_have_value(weight);expect(q.locator('select').filter(has=q.get_by_role('option',name='Quilômetros (km)'))).to_have_value(dist);assert stored()==saved
   proofs.append({'weight':weight,'distance':dist,'journalEqual':True,'cacheMissingBeforeReload':True,'restoredExact':True})
  r['steps'].append({'step':'preferencesDurable','observed':proofs});print(proofs,flush=True)
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

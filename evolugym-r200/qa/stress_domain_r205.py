"""Mede domínio e persistência pelo motor da Central, sem gravar a base real."""
import argparse,hashlib,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.goto(app.as_uri()+'#/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
 try:
  for n in [100,1000,10000,50000]:
   data=q.evaluate('async n=>await __egProDiag.runSyntheticStress(n)',n)
   expected=sum((20+i%11)*(6+i%7) for i in range(n))
   assert data['status']=='PASS' and data['written']==data['readCount']==data['restoredCount']==n and data['profiles']==data['prescriptions']==50
   assert data['expectedVol']==data['engineVolume']==data['volume']==expected and data['restoredEqual'] and data['rollbackPreserved'] and data['isolated']
   assert len(data['assertions'])==13 and all(x['resultado'] for x in data['assertions'])
   r['steps'].append({'step':str(n),'observed':data});print(n,{k:v for k,v in data.items() if k!='assertions'},flush=True)
  dbs=q.evaluate('async()=>await indexedDB.databases()');assert not any('Stress_' in x.get('name','') for x in dbs)
  r['cleanup']=True
 except Exception as e:r['failure']=str(e) or repr(e);print('FAIL',r['failure'])
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if 'failure' in r or r['errors'] else 0)

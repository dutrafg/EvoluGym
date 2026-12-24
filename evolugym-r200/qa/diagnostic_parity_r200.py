"""Executa diagnósticos originais em seus HTMLs isolados e compara IDs com R200.
Resultado antigo não implica homologação: preservar status e observar ausência/duplicação."""
import argparse,hashlib,json,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--prior165',required=True);p.add_argument('--prior175',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 for ver,path in [('R165',Path(a.prior165)),('R175',Path(a.prior175)),('R200',app)]:
  q=b.new_page(accept_downloads=True);q.on('pageerror',lambda e:r['errors'].append(ver+': '+str(e)))
  try:
   q.goto(path.resolve().as_uri()+'#/diagnostic');expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_visible()
   q.locator('select').first.select_option('audit');q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=180000)
   with q.expect_download() as dl:q.get_by_role('button',name='Exportar JSON',exact=True).click()
   f=out/(ver+'.json');dl.value.save_as(f);d=json.loads(f.read_text());print(ver,d.keys(),flush=True)
   if ver=='R175':
    extra=q.evaluate('async()=>await window.__egProQA.runExtraDiagnostics(()=>{})');(out/'R175-pro.json').write_text(json.dumps(extra,ensure_ascii=False,indent=2));print('Pro',len(extra),str(extra)[:250],flush=True)
   r['steps'].append({'step':ver,'observed':{'hash':hashlib.sha256(path.read_bytes()).hexdigest(),'file':str(f.name),'keys':list(d)}})
  except Exception as e:r['failure']=ver+': '+repr(e);print('FAIL',r['failure'],flush=True)
  finally:q.close()
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

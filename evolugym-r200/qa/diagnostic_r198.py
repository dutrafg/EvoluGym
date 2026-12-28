"""Central real: modos, exportação e estresse nativo em contexto isolado."""
import argparse,json,re,time,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);result={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'modes':[],'stress':[],'console':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(accept_downloads=True)
 q.on('pageerror',lambda e:result['console'].append(str(e)));q.on('console',lambda m:result['console'].append(m.text) if m.type=='error' else None)
 q.goto(app.as_uri()+'#/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
 before=q.evaluate('async()=>await indexedDB.databases()')
 try:
  for mode in ['quick','full','audit']:
   q.locator('#eg-diag-mode').select_option(mode);q.get_by_role('button',name='Executar diagnóstico').click()
   expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000)
   with q.expect_download() as d:q.get_by_role('button',name='Exportar JSON').click()
   path=out/(mode+'.json');d.value.save_as(path);report=json.loads(path.read_text());print(mode,report.keys(),flush=True)
   with q.expect_download() as d:q.get_by_role('button',name='Exportar Markdown').click()
   d.value.save_as(out/(mode+'.md'))
   result['modes'].append({'mode':mode,'reportKeys':list(report),'summary':report.get('summary',report.get('counts'))})
  for n in [100,1000,10000,50000]:
   formatted=f'{n:,}'.replace(',','.');q.get_by_role('button',name=formatted,exact=True).click()
   start=time.monotonic();q.get_by_role('button',name=f'Executar estresse ({formatted})').click()
   expect(q.get_by_role('button',name=f'Executar estresse ({formatted})')).to_be_enabled(timeout=180000)
   observed=q.get_by_text(re.compile('Status: .*Gravados:')).inner_text()
   assert 'Status: PASS' in observed and f'Gravados: {n}' in observed and f'Lidos: {n}' in observed,observed
   result['stress'].append({'records':n,'observed':observed,'elapsedMs':round((time.monotonic()-start)*1000)});print(n,observed,flush=True)
  q.screenshot(path=str(out/'diagnostic.png'))
 except Exception as e:result['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
 finally:
  result['dbBefore']=before;result['dbAfter']=q.evaluate('async()=>await indexedDB.databases()');b.close()
 (out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
raise SystemExit(2 if result.get('failure') or result['console'] else 0)

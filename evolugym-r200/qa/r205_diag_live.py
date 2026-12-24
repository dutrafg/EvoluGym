"""Executa Central pela UI real em HTTP isolado; exporta JSON e Markdown."""
import argparse,hashlib,json,collections,threading,http.server,functools
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--pwa',default='pwa');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');p.add_argument('--modes',nargs='+',default=['quick','full','audit']);a=p.parse_args()
root=Path(a.pwa).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/';r={'sha256':hashlib.sha256((root/'index.html').read_bytes()).hexdigest(),'modes':{},'console':[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True);q=ctx.new_page()
  q.on('pageerror',lambda e:r['console'].append(str(e)));q.on('console',lambda m:r['console'].append(m.text) if m.type=='error' else None)
  q.goto(base+'#/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible(timeout=30000)
  q.wait_for_function('!!navigator.serviceWorker.controller',timeout=30000)
  for mode in a.modes:
   q.locator('#eg-diag-mode').select_option(mode);q.get_by_role('button',name='Executar diagnóstico').click()
   expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=180000)
   with q.expect_download() as d:q.get_by_role('button',name='Exportar JSON',exact=True).click()
   path=out/(mode+'.json');d.value.save_as(path);report=json.loads(path.read_text())
   with q.expect_download() as d:q.get_by_role('button',name='Exportar Markdown',exact=True).click()
   d.value.save_as(out/(mode+'.md'))
   stats=collections.Counter(c['status'] for c in report['checks']);assert not report['cancelled'] and len({c['id'] for c in report['checks']})==report['total']==sum(stats.values())
   r['modes'][mode]={'total':report['total'],'counts':dict(stats),'notPass':[{k:c.get(k) for k in ['id','status','observed','error']} for c in report['checks'] if c['status']!='PASS']}
   print(mode,report['total'],dict(stats),flush=True)
  q.screenshot(path=str(out/'diagnostico.png'));b.close()
except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
finally:srv.shutdown();(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
raise SystemExit(2 if r.get('failure') or r['console'] else 0)

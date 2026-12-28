"""Instalação técnica e reabertura offline em Chromium, sem afirmar instalação física."""
import argparse, http.server, threading, json, hashlib
from pathlib import Path
from functools import partial
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--pwa',default='pwa');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
root=Path(a.pwa).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
class Server(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}/';result={'hash':hashlib.sha256((root/'index.html').read_bytes()).hexdigest(),'console':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);ctx=b.new_context();q=ctx.new_page()
 q.on('pageerror',lambda e:result['console'].append(str(e)));q.on('console',lambda m:result['console'].append(m.text) if m.type=='error' else None)
 try:
  q.goto(url+'#/home');expect(q.get_by_role('heading',name='Dashboard Operacional')).to_be_visible()
  q.wait_for_function('navigator.serviceWorker.controller !== null',timeout=30000)
  result['sw']=q.evaluate('async()=>({script:navigator.serviceWorker.controller.scriptURL,caches:await caches.keys(),manifest:document.querySelector("link[rel=manifest]").href})')
  cd=ctx.new_cdp_session(q)
  result['installability']=cd.send('Page.getInstallabilityErrors');assert not result['installability']['installabilityErrors'],result
  q.goto(url+'#/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Aluno offline QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.close();ctx.set_offline(True);q=ctx.new_page();q.on('pageerror',lambda e:result['console'].append(str(e)));q.goto(url+'#/personal-local');expect(q.get_by_text('Aluno offline QA',exact=True)).to_be_visible()
  result['reopenedOffline']=True
  q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Segundo offline QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.get_by_text('Segundo offline QA',exact=True)).to_be_visible();expect(q.get_by_text('Aluno offline QA',exact=True)).to_be_visible()
  result['createdOfflinePersisted']=True;q.screenshot(path=str(out/'offline.png'))
 except Exception as e: result['failure']=(str(e) or repr(e))
 finally:b.close()
s.shutdown();(out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(result)
raise SystemExit(2 if result.get('failure') or result['console'] else 0)

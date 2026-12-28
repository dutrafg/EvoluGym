"""Manifesto, ícones e escopo verificados no browser e via arquivos reais; não equivale à instalação física."""
import argparse,http.server,threading,json,hashlib,io
from pathlib import Path
from functools import partial
from PIL import Image
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--pwa',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();root=Path(a.pwa).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
class Server(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{s.server_port}/';r={'hash':hashlib.sha256((root/'index.html').read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page()
 try:
  q.goto(url+'#/home');expect(q.get_by_role('heading',name='Dashboard Operacional')).to_be_visible();q.wait_for_function('navigator.serviceWorker.controller!==null')
  loaded=q.evaluate('''async()=>{const l=document.querySelector('link[rel=manifest]'),m=await(await fetch(l.href)).json(),reg=await navigator.serviceWorker.ready,assets=[];for(const i of m.icons){const u=new URL(i.src,l.href).href,r=await fetch(u);assets.push({url:u,status:r.status,type:r.headers.get("content-type")})}return {manifest:m,manifestUrl:l.href,scope:reg.scope,start:new URL(m.start_url,l.href).href,controller:navigator.serviceWorker.controller.scriptURL,cache:await caches.keys(),assets,secure:isSecureContext}}''')
  m=loaded['manifest'];assert loaded['scope']==url and loaded['start']==url+'index.html' and loaded['secure'];assert m['display']=='standalone' and len(m['icons'])==4 and loaded['cache']==['evolugym-r241-v1']
  sizes=[]
  for icon,asset in zip(m['icons'],loaded['assets']):
   assert asset['status']==200
   f=root/icon['src'];assert f.is_file()
   if icon['type']=='image/png':
    w,h=Image.open(f).size;assert f'{w}x{h}'==icon['sizes'];sizes.append([w,h])
   else:assert '<svg' in f.read_text()
  cd=q.context.new_cdp_session(q);install=cd.send('Page.getInstallabilityErrors');assert install['installabilityErrors']==[]
  r['steps'].append({'step':'PWA-02','observed':{'manifest':m,'scopeCorrect':True,'startCorrect':True,'secureContext':True,'icons':sizes,'allFourFetched':True,'cache':loaded['cache'],'controller':loaded['controller'],'installabilityErrors':[]}})
 except Exception as e:r['failure']=repr(e)
 finally:b.close()
s.shutdown();(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') else 0)

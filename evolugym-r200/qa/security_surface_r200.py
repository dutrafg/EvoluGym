"""Inventário de recursos estáticos e requisições na UI online, sem usar dados reais."""
import argparse,json,hashlib,re
from pathlib import Path
from html.parser import HTMLParser
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
class Assets(HTMLParser):
 def __init__(self):super().__init__();self.external=[]
 def handle_starttag(self,tag,attrs):
  attr=dict(attrs)
  if tag in ('script','link','iframe','img','video','audio','object','embed') and any(str(attr.get(k,'')).startswith(('http:','https:','//')) for k in ('src','href','data')):self.external.append({'tag':tag,'attrs':attr})
parser=Assets();parser.feed(app.read_text());requests=[];visited=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900})
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 q.route(re.compile('^https?://'),lambda route:(requests.append({'url':route.request.url,'type':route.request.resource_type}),route.abort()))
 try:
  for path in ['home','personal-local','prescricao','programas','treinos','agenda','evolucao','biblioteca','settings','diagnostic']:
   q.goto(app.as_uri()+'#/'+path);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(150)
   controls=q.locator('button:visible,a:visible').all_text_contents()
   destructive=[x for x in controls if re.search(r'limpar banco|apagar todos os alunos|resetar banco|destruir dados|injetar falha|mutante QA',x,re.I)]
   visited.append({'route':path,'heading':q.locator('h1').first.inner_text(),'destructiveQAControls':destructive})
  permissions=q.evaluate('''async()=>{let d={};for(const name of ['camera','microphone','geolocation','notifications']){try{d[name]=(await navigator.permissions.query({name})).state}catch(e){d[name]='unsupported'}}return d}''')
  # APIs locais são inspecionáveis no console, não fronteira de autenticação; o app local não tem login.
  debug=q.evaluate('()=>typeof window.__EG_PRO__==="object"?Object.keys(window.__EG_PRO__).sort():[]')
  note={'externalStaticAssets':parser.external,'remoteRequests':requests,'visited':visited,'permissions':permissions,'debugApiKeys':debug,'risk':'API local visível ao devtools da mesma origem; não é autenticação nem API remota. Perfil do navegador deve ser protegido. Diagnóstico usa dados sintéticos em base descartável.'}
  r['steps'].append({'step':'SEC-04','observed':note})
 except Exception as e:r['failure']=repr(e);print(e,flush=True)
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

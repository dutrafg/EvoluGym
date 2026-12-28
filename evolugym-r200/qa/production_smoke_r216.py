"""Smoke de produção em contexto vazio; não acessa dados reais do proprietário."""
import os,json,re
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
r={'url':'https://evolugym-teste.vercel.app/','routes':[],'errors':[]}
try:
 with sync_playwright() as p:
  proxy=os.getenv('HTTPS_PROXY') or os.getenv('https_proxy')
  opts={}
  if proxy:
   r['environment']='proxy de teste com CA não confiada por Chromium; TLS curl validado separadamente; ignorar certificado somente nesse contexto isolado';u=urlsplit(proxy);opts={'proxy':{'server':f'{u.scheme}://{u.hostname}:{u.port}'}}
   if u.username:opts['proxy']['username']=u.username
   if u.password:opts['proxy']['password']=u.password
  b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']+(['--ignore-certificate-errors'] if proxy else []),**opts);ctx=b.new_context(viewport={'width':390,'height':844},ignore_https_errors=bool(proxy));q=ctx.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
  for route,heading in [('home','Dashboard'),('personal-local','Alunos'),('prescricao','Prescrição'),('programas','Programas'),('treinos','Treinamento'),('agenda','Agenda'),('evolucao','Evolução'),('biblioteca','Catálogo'),('settings','Configurações')]:
   q.goto(r['url']+'#/'+route,wait_until='domcontentloaded');expect(q.get_by_role('heading',name=re.compile(heading)).first).to_be_visible(timeout=20000);assert '0.1-R216' in q.title();r['routes'].append({'route':route,'title':q.title(),'width':q.evaluate('document.documentElement.scrollWidth'),'viewport':390})
  q.screenshot(path='output/r216-production/settings.png');assert not r['errors'],r['errors'];assert all(x['width']<=391 for x in r['routes']);b.close()
except Exception as e:r['failure']=str(e)
Path('output/r216-production/smoke.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('produção:',len(r['routes']),'rotas; erros',r['errors'],r.get('failure'))
raise SystemExit(bool(r.get('failure') or r['errors']))

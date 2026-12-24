"""Atualização real de Service Worker em localhost, versão de teste sintética após R200."""
import argparse,tempfile,shutil,threading,http.server,json,re,hashlib,time
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--pwa',default='pwa');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
src=Path(a.pwa).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'pwaHash':hashlib.sha256((src/'index.html').read_bytes()).hexdigest(),'testVersion':'marcador sintético; mesmo aplicativo, SW distinto em localhost','steps':[],'errors':[]}
with tempfile.TemporaryDirectory() as temp:
 root=Path(temp);shutil.copytree(src,root,dirs_exist_ok=True)
 fail={'active':False,'hits':0}
 class Server(http.server.SimpleHTTPRequestHandler):
  def do_GET(self):
   if fail['active'] and self.path.split('?')[0].endswith('/manifest.webmanifest'):
    fail['hits']+=1;self.send_error(503,'Falha sintética de rede');return
   super().do_GET()
  def log_message(self,*args):pass
  def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
 ss=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(root)));threading.Thread(target=ss.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{ss.server_port}/'
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1280,'height':850});q=ctx.new_page()
  q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:(r.setdefault('injectedErrors',[]).append(m.text) if fail['active'] and ('503' in m.text or 'Failed to load resource' in m.text) else r['errors'].append(m.text)) if m.type=='error' else None)
  def route(s):q.goto(url+'#'+s);q.wait_for_selector('.eg-pro-app')
  def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
  def settings():
   route('/settings');q.get_by_role('button',name=re.compile('Sobre e atualizações')).click();expect(q.get_by_role('button',name='Atualizar agora')).to_be_visible()
  try:
   route('/personal-local');q.wait_for_function('navigator.serviceWorker.controller!==null',timeout=30000)
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Atualização QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
   sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
   route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
   route('/aluno/'+sid);card=q.locator('.eg-focus-set-card').first;card.get_by_label(re.compile('Carga')).fill('40');card.get_by_label('Reps').fill('10');card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
   draft=q.evaluate("()=>JSON.parse(localStorage.getItem('eg_pro_active_session_v2'))")
   assert draft['studentId']==sid
   settings()
   # Alterar somente cópia isolada servida pelo teste, sem mudar a build candidata.
   (root/'index.html').write_text((root/'index.html').read_text().replace('<html lang="pt-BR"', '<html data-eg-test-update="yes" lang="pt-BR"',1))
   (root/'sw.js').write_text((root/'sw.js').read_text().replace('evolugym-r230-v1','evolugym-r230-v1-test-update'))
   # A tentativa de precache falha por HTTP 503; contexto velho deve continuar funcionando.
   fail['active']=True;q.get_by_role('button',name='Verificar atualização').click()
   q.wait_for_function("async()=>{const r=await navigator.serviceWorker.getRegistration();return !!r && !r.installing && !r.waiting}",timeout=30000)
   deadline=time.monotonic()+15
   while fail['hits']==0 and time.monotonic()<deadline:q.wait_for_timeout(150)
   assert fail['hits']>0
   q.wait_for_function("async()=>{const r=await navigator.serviceWorker.getRegistration();return !!r && !r.installing && !r.waiting}",timeout=30000)
   failState=q.evaluate("async()=>({active:!!(await navigator.serviceWorker.getRegistration()).active,waiting:!!(await navigator.serviceWorker.getRegistration()).waiting,cache:await caches.keys(),draft:JSON.parse(localStorage.getItem('eg_pro_active_session_v2')),marker:document.documentElement.getAttribute('data-eg-test-update')})")
   assert failState['active'] and not failState['waiting'] and 'evolugym-r230-v1' in failState['cache'] and failState['draft']['sessionId']==draft['sessionId'] and failState['marker'] is None
   ctx.set_offline(True);route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();q.reload();expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
   ctx.set_offline(False);fail['active']=False;settings()
   note('falha temporária precache',{'http503':fail['hits'],'oldWorkerActive':True,'oldCachePreserved':True,'offlineReloadPreservedDraft':True,'sameDraft':failState['draft']['sessionId']==draft['sessionId'],'retryOnline':True})
   q.get_by_role('button',name='Verificar atualização').click()
   deadline=time.monotonic()+30
   while time.monotonic()<deadline:
    swstate=q.evaluate('async()=>{let r=await navigator.serviceWorker.getRegistration();return {waiting:r.waiting?.state||null,installing:r.installing?.state||null,active:r.active?.state||null,caches:await caches.keys()}}')
    if swstate['waiting']:break
    q.wait_for_timeout(150)
   note('worker instalado aguardando',swstate)
   assert swstate['waiting'],swstate
   q.get_by_role('button',name='Atualizar agora').click()
   expect(q.get_by_text('Conclua ou cancele o atendimento ativo antes de atualizar.',exact=True)).to_be_visible()
   obs=q.evaluate("async()=>({waiting:!!(await navigator.serviceWorker.getRegistration()).waiting,draft:JSON.parse(localStorage.getItem('eg_pro_active_session_v2')),marker:document.documentElement.getAttribute('data-eg-test-update')})")
   assert obs['waiting'] and obs['draft']['sessionId']==draft['sessionId'] and obs['marker'] is None,obs
   note('atendimento ativo bloqueia atualização',{'sessionId':draft['sessionId'],'waiting':True,'oldBuild':True})
   route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
   q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
   assert q.evaluate("()=>localStorage.getItem('eg_pro_active_session_v2')")==None
   settings();q.get_by_role('button',name='Atualizar agora').click();expect(q.locator('html')).to_have_attribute('data-eg-test-update','yes',timeout=30000)
   q.wait_for_selector('.eg-pro-app');q.wait_for_function('typeof __EG_PRO__ !== "undefined"');state=q.evaluate('async()=>({cache:await caches.keys(),sessions:await __EG_PRO__.getAll("sessions")})')
   assert 'evolugym-r230-v1-test-update' in state['cache'] and 'evolugym-r230-v1' not in state['cache']
   assert len(state['sessions'])==1 and state['sessions'][0]['id']==draft['sessionId']
   note('atualização explícita após concluir',{'cache':state['cache'],'sessionId':state['sessions'][0]['id']})
   q.close();ctx.set_offline(True);q=ctx.new_page();route('/personal-local');expect(q.get_by_text('Atualização QA',exact=True)).to_be_visible()
   expect(q.locator('html')).to_have_attribute('data-eg-test-update','yes')
   route('/aluno/'+sid);expect(q.get_by_text(re.compile('Último treino:'))).to_be_visible();note('reabertura offline nova versão',True)
  except Exception as e:r['failure']=repr(e);print('FAIL',repr(e),flush=True);q.screenshot(path=str(out/'failure.png'))
  finally:b.close()
 ss.shutdown()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

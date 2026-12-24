"""Atualização real de Service Worker em localhost, versão de teste sintética após R200."""
import argparse,tempfile,shutil,threading,http.server,json,re,hashlib,time
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('--pwa',default='pwa');p.add_argument('--base',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
src=Path(a.pwa).resolve();base_src=Path(a.base).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'pwaHash':hashlib.sha256((src/'index.html').read_bytes()).hexdigest(),'baseHash':hashlib.sha256((base_src/'index.html').read_bytes()).hexdigest(),'testVersion':'R216 real → R230 real, mesma origem isolada','steps':[],'errors':[]}
with tempfile.TemporaryDirectory() as temp:
 root=Path(temp);shutil.copytree(base_src,root,dirs_exist_ok=True)
 class Server(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
  def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
 ss=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(root)));threading.Thread(target=ss.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{ss.server_port}/'
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1280,'height':850});q=ctx.new_page()
  q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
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
   # Atualizar a origem isolada com os bytes exatos da candidata R230.
   assert '0.1-R216' in q.title(),q.title()
   shutil.copytree(src,root,dirs_exist_ok=True)
   q.get_by_role('button',name='Verificar atualização').click()
   deadline=time.monotonic()+30
   while time.monotonic()<deadline:
    swstate=q.evaluate('async()=>{let r=await navigator.serviceWorker.getRegistration();return {waiting:r.waiting?.state||null,installing:r.installing?.state||null,active:r.active?.state||null,caches:await caches.keys()}}')
    if swstate['waiting']:break
    q.wait_for_timeout(150)
   note('worker instalado aguardando',swstate)
   assert swstate['waiting'],swstate
   # Outra aba na mesma origem também deve respeitar o atendimento existente.
   q2=ctx.new_page()
   q2.on('pageerror',lambda e:r['errors'].append(str(e)))
   q2.goto(url+'#/settings');q2.get_by_role('button',name=re.compile('Sobre e atualizações')).click()
   q2.get_by_role('button',name='Atualizar agora').click()
   expect(q2.get_by_text('Conclua ou cancele o atendimento ativo antes de atualizar.',exact=True)).to_be_visible()
   expect(q2).to_have_title(re.compile('0.1-R216'))
   assert q2.evaluate("()=>JSON.parse(localStorage.getItem('eg_pro_active_session_v2')).sessionId")==draft['sessionId']
   note('outra aba também bloqueada durante atendimento',True)
   q2.close()
   q.get_by_role('button',name='Atualizar agora').click()
   expect(q.get_by_text('Conclua ou cancele o atendimento ativo antes de atualizar.',exact=True)).to_be_visible()
   obs=q.evaluate("async()=>({waiting:!!(await navigator.serviceWorker.getRegistration()).waiting,draft:JSON.parse(localStorage.getItem('eg_pro_active_session_v2')),revision:document.title})")
   assert obs['waiting'] and obs['draft']['sessionId']==draft['sessionId'] and '0.1-R216' in obs['revision'],obs
   note('atendimento ativo bloqueia atualização',{'sessionId':draft['sessionId'],'waiting':True,'oldBuild':True})
   route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
   q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
   assert q.evaluate("()=>localStorage.getItem('eg_pro_active_session_v2')")==None
   settings();q.get_by_role('button',name='Atualizar agora').click();expect(q).to_have_title(re.compile('0.1-R230'),timeout=30000)
   q.wait_for_selector('.eg-pro-app');q.wait_for_function('typeof __EG_PRO__ !== "undefined"');state=q.evaluate('async()=>({cache:await caches.keys(),sessions:await __EG_PRO__.getAll("sessions")})')
   assert 'evolugym-r230-v1' in state['cache'] and 'evolugym-r216-v1' not in state['cache']
   assert len(state['sessions'])==1 and state['sessions'][0]['id']==draft['sessionId']
   note('atualização explícita após concluir',{'cache':state['cache'],'sessionId':state['sessions'][0]['id']})
   q.close();ctx.set_offline(True);q=ctx.new_page();route('/personal-local');expect(q.get_by_text('Atualização QA',exact=True)).to_be_visible()
   expect(q).to_have_title(re.compile('0.1-R230'))
   route('/aluno/'+sid);expect(q.get_by_text(re.compile('Último treino:'))).to_be_visible();note('reabertura offline nova versão',True)
  except Exception as e:r['failure']=repr(e);print('FAIL',repr(e),flush=True);q.screenshot(path=str(out/'failure.png'))
  finally:b.close()
 ss.shutdown()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

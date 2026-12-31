import os
import sys,json,hashlib,tempfile,shutil,threading,http.server,re,time
from pathlib import Path
from functools import partial
from playwright.sync_api import sync_playwright,expect
app=Path(sys.argv[1]).resolve();base=Path(sys.argv[2]).resolve();pwa=Path(sys.argv[3]).resolve();out=Path(sys.argv[4]);out.mkdir(parents=True,exist_ok=True)
base_revision=sys.argv[5] if len(sys.argv)>5 else "244"
res={'baseRevision':'0.1-R'+base_revision,'baseHtmlSha256':hashlib.sha256((base/'index.html').read_bytes()).hexdigest(),'baseSwSha256':hashlib.sha256((base/'sw.js').read_bytes()).hexdigest(),'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'pwaHash':hashlib.sha256((pwa/'index.html').read_bytes()).hexdigest(),'steps':[],'errors':[]}
def note(name,detail=True):res['steps'].append({'name':name,'observed':detail});print(name,detail,flush=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('EG_CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 try:
  q=b.new_page(accept_downloads=True,viewport={'width':1280,'height':850});q.on('pageerror',lambda e:res['errors'].append(str(e)))
  q.goto(app.as_uri()+'#/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
  for mode in ['quick','full','audit']:
   q.locator('#eg-diag-mode').select_option(mode);q.get_by_role('button',name='Executar diagnóstico').click()
   expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000)
   with q.expect_download() as d:q.get_by_role('button',name='Exportar JSON',exact=True).click()
   f=out/(mode+'.json');d.value.save_as(f);report=json.loads(f.read_text());assert report['revision']=='0.1-R245' and report['total']>0
   with q.expect_download() as d:q.get_by_role('button',name='Exportar Markdown',exact=True).click()
   d.value.save_as(out/(mode+'.md'))
   note('Diagnóstico '+mode,report['counts'])
   assert report['counts'].get('FAIL',0)==0,report['counts']
  q.close()
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp);shutil.copytree(base,root,dirs_exist_ok=True)
   class Server(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
   server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(root)))
   threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
   ctx=b.new_context(viewport={'width':1280,'height':850});q=ctx.new_page();q.on('pageerror',lambda e:res['errors'].append(str(e)));q.on('dialog',lambda d:d.accept())
   def route(path):q.goto(url+'#'+path);expect(q.locator('.eg-pro-app')).to_be_visible()
   def settings():
    route('/settings');q.get_by_role('button',name=re.compile('Sobre e atualizações')).click();expect(q.get_by_role('button',name='Atualizar agora')).to_be_visible()
   route('/personal-local');q.wait_for_function('navigator.serviceWorker.controller!==null',timeout=30000)
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Atualização QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
   sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
   route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
   route('/aluno/'+sid);card=q.locator('.eg-focus-set-card').first;card.get_by_label(re.compile('Carga')).fill('40');card.get_by_label('Reps').fill('10');card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
   draft=q.evaluate("()=>JSON.parse(localStorage.getItem('eg_pro_active_session_v2'))")
   settings();assert ("0.1-R"+base_revision) in q.title()
   shutil.copytree(pwa,root,dirs_exist_ok=True)
   q.get_by_role('button',name='Verificar atualização').click()
   q.wait_for_function('async()=>!!(await navigator.serviceWorker.getRegistration()).waiting',timeout=30000)
   note('Worker R245 em espera')
   q.get_by_role('button',name='Atualizar agora').click();expect(q.get_by_text('Conclua ou cancele o atendimento ativo antes de atualizar.',exact=True)).to_be_visible();assert ("0.1-R"+base_revision) in q.title()
   note('Atualização bloqueada durante atendimento')
   route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
   settings();q.get_by_role('button',name='Atualizar agora').click();expect(q).to_have_title(re.compile('0.1-R245'),timeout=30000)
   q.wait_for_selector(".eg-pro-app");q.wait_for_function("typeof __EG_PRO__ !== \"undefined\"")
   state=q.evaluate('async()=>({cache:await caches.keys(),sessions:await __EG_PRO__.getAll("sessions")})');assert 'evolugym-r245-v1' in state['cache'] and ("evolugym-r"+base_revision+"-v1") not in state['cache'] and len(state['sessions'])==1 and state['sessions'][0]['id']==draft['sessionId']
   note('Sessão preservada na atualização real',state['cache'])
   q.close();ctx.set_offline(True);q=ctx.new_page();route('/personal-local');expect(q.get_by_text('Atualização QA',exact=True)).to_be_visible();expect(q).to_have_title(re.compile('0.1-R245'))
   note('PWA abre offline com aluno preservado')
   ctx.close();server.shutdown()
 except Exception as e:res['failure']=str(e) or repr(e);print('FAIL',res['failure'],flush=True)
 finally:b.close()
(out/'result.json').write_text(json.dumps(res,indent=2,ensure_ascii=False));sys.exit(1 if res.get('failure') or res['errors'] else 0)

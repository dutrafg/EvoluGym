"""MA019: stress de reaberturas em origens file e HTTP, com rastreio da entrada antes da aplicação."""
import argparse,json,hashlib,re,threading,http.server,functools,traceback,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--pwa',default='pwa');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');p.add_argument('--cycles',type=int,default=30);p.add_argument('--origin',choices=['file','http'],required=True);a=p.parse_args();app=Path(a.html).resolve();pwa=Path(a.pwa).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'webHash':hashlib.sha256((pwa/'index.html').read_bytes()).hexdigest(),'origin':a.origin,'cycles':[],'errors':[]}
server=None
if a.origin=='http':
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(pwa)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/index.html'
else:url=app.as_uri()
key='eg_pro_active_session_v2'
def digest(d):
 if not d:return None
 if isinstance(d,str):d=json.loads(d)
 return {'id':d['sessionId'],'student':d['studentId'],'day':d['dayIdx'],'token':d['writeToken'],'done':d['completedSets'],'edits':d['setEdits'],'paused':d['sessionPaused'],'focus':d['focusExIdx']}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 q.add_init_script("""(()=>{try{window.__qaDraftAtStart=localStorage.getItem('eg_pro_active_session_v2')}catch(e){window.__qaDraftAtStartError=String(e)}})()""")
 def raw():return q.evaluate('(k)=>localStorage.getItem(k)',key)
 def route(s):q.goto(url+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 stage='cadastro'
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Reload QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();route('/aluno/'+sid)
  card=q.locator('.eg-focus-set-card').filter(has_text=re.compile(r'Série \d+ \(Trabalho\)')).first;expect(card).to_be_visible();card.get_by_label(re.compile('Carga')).fill('47');card.get_by_label('Reps').fill('13');card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();original=digest(raw());assert original and sum(original['done'].values())==1
  for i in range(a.cycles):
   stage=f'ciclo {i+1}';q.get_by_role('button',name='Pausar sessão').click();expect(q.get_by_role('button',name='Retomar sessão')).to_be_visible();paused=digest(raw());assert paused and paused['paused'] and paused['done']==original['done']
   q.get_by_role('button',name='Retomar sessão').click()
   expect(q.get_by_role('button',name='Pausar sessão')).to_be_visible()
   before=digest(raw())
   if i==2 and a.origin=='file':
    q.evaluate('(k)=>localStorage.removeItem(k)',key) # controle negativo: simula ausência constatada antes do boot
   # Recarregamento imediatamente após clique de retomada; não inserir espera artificial.
   q.reload(wait_until='domcontentloaded');startup=digest(q.evaluate('()=>window.__qaDraftAtStart||null'));now=digest(raw())
   observed={'cycle':i+1,'before':before,'startup':startup,'afterFirstRead':now};r['cycles'].append(observed)
   assert before and before['id']==original['id'] and before['done']==original['done'],observed
   if startup:assert startup['id']==original['id'] and startup['done']==original['done'],observed
   else:observed['recoveredFromDurable']=True
   card=q.locator('.eg-focus-set-card').filter(has_text=re.compile(r'Série \d+ \(Trabalho\)')).first;expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible(timeout=8000)
   after=digest(raw());observed['afterUI']=after
   assert after and after['id']==original['id'] and after['done']==original['done'] and after['edits']==original['edits'],observed
   assert card.get_by_label(re.compile('Carga')).input_value()=='47' and card.get_by_label('Reps').input_value()=='13'
   expect(q.get_by_role('button',name='Pausar sessão')).to_be_visible();assert not after['paused']
   print(a.origin,i+1,'ok',flush=True)
  stage='concluir';q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();assert raw() is None
  sessions=q.evaluate('async()=>await __EG_PRO__.getAll("sessions")');assert len(sessions)==1 and sessions[0]['id']==original['id'] and sessions[0]['totalSetsDone']==1
  q.reload();expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name='Concluir série')).to_be_visible();assert raw() is None
  r['completed']={'id':sessions[0]['id'],'count':len(sessions),'draftGone':True,'volumeKg':sessions[0]['totalVolumeKg']}
 except Exception as e:
  r['failure']=repr(e);r['stage']=stage;r['afterFailure']=digest(raw());traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
if server:server.shutdown()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

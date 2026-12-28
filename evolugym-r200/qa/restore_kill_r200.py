"""Interrupção real por SIGKILL apenas do Chromium sintético, recuperação em perfil isolado."""
import argparse,json,hashlib,re,tempfile,subprocess,os,signal,time,socket,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);incoming=Path(a.backup).read_text()
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
def start(td):
 with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 cmd=[a.chromium,'--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu',f'--remote-debugging-port={port}',f'--user-data-dir={td}','about:blank']
 pr=subprocess.Popen(cmd,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
 url=f'http://127.0.0.1:{port}'
 for _ in range(100):
  try:
   with urllib.request.urlopen(url+'/json/version',timeout=.2) as u:u.read()
   return pr,url
  except:time.sleep(.1)
 pr.kill();raise RuntimeError('Chromium CDP não iniciou')
def kill(pr):
 if pr.poll() is None:os.killpg(pr.pid,signal.SIGKILL);pr.wait(timeout=10)
def snap(q):return q.evaluate('async()=>{const x=JSON.parse(await __EG_PRO__.exportBackup());delete x.exportedAt;delete x.checksum;delete x.moduleProfile.updatedAt;return x}')
with sync_playwright() as pw:
 for phase in ['crashAfterPro','crashAfterLegacy']:
  pr=None
  try:
   with tempfile.TemporaryDirectory() as td:
    pr,url=start(td);b=pw.chromium.connect_over_cdp(url);q=b.contexts[0].pages[0];q.goto(app.as_uri()+'#/personal-local');q.wait_for_selector('.eg-pro-app')
    q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Kill QA '+phase);q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
    original=snap(q);assert original['legacy']['rowsCount']==1
    q.evaluate('([data,stage])=>{void __EG_PRO__.importBackup(data,__EG_PRO__.dbName,{injectFailureAt:stage}).catch(e=>window.__restoreError=e.message)}',[incoming,phase])
    q.wait_for_function('window.__egProCrashStage || window.__restoreError',timeout=20000);assert q.evaluate('window.__egProCrashStage'),q.evaluate('window.__restoreError')
    partial=q.evaluate('async()=>({journal:(await __EG_PRO__.getAll("restore_journal")).length,sessions:(await __EG_PRO__.getAll("sessions")).length})');assert partial=={'journal':1,'sessions':26}
    kill(pr);pr=None
    pr,url=start(td);b2=pw.chromium.connect_over_cdp(url);q2=b2.contexts[0].pages[0];q2.goto(app.as_uri()+'#/home');q2.wait_for_selector('.eg-pro-app',timeout=30000)
    after=snap(q2);assert after==original
    assert q2.evaluate('async()=> (await __EG_PRO__.getAll("restore_journal")).length')==0
    r['steps'].append({'step':phase,'observed':{'signal':'SIGKILL','journalBefore':1,'sessionsPartiallyApplied':26,'originalRecovered':True,'journalAfter':0,'students':1}});print(r['steps'][-1],flush=True)
    b2.close();kill(pr);pr=None
  except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);break
  finally:
   if pr:kill(pr)
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') else 0)

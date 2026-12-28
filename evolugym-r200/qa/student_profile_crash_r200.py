"""SIGKILL de Chromium sintético após escrita nativa de cadastro, antes da camada Pro."""
import argparse,json,hashlib,re,tempfile,subprocess,os,signal,time,socket,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
needle='await egProWriteNativeProfile(nextNative,archived && changeArchive);';source=app.read_text();assert source.count(needle)==1
mut=Path('/tmp/eg-profile-crash-r200.html');mut.write_text(source.replace(needle,needle+'window.__egQACrashProfile=true;await new Promise(()=>{});'));r['mutantHash']=hashlib.sha256(mut.read_bytes()).hexdigest()
def start(td):
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 pr=subprocess.Popen([a.chromium,'--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu',f'--remote-debugging-port={port}',f'--user-data-dir={td}','about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
 url=f'http://127.0.0.1:{port}'
 for _ in range(100):
  try:
   with urllib.request.urlopen(url+'/json/version',timeout=.3) as u:u.read()
   return pr,url
  except:time.sleep(.1)
 pr.kill();raise RuntimeError('Chromium não iniciou')
def kill(pr):
 if pr.poll() is None:os.killpg(pr.pid,signal.SIGKILL);pr.wait(timeout=10)
def snap(q):return q.evaluate('async()=>{const x=JSON.parse(await __EG_PRO__.exportBackup());return {stores:x.stores,legacy:x.legacy}}')
with sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
 pr=None
 try:
  pr,url=start(td);b=pw.chromium.connect_over_cdp(url);q=b.contexts[0].pages[0];q.goto(mut.as_uri()+'#/personal-local');q.wait_for_selector('.eg-pro-app');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Crash Cadastro QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();before=snap(q)
  q.locator('tbody tr').get_by_role('link',name='Perfil unificado').click();q.get_by_role('tab',name='Dados pessoais',exact=True).click();f=q.locator('form').filter(has=q.get_by_role('heading',name=re.compile('Cadastro Profissional')));f.locator('input[required]').first.fill('Renomeado Crash QA');f.locator('select').filter(has=q.locator('option[value=inativo]')).select_option('inativo');q.once('dialog',lambda d:d.accept());f.get_by_role('button',name='Salvar cadastro profissional').click();q.wait_for_function('window.__egQACrashProfile')
  during=snap(q);j=q.evaluate('async()=>await __EG_PRO__.getAll("restore_journal")');assert len(j)==1 and j[0]['kind']=='student-profile-v1' and during['legacy']['rows'][0]['student']['archivedAt'] and during['legacy']['rows'][0]['student']['name']=='Renomeado Crash QA' and during['stores']['student_meta']==before['stores']['student_meta']
  kill(pr);pr=None
  pr,url=start(td);b2=pw.chromium.connect_over_cdp(url);q2=b2.contexts[0].pages[0];q2.goto(mut.as_uri()+'#/personal-local');q2.wait_for_selector('.eg-pro-app',timeout=30000);after=snap(q2);assert after==before and q2.evaluate('async()=> (await __EG_PRO__.getAll("restore_journal")).length')==0
  expect(q2.locator('tbody tr').filter(has_text='Crash Cadastro QA')).to_have_count(1)
  r['steps'].append({'step':'kill-after-native','observed':{'signal':'SIGKILL','journalBefore':1,'nativePartiallyChanged':True,'metaUnchangedBeforeCrash':True,'snapshotRecovered':True,'journalAfter':0,'idPreserved':True}});print(r['steps'],flush=True)
  b2.close();kill(pr);pr=None
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
 finally:
  if pr:kill(pr)
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') else 0)

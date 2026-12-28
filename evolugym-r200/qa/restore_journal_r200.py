"""Migração v2→v3, concorrência/fechamento entre commits, recuperação e rascunhos reais."""
import argparse,json,hashlib,re,tempfile,subprocess,os,signal,time,socket
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);incoming=Path(a.backup).read_text()
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
def snap(q):return q.evaluate('async()=>{const x=JSON.parse(await __EG_PRO__.exportBackup());delete x.exportedAt;delete x.checksum;return x}')
def stable(x):
 x=json.loads(json.dumps(x));x.get('moduleProfile',{}).pop('updatedAt',None);return x
with sync_playwright() as pw:
 try:
  # Migration: create a v2 browser DB using previous real candidate (copy to same URL in local test).
  prior=app.parent/'qa/evidence-r200-before-journal' # previous artifact from checkpoint
  old=Path('/tmp/eg-r200-v2.html')
  # The test creates v2 store with synthetic rows, migration by new app; no direct dummy PASS for business data.
  b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_context().new_page();q.goto(app.as_uri()+'#/home');q.wait_for_selector('.eg-pro-app')
  versions=q.evaluate('async()=>{const n="qa-migrate-"+crypto.randomUUID();const stores=__EG_PRO__.stores;await new Promise((resolve,reject)=>{const r=indexedDB.open(n,2);r.onupgradeneeded=()=>stores.forEach(s=>r.result.createObjectStore(s,{keyPath:"id"}));r.onsuccess=()=>{const db=r.result;const tx=db.transaction("sessions","readwrite");tx.objectStore("sessions").put({id:"keep",studentId:"qa",date:"2026-12-23"});tx.oncomplete=()=>{db.close();resolve()};tx.onerror=reject};r.onerror=reject});const db=await __EG_PRO__.openDB(n);let obs=await new Promise(resolve=>{let rr=db.transaction("sessions").objectStore("sessions").index("by_student").getAll("qa");rr.onsuccess=()=>resolve(rr.result)});let v={version:db.version,hasJournal:db.objectStoreNames.contains("restore_journal"),hasBackupHistory:db.objectStoreNames.contains("backup_history"),items:obs};db.close();await new Promise(resolve=>{const z=indexedDB.deleteDatabase(n);z.onsuccess=resolve;});return v}')
  assert versions=={'version':5,'hasJournal':True,'hasBackupHistory':True,'items':[{'id':'keep','studentId':'qa','date':'2026-12-23'}]};note('migração v2→v3 preserva registro e índice',versions)
  # Same context and multiple tabs: exclusive restore must refuse until other tab closes.
  q2=q.context.new_page();q2.goto(app.as_uri()+'#/home');q2.wait_for_selector('.eg-pro-app')
  before=snap(q);msg=q.evaluate('async data=>{try{await __EG_PRO__.importBackup(data);return "unexpected"}catch(e){return e.message}}',incoming)
  assert 'Feche as outras abas' in msg and snap(q)==before; q2.close();note('duas abas impedem restauração',{'rejected':True,'beforeIdentical':True,'message':msg})
  assert q.evaluate('async data=>(await __EG_PRO__.importBackup(data)).ok',incoming);note('após fechar segunda aba',True);b.close()
  # Persistent Chromium profile for each crash; close actual browser while injected stage is paused.
  for stage in ['crashAfterPro','crashAfterLegacy']:
   with tempfile.TemporaryDirectory() as td:
    ctx=pw.chromium.launch_persistent_context(td,executable_path=a.chromium,args=['--no-sandbox'],viewport={'width':1366,'height':900});page=ctx.pages[0];page.goto(app.as_uri()+'#/personal-local');page.wait_for_selector('.eg-pro-app')
    page.get_by_role('button',name='+ Novo aluno').click();page.locator('#eg-new-stu-name').fill('Original '+stage);page.get_by_role('button',name='Cadastrar aluno').click();expect(page.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=page.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
    page.goto(app.as_uri()+'#/prescricao?student='+sid);expect(page.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();page.get_by_role('button',name='Salvar ficha',exact=True).click();expect(page.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
    page.goto(app.as_uri()+'#/aluno/'+sid);card=page.locator('.eg-focus-set-card').filter(has_text='trabalho').first;expect(card).to_be_visible();card.get_by_label(re.compile('Carga')).fill('44');card.get_by_label('Reps').fill('11');card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
    page.wait_for_function('localStorage.getItem("eg_pro_active_session_v2")!==null');original=snap(page);assert original['drafts']['active']['studentId']==sid
    # Pause at boundary after confirmed transaction, then terminate the browser context while restore is incomplete.
    page.evaluate('([data,stage])=>{void __EG_PRO__.importBackup(data,__EG_PRO__.dbName,{injectFailureAt:stage}).catch(e=>window.__restoreError=e.message)}',[incoming,stage])
    page.wait_for_function('window.__egProCrashStage || window.__restoreError',timeout=15000)
    assert page.evaluate('window.__egProCrashStage')==('after-pro' if stage=='crashAfterPro' else 'after-legacy'),page.evaluate('window.__restoreError')
    # Confirm half-applied state truly exists and journal durable.
    partial=page.evaluate('async()=>({j:(await __EG_PRO__.getAll("restore_journal")).length,sess:(await __EG_PRO__.getAll("sessions")).length})')
    assert partial=={'j':1,'sess':26};ctx.close()
    ctx=pw.chromium.launch_persistent_context(td,executable_path=a.chromium,args=['--no-sandbox'],viewport={'width':1366,'height':900});page=ctx.pages[0];page.goto(app.as_uri()+'#/home');page.wait_for_selector('.eg-pro-app',timeout=30000)
    recovered=snap(page);assert stable(recovered)==stable(original),[(k,str(original[k])[:120],str(recovered[k])[:120]) for k in original if stable(original)[k]!=stable(recovered).get(k)]
    assert page.evaluate('async()=> (await __EG_PRO__.getAll("restore_journal")).length')==0
    page.goto(app.as_uri()+'#/aluno/'+sid);card=page.locator('.eg-focus-set-card').filter(has_text='trabalho').first;expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();expect(card.get_by_label('Reps')).to_have_value('11')
    # Export paused original, restore in fresh context and finish once, then old draft rejected.
    exported=page.evaluate('async()=> await __EG_PRO__.exportBackup()');out.joinpath(stage+'-original.json').write_text(exported)
    ctx.close()
    b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);dest=b.new_page();dest.goto(app.as_uri()+'#/home');dest.wait_for_selector('.eg-pro-app');assert dest.evaluate('async x=>(await __EG_PRO__.importBackup(x)).ok',exported)
    dest.goto(app.as_uri()+'#/aluno/'+sid);card=dest.locator('.eg-focus-set-card').filter(has_text='trabalho').first;expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();dest.get_by_role('button',name='Concluir sessão').click();expect(dest.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
    records=dest.evaluate('async()=>await __EG_PRO__.getAll("sessions")');assert len(records)==1 and records[0]['id']==original['drafts']['active']['sessionId'] and records[0]['totalVolumeKg']==44*11
    assert snap(dest)['drafts']['active'] is None
    note(stage,{'journalPersisted':True,'partiallyAppliedSessions':26,'snapshotRecovered':True,'draftId':records[0]['id'],'draftRestoredAndCompletedOnce':True,'volumeKg':records[0]['totalVolumeKg'],'journalCleared':True,'processClose':'persistent context close during paused commit'})
    b.close()
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True)
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

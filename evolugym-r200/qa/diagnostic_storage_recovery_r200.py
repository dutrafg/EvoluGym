"""Diagnóstico, offline e falha realista de storage, sem apagar a base sintética."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);ctx=b.new_context(accept_downloads=True);q=ctx.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)))
 def route(s,page=q):page.goto(app.as_uri()+'#'+s);expect(page.locator('.eg-pro-app')).to_be_visible()
 def data():return q.evaluate('async()=>{const d=JSON.parse(await __EG_PRO__.exportBackup());return {stores:d.stores,legacy:d.legacy}}')
 def run(name):
  q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=90000)
  with q.expect_download() as dl:q.get_by_role('button',name='Exportar JSON',exact=True).click()
  f=out/(name+'.json');dl.value.save_as(f);return json.loads(f.read_text())
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Base preservada QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();before=data()
  ctx.set_offline(True);route('/diagnostic');q.reload();expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible();j=run('offline');assert j['environment']['online'] is False and j['total']>0 and data()==before
  ctx.set_offline(False)
  # Quota: falha de abertura apenas no banco descartável de auditoria; não toca no banco real.
  q.evaluate("""()=>{const native=indexedDB.open.bind(indexedDB);window.__faultOpen=0;indexedDB.open=function(name,...args){if(String(name).startsWith('EvoluGymAuditIso_')){window.__faultOpen++;throw new DOMException('Limite QA','QuotaExceededError')}return native(name,...args)};window.__undoOpen=()=>{indexedDB.open=native}}""")
  q.locator('#eg-diag-mode').select_option('audit');q.locator('#eg-diag-module').select_option('Armazenamento e Backup');bad=run('quota');checks={x['id']:x for x in bad['checks']};c=checks['r188-audit-isolation-snapshot'];assert c['status'] in ['FAIL','BLOCKED'] and q.evaluate('()=>window.__faultOpen')>0
  q.evaluate('()=>window.__undoOpen()');good=run('recovered');assert next(x for x in good['checks'] if x['id']=='r188-audit-isolation-snapshot')['status']=='PASS' and data()==before
  # Nova página da mesma origem com IndexedDB indisponível; o app deve bloquear sem apagar registros.
  badpage=ctx.new_page();badpage.add_init_script("indexedDB.open=()=>{throw new DOMException('Bloqueio QA','SecurityError')}")
  badpage.goto(app.as_uri()+'#/home');expect(badpage.get_by_role('alert').filter(has_text='Não foi possível abrir os dados com segurança')).to_be_visible(timeout=15000);badpage.close();q.reload();expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible();assert data()==before
  r['steps'].append({'step':'DIAG-A12','observed':{'offlineRun':j['total'],'offlineReload':True,'quotaStatus':c['status'],'recoveredStatus':'PASS','startupBlockedHonestly':True,'beforeAfterIdentical':True,'quotaInjectedOnlyDiscardable':True}})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

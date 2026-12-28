"""Controles negativos reais do motor diagnóstico em cópia isolada e logs sintéticos."""
import argparse,json,hashlib,re,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]};source=app.read_text()
needle='const EG_DIAG_R184_CHECKS = [';assert source.count(needle)==1
mutant=source.replace(needle,needle+''' 
{id:"qa-diag-timeout",title:"Controle timeout",module:"Motor de Diagnóstico",modes:["quick","full","audit"],severity:"P1",timeoutMs:60,run:()=>new Promise(()=>{})},
{id:"qa-diag-exception",title:"Controle exceção",module:"Motor de Diagnóstico",modes:["quick","full","audit"],severity:"P1",timeoutMs:200,run:()=>{throw Error("Exceção sintética QA");}},
{id:"qa-diag-null",title:"Controle retorno nulo",module:"Motor de Diagnóstico",modes:["quick","full","audit"],severity:"P1",run:()=>null},
{id:"qa-diag-after",title:"Controle posterior",module:"Motor de Diagnóstico",modes:["quick","full","audit"],severity:"P1",run:()=>({expected:"1",observed:"1"})},
''',1)
mut=Path('/tmp/eg-r200-diag-negative.html');mut.write_text(mutant)
r['mutantHash']=hashlib.sha256(mut.read_bytes()).hexdigest()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(accept_downloads=True)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def download(q,name):
  with q.expect_download() as d:q.get_by_role('button',name='Exportar JSON',exact=True).click()
  f=out/(name+'.json');d.value.save_as(f);return json.loads(f.read_text())
 try:
  q.on('pageerror',lambda e:r['errors'].append(str(e)))
  q.goto(mut.as_uri()+'#/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(a.backup);expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  snap=lambda: q.evaluate('async()=>{const x=JSON.parse(await __EG_PRO__.exportBackup());delete x.exportedAt;delete x.checksum;return x}')
  before=snap()
  q.goto(mut.as_uri()+'#/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
  q.locator('#eg-diag-module').select_option('Motor de Diagnóstico');q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000)
  j=download(q,'mutant');by={x['id']:x for x in j['checks']}
  assert by['qa-diag-timeout']['status']=='FAIL' and by['qa-diag-timeout']['failureKind']=='infra_timeout'
  assert by['qa-diag-exception']['status']=='FAIL' and 'Exceção Error (runtime)' in by['qa-diag-exception']['error'] and 'Exceção sintética' not in by['qa-diag-exception']['error']
  assert by['qa-diag-null']['status']=='FAIL' and by['qa-diag-null']['failureKind']=='contrato'
  assert by['qa-diag-after']['status']=='PASS'
  note('timeout exceção nulo e continuação',{k:{'status':by[k]['status'],'failureKind':by[k].get('failureKind'),'observed':by[k]['observed']} for k in ['qa-diag-timeout','qa-diag-exception','qa-diag-null','qa-diag-after']})
  q.get_by_role('button',name=re.compile('Repetir falhas')).click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000);replayed=download(q,'mutant-repeat')
  assert set(c['id'] for c in replayed['checks'])==set(c['id'] for c in j['checks'] if c['status']=='FAIL') and replayed['runId']!=j['runId']
  q.get_by_role('button',name='Detalhes técnicos').click();expect(q.get_by_role('heading',name='Histórico local (2/15)',exact=True)).to_be_visible()
  note('reexecutar falhas',{ 'originalRun':j['runId'],'repeatRun':replayed['runId'],'ids':[c['id'] for c in replayed['checks']],'history':2})
  assert snap()==before
  dbs=q.evaluate('async()=>await indexedDB.databases()');assert not any('diag' in (x.get('name') or '').lower() for x in dbs)
  note('negativo isolamento',{'snapshotPreserved':True,'databases':[x.get('name') for x in dbs]})
  q.close()
  # Original unmutated build, synthetic real event with sensitive fixture; verify what exports.
  orig=b.new_page(accept_downloads=True);orig.goto(app.as_uri()+'#/diagnostic');expect(orig.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
  orig.evaluate("""()=>{localStorage.setItem('eg_pro_diag_error_logs_v1',JSON.stringify([{id:'Nome Antigo QA',fingerprint:'Nome Antigo QA',source:'window.error',message:'Nome Antigo QA',context:'legacy://privado@example.test',count:4,firstSeenAt:'2026-01-01T00:00:00.000Z',lastSeenAt:'2026-01-01T00:00:00.000Z'}]))}""")
  orig.reload();expect(orig.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
  orig.evaluate('()=>{for(let i=0;i<2;i++)setTimeout(()=>{throw Error("Aluno Privado QA, email privado@example.test, telefone 11988887777, senha=secretQA")},0);Promise.reject(new TypeError("Cannot read properties of null (reading Nome Promessa QA)"));}')
  orig.wait_for_timeout(100)
  orig.get_by_role('button',name='Executar diagnóstico').click();expect(orig.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000);log=download(orig,'logs-original')
  with orig.expect_download() as d:orig.get_by_role('button',name='Exportar Markdown',exact=True).click()
  md=out/'logs-original.md';d.value.save_as(md)
  entries=log['sanitizedErrorLogs'];stored=orig.evaluate("()=>localStorage.getItem('eg_pro_diag_error_logs_v1')")
  text=json.dumps(entries,ensure_ascii=False)+stored+md.read_text()
  assert any(x.get('source')=='window.error' and x.get('count')==2 for x in entries),entries
  assert any(x.get('source')=='window.error' and x.get('count')==4 for x in entries),entries
  assert any(x.get('source')=='unhandledrejection' and x.get('type')=='TypeError' and x.get('category')=='acesso_nulo' for x in entries),entries
  assert all(set(x)=={'id','fingerprint','source','type','category','line','column','message','count','firstSeenAt','lastSeenAt'} for x in entries)
  leaks=[p for p in ['Aluno Privado QA','privado@example.test','11988887777','secretQA','Nome Antigo QA','Nome Promessa QA'] if p in text]
  note('privacidade logs',{ 'deduplicated':True,'leakedSyntheticFields':leaks,'count':len(entries),'legacyMigrated':True,'promiseClassified':True,'storageAndMarkdownChecked':True,'source':'real synthetic window.error + unhandledrejection'})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

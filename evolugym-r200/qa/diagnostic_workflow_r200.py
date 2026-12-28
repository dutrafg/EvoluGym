"""Diagnóstico real, cancelamento, filtro, histórico e exportações; base sintética preservada."""
import argparse,json,hashlib,re
from pathlib import Path
from collections import Counter
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup).resolve()
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},accept_downloads=True)
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def snapshot():return q.evaluate('async()=>{const x=JSON.parse(await __EG_PRO__.exportBackup());delete x.exportedAt;delete x.checksum;return x}')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def download(name):
  with q.expect_download() as d:q.get_by_role('button',name='Exportar JSON',exact=True).click()
  file=out/(name+'.json');d.value.save_as(file);j=json.loads(file.read_text())
  with q.expect_download() as d:q.get_by_role('button',name='Exportar Markdown',exact=True).click()
  m=out/(name+'.md');d.value.save_as(m);md=m.read_text();actual=Counter(c['status'] for c in j['checks'])
  assert j['revision']=='0.1-R241' and len({c['id'] for c in j['checks']})==j['total']==sum(actual.values())
  assert all(j['counts'][k]==actual[k] for k in j['counts'])
  assert j['runId'] in md and j['revision'] in md
  for k,v in j['counts'].items():assert f'{k}={v}' in md
  for c in j['checks']:assert f'| {c["id"]} | {c["module"]} | {c["severity"]} | {c["status"]} |' in md
  assert 'Gabriel QA' not in json.dumps(j,ensure_ascii=False)
  return j
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  before=snapshot();route('/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
  ids=[]
  for mode in ['quick','full','audit']:
   q.locator('#eg-diag-mode').select_option(mode);q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000)
   j=download(mode);assert not j['cancelled'] and j['mode']==mode and j['total']>0
   ids.append(j['runId']);note('modo '+mode,{'total':j['total'],'counts':j['counts'],'runId':j['runId'],'jsonMdEquivalent':True})
  assert len(set(ids))==3
  q.locator('#eg-diag-mode').select_option('audit');q.get_by_role('button',name='Executar diagnóstico').click();q.get_by_role('button',name='Cancelar',exact=True).click()
  expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000)
  x=download('cancelled');assert x['cancelled'] and x['counts']['PASS']<j['counts']['PASS'];assert snapshot()==before
  note('cancelar auditoria',{'cancelled':True,'pass':x['counts']['PASS'],'auditPass':j['counts']['PASS'],'dbUnchanged':True,'notApproved':x['counts']['SKIPPED']})
  # Filter module from actual audit check. Do not re-label warnings or external tests.
  mod=next(c['module'] for c in j['checks'] if c['module']!='Núcleo')
  q.locator('#eg-diag-module').select_option(mod);q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000)
  filtered=download('filtered');assert filtered['moduleFilter']==mod and filtered['total']>0 and all(c['module']==mod for c in filtered['checks'])
  note('filtro por módulo',{'module':mod,'count':filtered['total'],'runId':filtered['runId'],'priorDistinct':filtered['runId'] not in ids})
  # Stress cancellation in isolated DB. Snapshot of actual training remains unchanged.
  q.get_by_role('button',name='50.000',exact=True).click();q.get_by_role('button',name='Executar estresse (50.000)').click();q.get_by_role('button',name='Cancelar estresse',exact=True).click()
  expect(q.get_by_role('button',name='Executar estresse (50.000)')).to_be_enabled(timeout=120000)
  expect(q.get_by_text(re.compile('Estresse sintético cancelado e banco descartável limpo'))).to_be_visible()
  dbs=q.evaluate('async()=>await indexedDB.databases()');assert not any('stress' in (db.get('name') or '').lower() for db in dbs);assert snapshot()==before
  note('cancelar estresse',{'databaseNames':[x.get('name') for x in dbs],'noStressDb':True,'unchanged':True})
  # History persisted; cancel clearing, then explicit confirmation only diagnostics.
  q.reload();q.get_by_role('button',name='Detalhes técnicos').click();expect(q.get_by_role('heading',name='Histórico local (5/15)',exact=True)).to_be_visible()
  expect(q.get_by_text(re.compile('Comparação \('))).to_be_visible()
  q.get_by_role('button',name='Limpar histórico').click();q.get_by_role('button',name='Cancelar',exact=True).click();expect(q.get_by_role('heading',name='Histórico local (5/15)',exact=True)).to_be_visible()
  q.get_by_role('button',name='Limpar histórico').click();q.get_by_role('button',name='Confirmar',exact=True).click()
  expect(q.get_by_role('heading',name='Histórico local (0/15)',exact=True)).to_be_visible();assert snapshot()==before
  note('historico confirmado',{'runsBefore':5,'cancelPreserved':True,'cleared':True,'userDataUnchanged':True})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

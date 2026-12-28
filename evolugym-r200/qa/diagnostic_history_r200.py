"""Histórico real em perfil persistente durante mudança de revisão R191 → R200."""
import argparse,json,hashlib,shutil,tempfile,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--baseline',default='EvoluGym-R191-CANDIDATA.html');p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();base=Path(a.baseline).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'baselineHash':hashlib.sha256(base.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with tempfile.TemporaryDirectory(prefix='eg-diag-revision-') as td,sync_playwright() as pw:
 place=Path(td)/'app.html';profile=Path(td)/'profile'
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def launch(src):
  shutil.copyfile(src,place);b=pw.chromium.launch_persistent_context(str(profile),executable_path=a.chromium,args=['--no-sandbox'],accept_downloads=True);q=b.pages[0]
  q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
  q.goto(place.as_uri()+'#/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible();return b,q
 def run(q,name):
  q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000)
  with q.expect_download() as d:q.get_by_role('button',name='Exportar JSON',exact=True).click()
  f=out/(name+'.json');d.value.save_as(f);return json.loads(f.read_text())
 try:
  b,q=launch(base);old=run(q,'r191');assert old['revision']=='0.1-R191',old['revision'];b.close()
  b,q=launch(app);new=run(q,'r200');assert new['revision']=='0.1-R241' and new['runId']!=old['runId']
  q.get_by_role('button',name='Detalhes técnicos').click();expect(q.get_by_role('heading',name='Histórico local (2/15)',exact=True)).to_be_visible()
  expect(q.get_by_text('Alteração de revisão detectada: 0.1-R191 → 0.1-R241',exact=True)).to_be_visible()
  q.screenshot(path=str(out/'history.png'));note('mudança revisão',{'previous':old['revision'],'current':new['revision'],'runIds':[old['runId'],new['runId']],'historyCount':2})
  q.get_by_role('button',name='Limpar histórico').click();q.get_by_role('button',name='Cancelar',exact=True).click();expect(q.get_by_role('heading',name='Histórico local (2/15)',exact=True)).to_be_visible()
  q.get_by_role('button',name='Limpar histórico').click();q.get_by_role('button',name='Confirmar',exact=True).click();expect(q.get_by_role('heading',name='Histórico local (0/15)',exact=True)).to_be_visible();q.reload();q.get_by_role('button',name='Detalhes técnicos').click();expect(q.get_by_role('heading',name='Histórico local (0/15)',exact=True)).to_be_visible();note('limpeza',{'cancelPreserved':2,'confirmed':0,'afterReload':0})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
 finally:
  try:b.close()
  except:pass
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

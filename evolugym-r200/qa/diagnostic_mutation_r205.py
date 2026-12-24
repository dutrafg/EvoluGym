"""Dois mutantes de diagnóstico isolados: oráculo alterado e asserções suprimidas."""
import argparse,hashlib,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]};original=app.read_text()
mutations=[
 ('valor-incompatível','egR205Compare("U6({...K6,rest:120}).rest===120","===",(U6({...K6,rest:120}).rest),(120))','egR205Compare("U6({...K6,rest:120}).rest===120","===",(U6({...K6,rest:120}).rest),(121))','FAIL'),
 ('sem-asserção',"let assertions=c.assertions.filter(a=>a.tipo==='asserção');","let assertions=id==='settings'?[]:c.assertions.filter(a=>a.tipo==='asserção');","WARN")]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 try:
  for label,old,new,expected in mutations:
   assert original.count(old)==1,(label,original.count(old))
   path=out/(label+'.html');path.write_text(original.replace(old,new,1))
   q=b.new_page(accept_downloads=True)
   try:
    q.goto(path.resolve().as_uri()+'#/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
    q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=90000)
    with q.expect_download() as d:q.get_by_role('button',name='Exportar JSON',exact=True).click()
    dest=out/(label+'.json');d.value.save_as(dest);data=json.loads(dest.read_text())
    settings=next(x for x in data['checks'] if x['id']=='settings')
    assert settings['status']==expected and data['total']==22,(label,settings,data['total'])
    assert any(x['id']=='storage' and x['status']=='PASS' for x in data['checks'])
    r['steps'].append({'step':label,'observed':{'expectedStatus':expected,'actualStatus':settings['status'],'mutantHash':hashlib.sha256(path.read_bytes()).hexdigest(),'assertions':settings.get('assertions'),'runnerContinued':True}});print(label,settings['status'],flush=True)
   finally:q.close();path.unlink(missing_ok=True)
 except Exception as e:r['failure']=str(e) or repr(e);print('FAIL',r['failure'])
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if 'failure' in r else 0)

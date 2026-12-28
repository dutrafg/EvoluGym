"""Injeções controladas no motor real de restauração; somente DB sintético."""
import json,argparse,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'cases':[]};incoming=Path(a.backup).read_text()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page()
 q.goto(app.as_uri()+'#/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Controle rollback QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
 def snapshot():return q.evaluate('async()=>{const x=JSON.parse(await __EG_PRO__.exportBackup());delete x.exportedAt;delete x.checksum;return x}')
 before=snapshot();assert before['legacy']['rowsCount']==1
 for stage in ['staging','commit','settings']:
  caught=q.evaluate('async ([data,stage])=>{try{await __EG_PRO__.importBackup(data,__EG_PRO__.dbName,{injectFailureAt:stage});return null}catch(e){return e.message}}',[incoming,stage])
  after=snapshot();same=before==after
  r['cases'].append({'stage':stage,'observedError':caught,'sameSnapshot':same})
  
  if not same:
   (out/(stage+'-before.json')).write_text(json.dumps(before,ensure_ascii=False,indent=2));(out/(stage+'-after.json')).write_text(json.dumps(after,ensure_ascii=False,indent=2))
  assert caught and same,(stage,caught,same)
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(r)

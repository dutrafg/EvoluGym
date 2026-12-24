"""Reproduzir perda intermitente do rascunho de ficha antes do boot em file://."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--cycles',type=int,default=35);p.add_argument('--inject-loss',action='store_true');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'cycles':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').tap();q.locator('#eg-new-stu-name').fill('Aluno rascunho QA');q.get_by_role('button',name='Cadastrar aluno').tap();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  key='eg_pro_draft_'+sid;q.add_init_script("window.__beforeBoot=localStorage.getItem("+json.dumps(key)+")")
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).tap();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  def raw():return q.evaluate('(k)=>localStorage.getItem(k)',key)
  for i in range(a.cycles):
   name='Rascunho QA '+str(i);
   if not q.locator('#eg-presc-name').is_visible():q.get_by_role('button',name=re.compile('Editar dados da ficha')).tap()
   q.locator('#eg-presc-name').fill(name);expect(q.get_by_text('Rascunho salvo no aparelho · Ficha ainda não salva.',exact=True)).to_be_visible(timeout=10000);before=raw();assert json.loads(before)['name']==name
   if a.inject_loss and i==2:
    q.wait_for_timeout(250);q.evaluate('(k)=>localStorage.removeItem(k)',key)
   q.reload(wait_until='domcontentloaded');boot=q.evaluate('()=>window.__beforeBoot');expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();after=raw()
   row={'cycle':i,'beforeName':json.loads(before)['name'],'startupPresent':bool(boot),'afterPresent':bool(after),'afterName':json.loads(after).get('name') if after else None,'confirmedBeforeReload':True,'banner':q.get_by_role('button',name='Recuperar rascunho').is_visible(),'injected':a.inject_loss and i==2};r['cycles'].append(row);print(row,flush=True)
   assert row['banner'] and json.loads(after)['name']==name
   q.get_by_role('button',name='Recuperar rascunho').tap();expect(q.locator('#eg-presc-name')).to_have_value(name)
  q.get_by_role('button',name='← Cancelar / Voltar',exact=True).tap();q.get_by_role('button',name='Descartar e sair').tap();assert not raw()
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

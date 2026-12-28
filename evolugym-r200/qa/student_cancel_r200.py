"""Cancelar cadastro e edição com/sem alterações; evidência de confirmação e ausência de escrita."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def snap():return q.evaluate('async()=>{let x=JSON.parse(await __EG_PRO__.exportBackup());return {legacy:x.legacy,stores:x.stores}}')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def dialog_click(button,accept=True):
  messages=[]
  def handler(d):messages.append(d.message);d.accept() if accept else d.dismiss()
  q.on('dialog',handler);button.click();q.remove_listener('dialog',handler);return messages
 try:
  q.goto(app.as_uri()+'#/personal-local');expect(q.locator('.eg-pro-app')).to_be_visible();initial=snap()
  q.get_by_role('button',name='+ Novo aluno').click();messages=dialog_click(q.get_by_role('button',name='Cancelar',exact=True));expect(q.locator('#eg-new-stu-name')).to_have_count(0);note('cadastro sem edição',{'noDialog':not messages,'noWrite':snap()==initial})
  q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Rascunho aluno QA');messages=dialog_click(q.get_by_role('button',name='Cancelar',exact=True),False)
  retained=q.locator('#eg-new-stu-name').count()>0 and q.locator('#eg-new-stu-name').input_value()=='Rascunho aluno QA'
  if retained:dialog_click(q.get_by_role('button',name='Cancelar',exact=True),True)
  q.get_by_role('button',name='+ Novo aluno').click();reset=q.locator('#eg-new-stu-name').input_value()==''
  note('cadastro com edição',{'dialog':bool(messages),'dismissRetains':retained,'discardResets':reset,'noWrite':snap()==initial})
  q.locator('#eg-new-stu-name').fill('Aluno real QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();q.locator('tbody tr').get_by_role('link',name='Perfil unificado').click();q.get_by_role('tab',name='Dados pessoais',exact=True).click();f=q.locator('form').filter(has=q.get_by_role('heading',name=re.compile('Cadastro Profissional')));before=snap()
  messages=dialog_click(f.get_by_role('button',name='Cancelar edição'));note('editar sem alteração',{'noDialog':not messages,'noWrite':snap()==before})
  f.locator('input[required]').fill('Alteração não salva QA');messages=dialog_click(f.get_by_role('button',name='Cancelar edição'),False);retained=f.locator('input[required]').input_value()=='Alteração não salva QA';messages2=dialog_click(f.get_by_role('button',name='Cancelar edição'),True);reset=f.locator('input[required]').input_value()=='Aluno real QA';q.reload();expect(q.get_by_role('heading',name='Aluno real QA',exact=True)).to_be_visible()
  note('editar com alteração',{'dialog':bool(messages) and bool(messages2),'dismissRetains':retained,'discardResets':reset,'noWrite':snap()==before})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

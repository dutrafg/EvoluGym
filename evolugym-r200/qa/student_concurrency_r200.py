"""STU14: cliques duplos, concorrência real em abas e falha de armazenamento injetada."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1366,'height':900});q=ctx.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s,page=q):page.goto(app.as_uri()+'#'+s);expect(page.locator('.eg-pro-app')).to_be_visible()
 def snap(page=q):return page.evaluate('async()=>{let x=JSON.parse(await __EG_PRO__.exportBackup());return {legacy:x.legacy,stores:x.stores}}')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def form(page=q):page.get_by_role('tab',name='Dados pessoais',exact=True).click();return page.locator('form').filter(has=page.get_by_role('heading',name=re.compile('Cadastro Profissional')))
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Duplo clique QA')
  # Dispatch two clicks to the actual UI element in the same event turn.
  q.get_by_role('button',name='Cadastrar aluno').evaluate('(el)=>{el.click();el.click();}');expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  initial=snap();note('duplo clique cadastro',{'rows':initial['legacy']['rowsCount'],'ids':[x['student']['id'] for x in initial['legacy']['rows']]});assert initial['legacy']['rowsCount']==1,'Duplo clique duplicou aluno';sid=initial['legacy']['rows'][0]['student']['id']
  route('/alunos/'+sid);f=form();f.locator('input[required]').fill('Clique duplo edição QA')
  f.get_by_role('button',name='Salvar cadastro profissional').evaluate('(el)=>{el.click();el.click();}');expect(q.get_by_role('heading',name='Clique duplo edição QA',exact=True)).to_be_visible()
  first=snap();assert first['legacy']['rowsCount']==1 and len(first['stores']['student_meta'])==1 and first['legacy']['rows'][0]['student']['id']==sid
  note('duplo clique edição',{'rows':1,'meta':1,'sameId':True})
  q2=ctx.new_page();route('/alunos/'+sid,q2);form(q2)
  f.locator('input[required]').fill('Conflito não deve gravar QA');f.get_by_role('button',name='Salvar cadastro profissional').click();expect(f.get_by_role('alert')).to_contain_text('Feche as outras abas')
  assert snap()==first;note('aba concorrente',{'rejected':True,'bothBanksUnchanged':True});q2.close()
  q.reload();f=form();f.locator('input[required]').fill('Falha não deve gravar QA')
  # Injetar uma falha de quota na escrita de metadado uma só vez; recuperação usa motor original.
  q.evaluate('()=>{const p=IDBObjectStore.prototype,orig=p.put;window.__qaPutFailed=false;p.put=function(...a){if(this.name==="student_meta"&&!window.__qaPutFailed){window.__qaPutFailed=true;throw new DOMException("QA quota simulada","QuotaExceededError");}return orig.apply(this,a);}}')
  f.get_by_role('button',name='Salvar cadastro profissional').click();expect(f.get_by_role('alert')).to_contain_text('QA quota simulada',timeout=20000)
  assert q.evaluate('()=>window.__qaPutFailed') and snap()==first and q.evaluate('async()=> (await __EG_PRO__.getAll("restore_journal")).length')==0
  note('falha armazenamento',{'injected':True,'explicitError':True,'bothBanksRecovered':True,'journalCleared':True})
  q.reload();expect(q.get_by_role('heading',name='Clique duplo edição QA',exact=True)).to_be_visible()
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

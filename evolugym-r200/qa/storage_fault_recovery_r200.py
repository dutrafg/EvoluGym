"""Falha de commit do diário em atendimento + consultas concorrentes e recuperação real."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1366,'height':900});q=ctx.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s,page=q):page.goto(app.as_uri()+'#'+s);expect(page.locator('.eg-pro-app')).to_be_visible()
 def db(s,page=q):return page.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Falha armazenamento QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();doc=db('prescriptions')[0]
  route('/aluno/'+sid);c=q.locator('.eg-focus-set-card').first;expect(c).to_be_visible();c.get_by_label(re.compile('Carga')).fill('35');c.get_by_label('Reps').fill('11')
  q.wait_for_timeout(250)
  q2=ctx.new_page();q2.on('pageerror',lambda e:r['errors'].append(str(e)));route('/evolucao',q2);q2.get_by_label('Filtrar aluno na evolução').select_option(sid);expect(q2.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0')
  # Injeção de falha transacional: abortar exatamente a próxima gravação do diário ao concluir série.
  q.evaluate("""()=>{window.__faultHits=0;const old=IDBObjectStore.prototype.put;window.__restorePut=()=>IDBObjectStore.prototype.put=old;IDBObjectStore.prototype.put=function(v,...args){const req=old.call(this,v,...args);if(this.name==='active_draft'&&v.id==='active'&&v.draft&&Object.values(v.draft.completedSets).some(Boolean)){window.__faultHits++;this.transaction.abort()}return req}}""")
  c.get_by_role('button',name='Concluir série').click()
  expect(q.get_by_text(re.compile('Sessão não gravada|não gravad|não foi possível',re.I)).first).to_be_visible(timeout=12000)
  hits=q.evaluate('()=>window.__faultHits');assert hits>0
  assert db('sessions')==[] and db('prescriptions')==[doc]
  q2.reload();expect(q2.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0');assert db('sessions',q2)==[]
  q.evaluate('()=>window.__restorePut()');q.reload();expect(q.locator('.eg-focus-set-card').first).to_be_visible()
  c=q.locator('.eg-focus-set-card').first;expect(c.get_by_role('button',name='Concluir série')).to_be_visible();c.get_by_label(re.compile('Carga')).fill('35');c.get_by_label('Reps').fill('11');c.get_by_role('button',name='Concluir série').click();expect(c.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();sess=db('sessions');assert len(sess)==1 and sess[0]['studentId']==sid and sess[0]['totalVolumeKg']==385
  q2.reload();expect(q2.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','385');assert db('sessions',q2)==sess and db('prescriptions')==[doc]
  note('LOAD-10',{'injectedAborts':hits,'querySecondTab':True,'noSessionOnFailure':True,'samePrescription':True,'noCorruption':True,'retryVolumeKg':385,'sessionCount':1,'secondTabUpdated':True})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

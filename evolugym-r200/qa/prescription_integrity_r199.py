from ui_r210 import open_catalog,presc_action,create_student
"""IDs, versões, rascunho, troca de contexto, active única e concorrência pelo editor real."""
import argparse,hashlib,json,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1360,'height':900});q=ctx.new_page()
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s,page=q):page.goto(app.as_uri()+'#'+s);page.wait_for_selector('.eg-pro-app')
 def db():return q.evaluate('async()=>await __EG_PRO__.getAll("prescriptions")')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def edit(sid,pid=None,page=q):
  route('/prescricao?student='+sid+('&prescriptionId='+pid if pid else ''),page)
  expect(page.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled()
 def save(page=q,version=False):
  current=page.locator('#eg-presc-name').input_value()
  presc_action(page,'Salvar nova versão' if version else 'Salvar ficha').click()
  # Mensagem da versão anterior não é evidência da gravação nova.
  expect(page.get_by_text(re.compile(r'Ficha \"'+re.escape(current)+r'\" \(v\d+\) salva neste aparelho com sucesso\.'))).to_be_visible()
 def name(n,page=q):page.locator('#eg-presc-name').fill(n)
 def firstrow(page=q):return page.locator('table.eg-table').filter(has=page.get_by_role('columnheader',name='Reps',exact=True)).first.locator('tbody tr').first
 try:
  route('/personal-local')
  for _ in range(2):
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Gabriel QA');create_student(q);expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.locator('tbody tr')).to_have_count(2)
  ids=[x.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1] for x in q.locator('tbody tr').all()]
  edit(ids[0]);name('Ficha primeira A');save();initial=db()[0]
  assert initial['studentId']==ids[0]
  name('Ficha segunda A');firstrow().locator('td').nth(2).locator('input').fill('15');save(version=True)
  revised=db()[0];assert revised['id']==initial['id'] and revised['version']==2
  assert revised['versions'][0]['name']==initial['name'] and revised['versions'][0]['days']==initial['days'],revised['versions']
  assert revised['days'][0]['exercises'][0]['sets'][0]['reps']=='15'
  note('versão anterior íntegra',{'id':revised['id'],'before':initial['name'],'beforeReps':initial['days'][0]['exercises'][0]['sets'][0]['reps'],'after':revised['name'],'afterReps':15,'version':2})
  name('Cópia B');q.locator('select#eg-presc-student,select[aria-label="Aluno vinculado"]').select_option(ids[1]) if q.locator('select#eg-presc-student,select[aria-label="Aluno vinculado"]').count() else q.locator('select').filter(has=q.get_by_role('option',name=re.compile('Gabriel QA'))).first.select_option(ids[1])
  q.get_by_role('button',name='Vincular esta ficha ao aluno').click();expect(q.locator('#eg-presc-name')).to_have_value('Cópia B');save()
  rows=db();bcopy=next(x for x in rows if x['studentId']==ids[1]);assert bcopy['id']!=revised['id'] and bcopy['days'][0]['id']!=revised['days'][0]['id'] and bcopy['days'][0]['exercises'][0]['id']!=revised['days'][0]['exercises'][0]['id']
  assert next(x for x in rows if x['studentId']==ids[0])==revised
  note('cópia sem reatribuição',{'a':revised['id'],'b':bcopy['id'],'aVersion':2,'bVersion':1})
  presc_action(q,"+ Nova ficha").click();name('Nova vigente B');save();rows=db()
  bset=[x for x in rows if x['studentId']==ids[1]];active=[x for x in bset if x['active']];assert len(bset)==2 and len(active)==1 and active[0]['name']=='Nova vigente B'
  bnew=active[0];note('uma ficha vigente após nova',{'bTotal':2,'bActive':len(active),'activeId':bnew['id']})
  name('Descartar modificação');q.get_by_role('button',name='← Cancelar / Voltar').click();q.get_by_role('button',name='Descartar e sair').click();expect(q.get_by_role('link',name='Abrir no Construtor 3.0')).to_be_visible()
  edit(ids[1],bnew['id']);expect(q.locator('#eg-presc-name')).to_have_value('Nova vigente B')
  assert next(x for x in db() if x['id']==bnew['id'])==bnew
  note('cancelar preserva persistência',bnew['id'])
  edit(ids[1],revised['id']);expect(q.get_by_text('A ficha indicada não pertence ao aluno ou não existe. Nenhuma outra ficha será usada.',exact=True)).to_be_visible()
  assert q.locator('#eg-presc-name').input_value()!=revised['name']
  note('deep link outro aluno bloqueado',True)
  edit(ids[1],bnew['id']);q2=ctx.new_page();edit(ids[1],bnew['id'],q2)
  name('Atualização da primeira aba');save()
  name('Atualização concorrente obsoleta',q2);q2.get_by_role('button',name='Salvar ficha',exact=True).click()
  expect(q2.get_by_text(re.compile('Ficha alterada por outro contexto'))).to_be_visible()
  assert next(x for x in db() if x['id']==bnew['id'])['name']=='Atualização da primeira aba'
  note('concorrência ficha bloqueada',True);q2.get_by_role('button',name='← Cancelar / Voltar',exact=True).click();q2.get_by_role('button',name='Descartar e sair').click();expect(q2.get_by_role('link',name='Abrir no Construtor 3.0')).to_be_visible();q2.close()
  # Atualização de ficha durante sessão real não altera a cópia imutável em execução.
  route('/aluno/'+ids[1]);expect(q.locator('.eg-focus-set-card').first).to_be_visible();first=q.locator('.eg-focus-set-card').first
  first.get_by_label('Reps').fill('12');first.get_by_role('button',name='Concluir série').click()
  q2=ctx.new_page();edit(ids[1],bnew['id'],q2);name('Ficha alterada durante execução',q2);firstrow(q2).locator('td').nth(2).locator('input').fill('22');save(q2);q2.close()
  q.reload();expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  session=q.evaluate('async()=> (await __EG_PRO__.getAll("sessions"))[0]')
  assert session['prescriptionName']=='Atualização da primeira aba' and session['prescriptionVersion']==2 and session['exercises'][0]['sets'][0]['reps']=='12',session
  note('sessão congelada na versão original',{'version':session['prescriptionVersion'],'name':session['prescriptionName'],'reps':12})
 except Exception as e:
  import traceback
  r['failure']=(str(e) or repr(e));r['traceback']=traceback.format_exc();print('FAIL',r['traceback'],flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:
  r['body']=q.locator('body').inner_text()[:3000];b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

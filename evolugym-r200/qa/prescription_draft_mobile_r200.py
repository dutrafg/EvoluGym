from ui_r210 import open_catalog,presc_action
"""Cancelar fichas novas, recuperar rascunho após reload/backup, validar versão e aluno."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup);d=json.loads(fixture.read_text());sid=d['stores']['sessions'][0]['studentId'];presc=next(x for x in d['stores']['prescriptions'] if x['studentId']==sid);pid=presc['id'];other=next(x['student']['id'] for x in d['legacy']['rows'] if x['student']['id']!=sid and x['student']['name']==next(y['student']['name'] for y in d['legacy']['rows'] if y['student']['id']==sid))
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'environment':{'viewport':[390,844],'touch':'emulated'},'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,accept_downloads=True)
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s,page=q):page.goto(app.as_uri()+'#'+s);expect(page.locator('.eg-pro-app')).to_be_visible()
 def edit(page=q,id_=sid,pid_=pid):
  target='/prescricao?student='+id_+('&prescriptionId='+pid_ if pid_ else '');same=page.url==app.as_uri()+'#'+target;route(target,page)
  if same:page.reload()
  expect(page.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled()
  expand(page)
  if pid_:
   saved=next(x for x in rows(page) if x['id']==pid_);expect(page.locator('#eg-presc-name')).to_have_value(saved['name'])
 def expand(page=q):
  # O carregamento assíncrono pode recolher metadados após renderização inicial.
  field=page.locator('#eg-presc-name');toggle=page.get_by_role('button',name=re.compile('Editar dados da ficha'))
  page.wait_for_timeout(400)
  for _ in range(4):
   if field.is_visible():break
   if toggle.is_visible():toggle.tap()
   page.wait_for_timeout(300)
  expect(field).to_be_visible()
 def rows(page=q):return page.evaluate('async()=>await __EG_PRO__.getAll("prescriptions")')
 def draft(page=q,id_=sid):return page.evaluate('(id)=>JSON.parse(localStorage.getItem("eg_pro_draft_"+id)||"null")',id_)
 def cancel(page=q):page.get_by_role('button',name='← Cancelar / Voltar',exact=True).tap()
 def restore(file,page=q):
  route('/settings',page);page.get_by_role('button',name='Gerenciar módulos e backup').tap();page.locator('input[type=file][accept*="json"]').first.set_input_files(str(file));expect(page.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();page.get_by_role('button',name='Confirmar restauração integral').tap();expect(page.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  restore(fixture);old=rows();edit();presc_action(q,"+ Nova ficha").tap();cancel();assert q.url.endswith(sid) and rows()==old and draft() is None;note('FIC-13',{'returnedId':sid,'noNewRecord':True,'noDraft':True})
  edit();presc_action(q,"+ Nova ficha").tap();expand(q);q.locator('#eg-presc-name').fill('Nova descartada QA');assert draft()['name']=='Nova descartada QA';cancel();expect(q.get_by_role('dialog')).to_be_visible();q.get_by_role('button',name='Descartar e sair').tap();expect(q.get_by_role('link',name='Abrir no Construtor 3.0')).to_be_visible();assert rows()==old and draft() is None;note('FIC-14',{'confirmed':True,'noDraft':True,'noRecord':True})
  edit();q.locator('#eg-presc-name').fill('Alteração temporária QA');before=draft();expect(q.get_by_text('Rascunho salvo no aparelho · Ficha ainda não salva.',exact=True)).to_be_visible();q.reload();expect(q.get_by_role('button',name='Recuperar rascunho')).to_be_visible();q.get_by_role('button',name='Recuperar rascunho').tap();expand(q);expect(q.locator('#eg-presc-name')).to_have_value('Alteração temporária QA');assert draft()['id']==pid
  cancel();q.get_by_role('button',name='Restaurar versão salva').tap();expand(q);expect(q.locator('#eg-presc-name')).to_have_value(presc['name']);assert rows()==old and draft() is None;note('FIC-16',{'restoredDraftId':before['id'],'studentId':before['studentId'],'discardRestored':True,'dbUnchanged':True})
  edit();q.locator('#eg-presc-name').fill('Rascunho transferido QA');originalDraft=draft();cancel();q.get_by_role('button',name='Manter rascunho e sair').tap()
  edit(q,other,None);assert q.get_by_role('button',name='Recuperar rascunho').count()==0 and draft(id_=other) is None
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').tap()
  with q.expect_download() as dl:q.get_by_role('button',name='Exportar backup completo').tap()
  file=out/'draft-backup.json';dl.value.save_as(file);export=json.loads(file.read_text());assert export['drafts']['prescriptions']==[{'studentId':sid,'draft':originalDraft}]
  # Restore into a new origin context via the actual restore UI.
  q2=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);q2.on('pageerror',lambda e:r['errors'].append(str(e)));restore(file,q2);edit(q2,sid,pid);expect(q2.get_by_role('button',name='Recuperar rascunho')).to_be_visible();assert draft(q2)==originalDraft
  q2.get_by_role('button',name='Recuperar rascunho').tap();expand(q2);expect(q2.locator('#eg-presc-name')).to_have_value('Rascunho transferido QA');q2.get_by_role('button',name='Salvar ficha',exact=True).tap();expect(q2.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  saved=[x for x in rows(q2) if x['id']==pid];assert len(saved)==1 and saved[0]['name']=='Rascunho transferido QA' and saved[0]['studentId']==sid and saved[0]['version']==presc['version']+1 and draft(q2) is None
  note('backup rascunho ficha',{'sameDraft':True,'crossStudentDraftAbsent':True,'exportChecksum':export['checksum'],'restoredId':saved[0]['id'],'savedVersion':saved[0]['version'],'cleared':True,'noDuplicate':len(rows(q2))==len(old),'oldSnapshot':saved[0]['versions'][-1]['name']==presc['name']})
  # Create a second prescription for the same student; recovery of draft from the first must not silently edit the second.
  presc_action(q2,"+ Nova ficha").tap();expand(q2);q2.locator('#eg-presc-name').fill('Ficha alternativa QA');q2.get_by_role('button',name='Salvar ficha',exact=True).tap();expect(q2.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  alternate=next(x for x in rows(q2) if x['name']=='Ficha alternativa QA')
  edit(q2,sid,pid);expect(q2.locator('#eg-presc-name')).to_have_value('Rascunho transferido QA');q2.locator('#eg-presc-name').fill('Rascunho ficha original QA');firstDraft=draft(q2);assert firstDraft['id']==pid,firstDraft['id']
  edit(q2,sid,alternate['id']);expect(q2.get_by_role('button',name='Recuperar rascunho')).to_be_visible();expect(q2.locator('#eg-presc-name')).to_have_value(alternate['name'])
  q2.locator('#eg-presc-name').fill('Não sobrescrever QA');assert draft(q2)==firstDraft,'rascunho anterior sobrescrito'
  q2.get_by_role('button',name='Recuperar rascunho').tap();expand(q2);expect(q2.locator('#eg-presc-name')).to_have_value('Rascunho ficha original QA');q2.get_by_role('button',name='Salvar ficha',exact=True).tap();expect(q2.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  after=rows(q2);assert next(x for x in after if x['id']==pid)['name']=='Rascunho ficha original QA';assert next(x for x in after if x['id']==alternate['id'])['name']==alternate['name']
  note('rascunho outra ficha mesmo aluno',{'draftId':firstDraft['id'],'otherPrescriptionId':alternate['id'],'otherNamePreserved':True,'savedCorrectId':True,'draftCleared':draft(q2) is None})

 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);(q2 if 'q2' in locals() else q).screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

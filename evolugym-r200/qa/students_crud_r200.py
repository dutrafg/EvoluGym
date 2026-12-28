from ui_r210 import create_student
"""Provas independentes do cadastro, cancelamento, identidade e rotas inválidas, com base sintética."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup).resolve()
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1360,'height':900})
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def snapshot():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  old=snapshot();route('/personal-local');oldids={x['student']['id'] for x in old['legacy']['rows']}
  q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Cadastro Mínimo QA');create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  row=q.locator('tbody tr').filter(has_text='Cadastro Mínimo QA');expect(row).to_have_count(1);sid=row.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1];current=snapshot();added=next(x['student'] for x in current['legacy']['rows'] if x['student']['id']==sid);note('STU-01',{'id':sid,'unique':sid not in oldids,'added':len(current['legacy']['rows'])-len(old['legacy']['rows']),'optionalEmpty':all(not added.get(k) for k in ['goals','notes','restrictions']),'listVisible':True})
  q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Não Salvar QA');q.once('dialog',lambda d:d.accept());q.get_by_role('button',name='Fechar',exact=True).click();q.reload();expect(q.locator('tbody tr').filter(has_text='Não Salvar QA')).to_have_count(0);after=snapshot();note('cancelar cadastro',{'noExtra':after['legacy']['rows']==current['legacy']['rows'],'unsubmittedVisible':False})
  # Perfil inexistente não pode carregar automaticamente outro aluno, nem oferecer ação de treino.
  bad=[]
  for id_ in ['nao-existe-qa','00000000-0000-4000-8000-000000000000']:
   route('/alunos/'+id_);q.wait_for_timeout(150);body=q.locator('body').inner_text();links=q.get_by_role('link',name='Iniciar atendimento').count();bad.append({'id':id_,'body':body[:1500],'invalidMessage':bool(re.search(r'não encontrado|não existe|inexistente|inválido',body,re.I)),'trainingLinks':links,'otherStudent':any(x['student']['name'] in body for x in current['legacy']['rows'])})
  note('STU-13',bad)
  # Arquivar/restaurar por situação, testar confirmação cancelada, links e reload.
  target=next(x['studentId'] for x in old['stores']['sessions']);other=next(x['student']['id'] for x in old['legacy']['rows'] if x['student']['id']!=target and x['student']['name']==next(y['student']['name'] for y in old['legacy']['rows'] if y['student']['id']==target))
  def student(id_):return next(x['student'] for x in snapshot()['legacy']['rows'] if x['student']['id']==id_)
  def profile():
   route('/alunos/'+target);q.get_by_role('tab',name='Visão geral',exact=True).click();expect(q.get_by_role('tab',name='Dados pessoais',exact=True)).to_be_visible();q.get_by_role('tab',name='Dados pessoais',exact=True).click();return q.locator('select').filter(has=q.locator('option[value=arquivado]'))
  def set_status(value,confirm=True):
   status=profile();status.select_option(value)
   dialogs=[]
   def handle(d):dialogs.append(d.message);d.accept() if confirm else d.dismiss()
   q.once('dialog',handle);q.get_by_role('button',name='Salvar cadastro profissional').click()
   if confirm:expect(q.get_by_text('Dados profissionais salvos localmente.')).to_be_visible(timeout=20000)
   else:q.wait_for_timeout(150)
   assert len(dialogs)==1,dialogs
  set_status('arquivado',False);assert not student(target)['archivedAt']
  set_status('arquivado',True);archived=snapshot();meta=next(x for x in archived['stores']['student_meta'] if x['studentId']==target);legacy=next(x['student'] for x in archived['legacy']['rows'] if x['student']['id']==target)
  route('/personal-local');q.locator('#eg-stu-filter').select_option('archived');expect(q.locator(f'a[href$="/alunos/{target}"]')).to_have_count(1);listed=True
  q.reload();q.locator('#eg-stu-filter').select_option('archived');expect(q.locator(f'a[href$="/alunos/{target}"]')).to_have_count(1)
  route('/aluno/'+target);expect(q.get_by_role('heading',name='Aluno arquivado',exact=True)).to_be_visible();assert q.locator('.eg-focus-set-card').count()==0
  route('/alunos/'+target);expect(q.get_by_text('Aluno arquivado — histórico preservado')).to_be_visible()
  q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click()
  expect(q.locator('[data-session-id]').first).to_be_visible()
  # A política oferece arquivamento, não exclusão definitiva; novo homônimo não herda vínculos.
  controls=q.get_by_role('button').all_text_contents()
  assert not any(re.search(r'excluir aluno|exclusão definitiva|apagar aluno',x,re.I) for x in controls),controls
  archivedName=student(target)['name'];route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(archivedName);create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  withNew=snapshot();newIds={x['student']['id'] for x in withNew['legacy']['rows']}-{x['student']['id'] for x in archived['legacy']['rows']};assert len(newIds)==1
  newId=newIds.pop();route('/alunos/'+newId);expect(q.get_by_role('heading',name=archivedName,exact=True)).to_be_visible();q.reload();expect(q.get_by_role('heading',name=archivedName,exact=True)).to_be_visible()
  savedNew=snapshot();assert newId not in (target,other)
  assert all(not any(x.get('studentId')==newId for x in savedNew['stores'][k]) for k in ['sessions','agenda','prescriptions'])
  note('STU-11',{'archiveOnly':True,'preservedArchivedId':student(target)['id']==target and bool(student(target)['archivedAt']),'newId':newId,'oldIds':[target,other],'noInheritedLinks':True,'historyPreserved':all(archived['stores'][k]==savedNew['stores'][k] for k in ['sessions','agenda','prescriptions']),'reloadVerified':True})
  set_status('ativo');restored=snapshot();route('/personal-local');expect(q.locator(f'a[href$="/alunos/{target}"]')).to_have_count(1)
  otherBefore=next(x['student'] for x in old['legacy']['rows'] if x['student']['id']==other)
  assert student(other)==otherBefore
  historyPreserved=all(archived['stores'][key]==old['stores'][key]==restored['stores'][key] for key in ['sessions','agenda','prescriptions'])
  note('STU-10',{'metaStatus':meta['status'],'legacyArchived':bool(legacy.get('archivedAt')),'listedArchived':listed,'historyUnchanged':historyPreserved,'restored':not student(target)['archivedAt'],'homonymUnchanged':student(other)==otherBefore,'blockedArchivedTraining':True,'cancelPreserved':True,'revision':restored['revision']})
  # Renomear apenas um homônimo, manter UUID e vinculação, reabrir e comprovar o outro.
  profile();form=q.locator('form').filter(has=q.get_by_role('heading',name=re.compile('Cadastro Profissional')));form.locator('input[required]').first.fill('Gabriel Renomeado QA');form.get_by_role('button',name='Salvar cadastro profissional').click();expect(q.get_by_role('heading',name='Gabriel Renomeado QA',exact=True)).to_be_visible()
  q.reload();expect(q.get_by_role('heading',name='Gabriel Renomeado QA',exact=True)).to_be_visible()
  renamed=snapshot();note('STU-05',{'id':target,'otherId':other,'sameId':student(target)['id']==target,'otherUnchanged':student(other)==otherBefore,'renamed':student(target)['name'],'linksPreserved':all(renamed['stores'][key]==old['stores'][key] for key in ['sessions','agenda','prescriptions'])})

 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

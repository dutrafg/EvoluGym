from ui_r210 import open_catalog,presc_action
"""Exercício personalizado, sinônimos, edição/arquivamento e backup real de favoritos."""
import argparse,json,hashlib,re
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
im=Image.new('RGB',(24,16),(24,112,74));image=out/'synthetic-exercise.png';im.save(image);imageHash=hashlib.sha256(image.read_bytes()).hexdigest()
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1360,'height':900},accept_downloads=True)
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def db(s):return q.evaluate('async s=>await __EG_PRO__.getAll(s)',s)
 def enter(ctx):
  route({'biblioteca':'/biblioteca','prescricao':'/prescricao','programas':'/programas'}[ctx])
  if ctx=='programas':q.get_by_role('heading',name='Divisão ABC Clássica').locator('..').locator('..').get_by_role('button',name='Editar',exact=True).click()
  p=open_catalog(q,ctx);expect(p).to_be_visible();return p
 def find(picker,t):
  picker.locator('input[type=search],#eg-cat-search').first.fill(t);q.wait_for_timeout(100)
  return picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)')
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Catálogo QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  picker=enter('biblioteca');picker.get_by_role('button',name='+ Novo exercício personalizado').click();form=picker.locator('form');form.get_by_placeholder('Ex.: Supino articulado convergente').fill('Supino reto com barra');form.get_by_label('Sinônimos (separados por vírgula)').fill('Peitoral edição QA, máquina QÁ');form.get_by_label('Músculo secundário').fill('Tríceps');form.get_by_label('Padrão de movimento').fill('Empurrar');form.get_by_label('Orientações de execução').fill('Orientação de teste sintético.');form.get_by_label('Erros comuns').fill('Erro sintético QA.')
  bad=out/'invalid.png';bad.write_bytes(b'invalid')
  field=form.locator('input[type=file]');field.set_input_files(str(bad));expect(form.get_by_role('alert')).to_be_visible()
  field.set_input_files(str(image));expect(form.get_by_alt_text('Prévia da mídia local')).to_be_visible()
  assert form.get_by_alt_text('Prévia da mídia local').evaluate('(e)=>e.naturalWidth')==24
  form.get_by_role('button',name='Salvar exercício').click();expect(q.get_by_text(re.compile('Exercício personalizado salvo'))).to_be_visible()
  item=db('custom_exercises')[0];cid=item['id'];assert cid!='0025'
  assert item['media']['size']==image.stat().st_size;import base64;assert hashlib.sha256(base64.b64decode(item['media']['data'].split(',')[1])).hexdigest()==imageHash
  for context in ['biblioteca','prescricao','programas']:
   picker=enter(context);assert set(find(picker,'Supino reto com barra'))>={cid,'0025'};assert find(picker,'maquina qa')==[cid];note('sinônimo '+context,{'id':cid,'search':'maquina qa','original':'0025'})
  route('/prescricao?student='+sid);picker=open_catalog(q,"prescricao");assert find(picker,'maquina qa')==[cid];picker.locator('[data-catalog-id="'+cid+'"]').get_by_role('button',name='Adicionar Supino reto com barra',exact=True).click();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();doc=db('prescriptions')[0];assert any(e.get('catalogId')==cid for d in doc['days'] for e in d['exercises'])
  # Executar o personalizado real, e manter identificação no snapshot histórico.
  route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card').first).to_be_visible()
  q.get_by_role('button',name='Ver lista',exact=True).click()
  # Nome duplicado com catálogo original: ficha possui personalizado, seleciona o último.
  chosen=q.get_by_text(re.compile(r'^\d+\. Supino reto com barra$')).last.locator('../..')
  chosen.get_by_role('button',name='Focar',exact=True).click()
  expect(q.get_by_text(re.compile('Exercício .*: Supino reto com barra$'))).to_be_visible()
  c=q.locator('.eg-focus-set-card').first;c.get_by_label(re.compile('Carga')).fill('26');c.get_by_label('Reps').fill('11');c.get_by_role('button',name='Concluir série').click();expect(c.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  ss=db('sessions')[0];executed=next(e for e in ss['exercises'] if e.get('catalogId')==cid);assert ss['studentId']==sid and executed['sets'][0]['volumeKg']==286
  picker=enter('biblioteca');find(picker,'maquina qa');row=picker.locator('[data-catalog-id="'+cid+'"]');expect(row).to_contain_text('Erro sintético QA.');expect(row).to_contain_text('Orientação de teste sintético.');expect(row).to_contain_text('Peitoral');expect(row).to_contain_text('Secundários: Tríceps');row.get_by_role('button',name='Mídia local',exact=True).click();pic=row.get_by_alt_text('Mídia local de Supino reto com barra');pic.evaluate('(el)=>el.decode()');assert pic.evaluate('(el)=>[el.naturalWidth,el.naturalHeight]')==[24,16];note('detalhes mídia',{ 'id':cid,'primary':'Peitoral','secondary':'Tríceps','guidance':True,'commonErrors':True,'dimensions':[24,16] })
  row.get_by_role('button',name='Editar',exact=True).click();form=picker.locator('form');form.get_by_placeholder('Ex.: Supino articulado convergente').fill('Supino personalizado atualizado QA');form.get_by_role('button',name='Salvar exercício').click();expect(q.get_by_text(re.compile('Exercício personalizado salvo'))).to_be_visible()
  updated=db('custom_exercises')[0];assert updated['id']==cid and updated['name']=='Supino personalizado atualizado QA' and db('prescriptions')[0]==doc
  find(picker,'maquina qa');row=picker.locator('[data-catalog-id="'+cid+'"]');row.get_by_role('button',name='Arquivar',exact=True).click();row.get_by_role('button',name='Confirmar arquivamento').click();expect(q.get_by_text(re.compile('Exercício arquivado'))).to_be_visible()
  assert db('custom_exercises')[0]['archived'] is True and db('prescriptions')[0]==doc
  for context in ['biblioteca','prescricao','programas']:
   picker=enter(context);assert find(picker,'maquina qa')==[]
  picker=enter('biblioteca');picker.get_by_role('button',name='Arquivados (1)').click();picker.get_by_role('button',name='Restaurar Supino personalizado atualizado QA').click();expect(q.get_by_text(re.compile('Exercício restaurado'))).to_be_visible();assert find(picker,'maquina qa')==[cid]
  note('editar e arquivar preservando referências',{'id':cid,'updatedName':updated['name'],'oldPrescriptionUnchanged':db('prescriptions')[0]==doc,'restored':True})
  picker.locator('[data-catalog-id="'+cid+'"]').get_by_role('button',name='Favoritar Supino personalizado atualizado QA').click()
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click()
  with q.expect_download() as dl:q.get_by_role('button',name='Exportar backup completo').click()
  backup=out/'backup.json';dl.value.save_as(backup);data=json.loads(backup.read_text());assert data['catalogFavorites']==[cid] and data['stores']['custom_exercises'][0]['id']==cid
  q2=b.new_page(viewport={'width':1360,'height':900},accept_downloads=True);q2.goto(app.as_uri()+'#/settings');q2.get_by_role('button',name='Gerenciar módulos e backup').click();q2.locator('input[type=file][accept*="json"]').first.set_input_files(str(backup));expect(q2.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q2.get_by_role('button',name='Confirmar restauração integral').click();expect(q2.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  q2.goto(app.as_uri()+'#/biblioteca');p2=q2.locator('[data-eg-catalog-picker="biblioteca"]');p2.locator('#eg-cat-search').fill('maquina qa');expect(p2.locator('[data-catalog-id="'+cid+'"]')).to_be_visible();p2.locator('[data-catalog-id="'+cid+'"]').get_by_role('button',name='Remover Supino personalizado atualizado QA dos favoritos').wait_for()
  restored=q2.evaluate('async()=>({custom:await __EG_PRO__.getAll("custom_exercises"),prescriptions:await __EG_PRO__.getAll("prescriptions")})');assert restored['custom']==data['stores']['custom_exercises'] and restored['prescriptions']==data['stores']['prescriptions']
  q2.context.set_offline(True);p2.locator('[data-catalog-id="'+cid+'"]').get_by_role('button',name='Mídia local',exact=True).click();im2=p2.get_by_alt_text('Mídia local de Supino personalizado atualizado QA');expect(im2).to_be_visible();im2.evaluate('(el)=>el.decode()');assert im2.evaluate('(el)=>[el.naturalWidth,el.naturalHeight]')==[24,16]
  assert hashlib.sha256(base64.b64decode(restored['custom'][0]['media']['data'].split(',')[1])).hexdigest()==imageHash
  assert q2.evaluate('()=>__EG_PRO__.getAll("sessions")')==data['stores']['sessions']==[ss]
  note('E2E-07',{'id':cid,'student':sid,'prescriptionId':doc['id'],'sessionId':ss['id'],'executedCatalogId':executed['catalogId'],'volumeKg':executed['sets'][0]['volumeKg'],'historyRestored':True,'favoriteRestored':True,'mediaRestored':True,'catalogCrossContexts':3})
  note('backup integral personalizado e favorito',{'schema':data['schemaVersion'],'id':cid,'favoriteRestored':True,'prescriptionUnchanged':True,'mediaCount':1,'mediaHash':imageHash,'mediaRestoredOffline':True,'mediaDimensions':[24,16],'invalidFileRejected':True})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

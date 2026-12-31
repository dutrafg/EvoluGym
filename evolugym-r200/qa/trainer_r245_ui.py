import os
"""Prova funcional real no HTML portátil: modelo, preparação, carga, persistência e regressão de rotas."""
import json,sys,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
app=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
report={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'pageErrors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('EG_CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 q=b.new_page(viewport={'width':390,'height':844},accept_downloads=True);q.set_default_timeout(10000)
 q.on('pageerror',lambda e:report['pageErrors'].append(str(e)))
 q.on('dialog',lambda d:d.accept())
 def route(path):
  q.goto(app.as_uri()+'#'+path);expect(q.locator('.eg-pro-app')).to_be_visible()
 def step(name,detail=True):
  report['steps'].append({'name':name,'observed':detail});print(name,detail,flush=True)
 try:
  route('/prescricao?student=sem_aluno')
  engine=q.evaluate('''()=>{const a=__EG_PRO__.trainer243,ex={id:"e",name:"Exemplo",muscle:"Peitoral",secondaryMuscles:["Tríceps","Tríceps","Peitoral"],equipment:"halter",block:"principal",sets:[{type:"aquecimento",reps:"12",weightKg:10,rest:45},{type:"trabalho",reps:"10",weightKg:20,rest:0,rir:2}]};let rejected=0;for(const x of ["0x10","3x0","3x10 30kg 901s","3x10 1100kg","3x10 lixo"])try{a.quickSeries(x,ex)}catch{rejected++}const v=a.muscleVolume({days:[{exercises:[ex]}]},.5);const p={id:"f",studentId:"a",version:1,days:[{exercises:[ex]}]},session={id:"s",studentId:"a",status:"completed",prescriptionId:"f",prescriptionVersion:1,dayIdx:0,exercises:[{exerciseId:"e",sets:[{setIndex:2,done:true,reps:10,weightKg:20,rir:3}]}]};return {rejected,volume:v,step:a.equipmentIncrement("Halteres",2.5),next:a.progression(p,session,{model:"linear",byEquipment:true})[0]?.changes[0]?.weightKg,quick:a.quickSeries("1x8 0kg 0s RIR 0",ex).at(-1)}}''')
  assert engine['rejected']==5 and engine['step']==2 and engine['next']==22 and engine['quick']['rest']==0 and engine['quick']['weightKg']==0 and engine['quick']['rir']==0,engine
  assert engine['volume']==[{'muscle':'Peitoral','direct':1,'indirect':0,'weighted':1},{'muscle':'Tríceps','direct':0,'indirect':1,'weighted':.5}],engine
  step('Motor de entrada, progressão e volume indireto',engine)

  expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled()
  expect(q.locator('.eg-r243-protocols').filter(has=q.get_by_text('Modelos de séries',exact=True))).to_have_count(1)
  q.locator('#eg-presc-name').fill('QA Trainer R245')
  panel=q.locator('.eg-r243-protocols').first
  panel.locator('summary').click()
  panel.get_by_label('Modelo de séries reutilizável').select_option('serie_prep_only')
  panel.get_by_role('button',name='Aplicar modelo',exact=True).click()
  expect(q.locator('.eg-presc-series tbody tr')).to_have_count(2)
  types=q.locator('.eg-presc-series tbody tr select[aria-label="Tipo da série"]').evaluate_all('(xs)=>xs.map(x=>x.value)')
  assert types==['aquecimento','preparatoria'],types
  step('Preparação exclusiva',types)
  panel.get_by_label('Nome do modelo de séries').fill('QA somente preparação')
  panel.get_by_role('button',name='Salvar modelo',exact=True).click()
  expect(panel.get_by_text('Modelo salvo no armazenamento local.')).to_be_visible()
  backup=q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
  assert len(backup['settings']['seriesProtocols'])==1 and backup['settings']['seriesProtocols'][0]['name']=='QA somente preparação'
  assert not backup['settings']['seriesProtocols'][0]['sets'][0].get('weightKg')
  step('Modelo próprio incluído no backup validado',backup['settings']['seriesProtocols'][0]['name'])
  q.get_by_role('button',name='Salvar ficha',exact=True).click()
  q.wait_for_timeout(500)
  entries=q.evaluate('async()=>await __EG_PRO__.getAll("prescriptions")')
  assert any(e['name']=='QA Trainer R245' and len(e['days'][0]['exercises'][0]['sets'])==2 for e in entries),entries
  saved=next(e for e in entries if e['name']=='QA Trainer R245')
  assert q.evaluate('x=>__EG_PRO__.analyzePrescription(x).workingSets',saved)==0
  step('Ficha sem aluno e sem séries efetivas salva no IndexedDB',saved['id'])
  route('/prescricao?student=sem_aluno&prescriptionId='+saved['id'])
  panel=q.locator('.eg-r243-protocols').first
  if not panel.evaluate('el=>el.open'):panel.locator('summary').click()
  assert 'QA somente preparação' in panel.get_by_label('Modelo de séries reutilizável').text_content(),panel.get_by_label('Modelo de séries reutilizável').text_content()
  panel.get_by_label('Modelo de séries reutilizável').select_option('serie_topback')
  panel.get_by_role('button',name='Aplicar modelo',exact=True).click()
  expect(q.locator('.eg-presc-series tbody tr')).to_have_count(5)
  types=q.locator('.eg-presc-series tbody tr select[aria-label="Tipo da série"]').evaluate_all('(xs)=>xs.map(x=>x.value)')
  assert types==['aquecimento','preparatoria','topset','backoff','backoff'],types
  step('Top set e back-off',types)
  panel.get_by_label('Entrada rápida de séries').fill('3x11 27,5kg 0s RIR 2')
  panel.get_by_role('button',name='Montar séries',exact=True).click()
  expect(q.locator('.eg-presc-series tbody tr')).to_have_count(5)
  step('Entrada rápida preserva 2 preparatórias e monta 3 efetivas')
  for width in (360,390,768,1366):
   q.set_viewport_size({'width':width,'height':844})
   q.wait_for_timeout(120)
   panel.scroll_into_view_if_needed()
   assert q.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),width
   q.screenshot(path=str(out/f'prescricao-{width}.png'))
   step('Layout '+str(width))
  q.get_by_role('button',name='Salvar ficha',exact=True).click();q.wait_for_timeout(350)
  for r in ['/personal-local','/programas','/treinos','/evolucao','/biblioteca','/agenda']:
   route(r);body=q.locator('body').inner_text();assert len(body)>100 and '0.1-R245'==q.evaluate('__EG_PRO__.version'),(r,body[:130])
   step('Rota '+r)
  # Real user journey: create learner, save a prescription, finish the set and full session.
  route('/settings')
  ctl=q.get_by_role('button',name='Dados e backup',exact=False).last
  ctl.click()
  q.get_by_role('checkbox',name='Criar cópia local automática diária',exact=False).check()
  q.wait_for_timeout(500)
  route('/personal-local')
  q.get_by_role('button',name='+ Novo aluno').click()
  q.locator('#eg-new-stu-name').fill('Aluno R245 Teste')
  q.get_by_role('button',name='Cadastrar aluno').click()
  expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  sid=q.locator('tbody tr').filter(has_text='Aluno R245 Teste').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid)
  expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled()
  q.locator('#eg-presc-name').fill('Execução R245')
  panel=q.locator('.eg-r243-protocols').first
  if not panel.evaluate('el=>el.open'):panel.locator('summary').click()
  panel.get_by_label('Entrada rápida de séries').fill('2x10 30kg 0s RIR 2')
  panel.get_by_role('button',name='Montar séries',exact=True).click()
  q.get_by_label('Forma de registro da série').last.select_option('time')
  q.get_by_label('Repetições ou tempo').last.fill('35')
  m=q.locator('details.eg-r244-map-panel').filter(has=q.get_by_text('Mapa muscular',exact=True)).first
  m.locator('summary').click()
  expect(m.locator('svg').first).to_be_visible()
  assert m.locator('svg path').count()>20
  m.get_by_label('Silhueta').select_option('female')
  step('Mapa muscular local com duas vistas e silhuetas')
  q.get_by_role('button',name='Salvar ficha',exact=True).click()
  expect(q.get_by_text('salva neste aparelho com sucesso',exact=False)).to_be_visible()
  pid=q.evaluate('async s=>(await __EG_PRO__.getAll("prescriptions")).find(x=>x.studentId===s).id',sid)
  route('/treinos?student='+sid+'&prescriptionId='+pid)
  expect(q.get_by_label('Selecionar ficha de prescrição')).to_have_value(pid)
  expect(q.locator('.eg-r243-set-plan').last).to_contain_text('Pausa 0 s')
  for card in q.locator('.eg-focus-set-card').all():
   card.get_by_role('button',name='Concluir série',exact=True).click()
   expect(card.get_by_role('button',name='Concluída',exact=False)).to_be_visible()
  q.get_by_role('button',name='Concluir sessão',exact=False).click()
  expect(q.get_by_text('concluída e salva como snapshot',exact=False)).to_be_visible()
  sessions=q.evaluate('async()=>await __EG_PRO__.getAll("sessions")')
  assert len(sessions)==1 and sessions[0]['studentId']==sid and sessions[0]['exercises'][0]['sets'][-1]['rest']==0,sessions
  sets=sessions[0]['exercises'][0]['sets']
  assert sets[-1]['durationSec']==35 and not sets[-1]['reps'] and sets[-1]['volumeKg']==0,sets
  assert any(str(x.get('reps'))=='10' and x.get('weightKg')==30 for x in sets[:-1]),sets
  step('Sessão mista real: repetições e 35 s, pausa zero',sets)
  q.wait_for_function('async()=> (await __EG_PRO__.getAll("backup_history",__EG_PRO__.dbName,true)).some(r=>r.kind==="automatico" && JSON.parse(r.text).stores.sessions.length===1)',timeout=15000)
  step('Checkpoint automático após conclusão com sessão persistida')
  route('/evolucao')
  q.get_by_role('button',name='PDF Aderência',exact=True).click()
  modal=q.locator('[data-eg-pdf-preview-modal=true]')
  expect(modal).to_be_visible()
  with q.expect_download() as d:modal.get_by_role('button',name='Baixar PDF',exact=True).click()
  pdf=out/'aderencia-r244.pdf';d.value.save_as(pdf)
  assert pdf.read_bytes().startswith(b'%PDF-')
  step('PDF de aderência binário gerado pela interface',pdf.stat().st_size)
  modal.get_by_role('button',name='Fechar',exact=True).click()
  for label,filename in [('PDF Evolução','evolucao'),('PDF Histórico','historico')]:
   q.get_by_label('Filtrar aluno na evolução').select_option(sid)
   if filename=='historico':q.get_by_text('Exportar dados (CSV / PDF histórico)',exact=True).click()
   q.get_by_role('button',name=label,exact=True).click()
   expect(modal).to_be_visible()
   with q.expect_download() as d:modal.get_by_role('button',name='Baixar PDF',exact=True).click()
   pdf=out/(filename+'.pdf');d.value.save_as(pdf)
   assert pdf.read_bytes().startswith(b'%PDF-')
   step(label,pdf.stat().st_size)
   modal.get_by_role('button',name='Fechar',exact=True).click()
  route('/prescricao?student='+sid+'&prescriptionId='+pid)
  q.get_by_text('Mais ações',exact=True).click()
  q.get_by_role('button',name='PDF A4',exact=True).click()
  expect(modal).to_be_visible()
  with q.expect_download() as d:modal.get_by_role('button',name='Baixar PDF',exact=True).click()
  pdf=out/'ficha.pdf';d.value.save_as(pdf);assert pdf.read_bytes().startswith(b'%PDF-')
  step('PDF Ficha',pdf.stat().st_size)
  modal.get_by_role('button',name='Fechar',exact=True).click()
  route('/settings')
  q.get_by_role('button',name='Gerenciar módulos e backup',exact=True).click()
  with q.expect_download() as d:q.get_by_role('button',name='Exportar backup completo',exact=True).click()
  d.value.save_as(out/'baseline.json')
  expect(q.get_by_text('Backup concluído e guardado no histórico.',exact=True)).to_be_visible()
  export=q.get_by_role('button',name='Exportar backup incremental',exact=True)
  field=q.locator('label').filter(has_text='Restaurar Backup Pro').locator('input[type=file]')
  with q.expect_download() as d:export.click()
  raw=out/'incremental.json';d.value.save_as(raw)
  obj=json.loads(raw.read_text());assert obj['format']=='evolugym-pro-incremental-v1' and len(obj['deltas'])>0,obj
  bad=out/'incompleto.json';bad.write_text(json.dumps({**obj,'deltas':obj['deltas'][:-1]}))
  field.set_input_files(bad);expect(q.get_by_text('Backup rejeitado na validação:',exact=False)).to_be_visible()
  tampered=out/'adulterado.json';tampered.write_text(json.dumps({**obj,'head':'0'*64}))
  field.set_input_files(tampered);expect(q.get_by_text('Backup rejeitado na validação:',exact=False)).to_be_visible()
  field.set_input_files(raw);expect(q.get_by_text('Pré-visualização do Backup:',exact=False)).to_be_visible()
  q.get_by_role('button',name='Confirmar restauração integral',exact=True).click()
  expect(q.get_by_text('Backup integral restaurado',exact=False)).to_be_visible()
  assert q.evaluate('async()=>await __EG_PRO__.getAll("sessions")')==sessions
  step('Backup incremental restaurado; arquivos incompleto/adulterado rejeitados',len(obj['deltas']))
  password=q.locator('#eg-backup-password');password.fill('teste-r244-123')
  with q.expect_download() as d:export.click()
  enc=out/'incremental-encrypted.json';d.value.save_as(enc)
  assert json.loads(enc.read_text())['format']=='evolugym-pro-incremental-encrypted-v1'
  password.fill('senha-errada');field.set_input_files(enc);expect(q.get_by_text('Backup rejeitado na validação:',exact=False)).to_be_visible()
  password.fill('teste-r244-123');field.set_input_files(enc);expect(q.get_by_text('Pré-visualização do Backup:',exact=False)).to_be_visible()
  q.get_by_role('button',name='Confirmar restauração integral',exact=True).click()
  expect(q.get_by_text('Backup integral restaurado',exact=False)).to_be_visible()
  assert q.evaluate('async()=>await __EG_PRO__.getAll("sessions")')==sessions
  step('Backup criptografado restaurado; senha errada rejeitada')
  assert not report['pageErrors'],report['pageErrors']
 except Exception as e:
  report['failure']=str(e) or repr(e);q.screenshot(path=str(out/'failure.png'));print('FAIL',e,flush=True)
 finally:b.close()
(out/'result.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));sys.exit(1 if report.get('failure') or report['pageErrors'] else 0)

import json,re,sys,os,pathlib,hashlib
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(sys.argv[1]).resolve();out=root/'evidence/new';out.mkdir(exist_ok=True,parents=True);base=(root/'candidate/output/R240-CANDIDATA.html').as_uri()
checks=[];errors=[]
def ck(id,ok,obs=None):
 checks.append({'id':id,'status':'PASS' if ok else 'FAIL','observed':obs});print(id,ok,str(obs)[:150],flush=True)
 if not ok:raise AssertionError((id,obs))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 c=b.new_context(viewport={'width':390,'height':844},locale='pt-BR',accept_downloads=True)
 p=c.new_page();p.set_default_timeout(15000);p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda x:x.accept())
 def route(r):p.goto(base+'#'+r);p.wait_for_selector('.eg-pro-app');p.wait_for_timeout(250)
 def snap(n):p.screenshot(path=str(out/(n+'.png')))
 def db():return p.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def btn(n):return p.get_by_role('button',name=n,exact=True)
 def download(btn_,name):
  with p.expect_download(timeout=20000) as d:btn_.click()
  f=out/name;d.value.save_as(str(f));return f
 try:
  route('/settings');ck('versão R240','0.1-R240' in p.locator('body').inner_text(),p.title())
  btn('Carregar alunos demonstrativos').click();expect(p.get_by_text(re.compile('3 alunos demonstrativos carregados'))).to_be_visible(timeout=30000)
  data=db();students=[r['student'] for r in data['legacy']['rows']];sid=students[0]['id'];ck('três alunos',len(students)==3,[s['name'] for s in students])
  btn('Gerenciar módulos e backup').click()
  p.locator('#eg-backup-password').fill('QA-senha-240!');f=download(btn('Exportar backup completo'),'backup-criptografado.json')
  cipher=json.loads(f.read_text());ck('AES-GCM envelope sem dados em claro',cipher.get('format')=='evolugym-pro-encrypted-v1' and 'Gabriel Martins' not in f.read_text(),{k:v for k,v in cipher.items() if k in ['format','algorithm','iterations']})
  p.locator('#eg-backup-password').fill('senha-errada');p.locator('input[type=file]').filter(has_not_text='EDX').last.set_input_files(str(f))
  expect(p.get_by_text(re.compile('Senha incorreta ou backup criptografado adulterado'))).to_be_visible(timeout=30000)
  ck('senha errada preservou dados',db()['stores']['sessions']==data['stores']['sessions'])
  p.locator('#eg-backup-password').fill('QA-senha-240!');p.locator('input[type=file]').last.set_input_files(str(f));expect(p.get_by_text(re.compile('Pré-visualização do Backup:'))).to_be_visible(timeout=30000)
  btn('Confirmar restauração integral').click();expect(p.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000)
  ck('backup criptografado restaurado',db()['stores']['sessions']==data['stores']['sessions'])
  p.get_by_text('Avaliações externas · EDX 1.0',exact=True).click()
  edx={'format':'evolugym-edx','schemaVersion':'1.0','sourceApp':'EvoluForce','student':{'name':students[0]['name']},'assessment':{'externalId':'qa-1','date':'2026-12-28','measures':{'weightKg':82,'heightCm':178,'peakForceN':321,'bodyFatPct':None},'units':{'weightKg':'kg','heightCm':'cm','peakForceN':'N'}}}
  path=out/'edx-sintetico.json';path.write_text(json.dumps(edx))
  edxbox=p.locator('[data-eg-edx]')
  def choose():
   edxbox.locator('input[type=file]').set_input_files(str(path));expect(edxbox.get_by_text(re.compile('Prévia: EvoluForce'))).to_be_visible()
   edxbox.get_by_label('Selecione o aluno por ID').select_option(sid);edxbox.get_by_label('Confirmo o aluno selecionado e a política de conflito.').check()
  choose();snap('edx-previa');edxbox.get_by_role('button',name='Importar avaliação EDX').click();expect(edxbox.get_by_text('Avaliação importada; histórico preservado.')).to_be_visible(timeout=30000)
  m=next(m for m in db()['stores']['student_meta'] if m['id']==sid);ck('EDX salvo isolado e sem medida ausente',len(m['externalAssessments'])==1 and 'bodyFatPct' not in m['externalAssessments'][0]['measures'] and all(not x.get('externalAssessments') for x in db()['stores']['student_meta'] if x['id']!=sid),m['externalAssessments'][0]['measures'])
  choose();edxbox.get_by_role('button',name='Importar avaliação EDX').click();expect(edxbox.get_by_text('Avaliação idêntica já importada.')).to_be_visible()
  ck('EDX idempotente',len(next(m for m in db()['stores']['student_meta'] if m['id']==sid)['externalAssessments'])==1)
  edxbox.get_by_text('Avaliações registradas (1)',exact=True).click();edxbox.get_by_role('button',name='Desfazer última importação').click();expect(edxbox.get_by_text('Última importação desfeita.')).to_be_visible(timeout=30000)
  ck('undo EDX preserva históricos',not next(m for m in db()['stores']['student_meta'] if m['id']==sid)['externalAssessments'] and db()['stores']['sessions']==data['stores']['sessions'])
  route('/biblioteca');cnt=p.evaluate('egProCatalogService.getAll().length');p.get_by_label('Incluir catálogo ampliado (Trainer, sem mídias)').check();ck('catálogo 532 + suplemento',cnt==532 and p.evaluate('egProCatalogService.getAll([],true).length')==4469, p.evaluate('egProCatalogService.getAll([],true).length'));snap('catalogo-ampliado')
  # Acessos reais: escopo demo para relatórios com os alunos carregados.
  route('/evolucao?student='+sid);p.get_by_text('Exportar dados (CSV / PDF histórico)',exact=True).click()
  f=download(btn('CSV Evolução e histórico'),'evolucao.csv');raw=f.read_bytes();ck('CSV real UTF-8 BOM',raw.startswith(b'\xef\xbb\xbf') and len(raw)>100)
  f=download(btn('CSV Aderência'),'aderencia.csv');ck('CSV aderência real',f.stat().st_size>100)
  btn('PDF Histórico').click()
  modal=p.get_by_role('dialog').last
  # Existing modal uses native PDF controls; locate label by visible text.
  print('PDF modal',p.locator('body').inner_text()[-900:],flush=True)
  pdfbtn=p.get_by_role('button',name=re.compile('Baixar PDF|Salvar PDF|Download PDF'))
  if pdfbtn.count():
   f=download(pdfbtn.first,'historico.pdf');ck('PDF histórico binário',f.read_bytes().startswith(b'%PDF-') and f.stat().st_size>1000)
  else:ck('PDF histórico binário',False,p.locator('body').inner_text()[-500:])
 except Exception as e:
  checks.append({'id':'exception','status':'FAIL','observed':str(e)});print('FAIL',e,'\n',p.url,p.locator('body').inner_text()[:1500],flush=True);snap('erro')
 finally:
  (out/'result.json').write_text(json.dumps({'checks':checks,'pageErrors':errors},ensure_ascii=False,indent=2));b.close()

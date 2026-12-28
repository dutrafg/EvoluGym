"""100 alunos e 100 sessões importados por UI em perfil isolado; boot, busca e CRUD reversível."""
import argparse,json,hashlib,re,uuid,time,copy,statistics,math
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
base=json.loads(Path(a.backup).read_text());sample=base['stores']['sessions'][0];sid=sample['studentId'];student=next(x for x in base['legacy']['rows'] if x['student']['id']==sid);presc=next(x for x in base['stores']['prescriptions'] if x['id']==sample['prescriptionId']);data=copy.deepcopy(base);data.pop('checksum',None)
for key in data['stores']:data['stores'][key]=[]
data['legacy']['rows']=[];data['legacy']['media']=[];data['legacy']['mediaCount']=0;data['catalogFavorites']=[];data['drafts']={'active':None,'prescriptions':[]}
ids=[]
for i in range(100):
 id_=str(uuid.uuid4());ids.append(id_);name=f'Escala QA {i:03d}'
 st=copy.deepcopy(student);st['student'].update(id=id_,name=name,archivedAt=None);st['training']={'id':id_,'revision':0,'state':None};data['legacy']['rows'].append(st)
 pr=copy.deepcopy(presc);pr.update(id='presc_'+str(uuid.uuid4()),studentId=id_,name='Ficha '+name,active=True);data['stores']['prescriptions'].append(pr)
 ss=copy.deepcopy(sample);ss.update(id='sess_'+str(uuid.uuid4()),studentId=id_,prescriptionId=pr['id'],prescriptionName=pr['name'],appointmentId=None);data['stores']['sessions'].append(ss)
data['legacy']['rowsCount']=100;data['counts']={k:len(v) for k,v in data['stores'].items()}
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'fixtureSourceHash':hashlib.sha256(Path(a.backup).read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},accept_downloads=True);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 try:
  route('/settings');signed=q.evaluate('async x=>{const raw=JSON.stringify(x),hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw));return JSON.stringify({...x,checksum:Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,"0")).join("")})}',data);fixture=out/'fixture-100.json';fixture.write_text(signed)
  q.get_by_role('button',name='Gerenciar módulos e backup').click();t=time.perf_counter();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible(timeout=30000);q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=60000);note('importar escala',{'ms':round((time.perf_counter()-t)*1000),'fixtureSha':hashlib.sha256(fixture.read_bytes()).hexdigest()})
  route('/personal-local');t=time.perf_counter();q.reload();expect(q.locator('tbody tr')).to_have_count(100,timeout=30000);boot=round((time.perf_counter()-t)*1000)
  rowids=q.locator('tbody tr a').filter(has_text='Perfil unificado').evaluate_all('(els)=>els.map(x=>x.getAttribute("href").split("/").pop())')
  assert set(rowids)==set(ids) and len(rowids)==100;initial=snap();assert initial['legacy']['rowsCount']==100 and initial['counts']['sessions']==100
  note('boot e integridade',{'bootMs':boot,'rows':100,'idsUnique':len(set(rowids)),'sessions':100})
  times=[]
  for i in [0,1,20,49,50,79,98,99]:
   t=time.perf_counter();q.locator('#eg-stu-search').fill(f'Escala QA {i:03d}');row=q.locator('tbody tr');expect(row).to_have_count(1);assert row.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]==ids[i];times.append(round((time.perf_counter()-t)*1000,2))
  q.locator('#eg-stu-search').fill('');expect(q.locator('tbody tr')).to_have_count(100);note('buscas',{'cases':8,'p50Ms':statistics.median(times),'p95Ms':sorted(times)[math.ceil(.95*len(times))-1],'allCorrect':True})
  t=time.perf_counter();q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Novo Escala QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();expect(q.locator('tbody tr')).to_have_count(101);created=round((time.perf_counter()-t)*1000)
  target=ids[50]
  def form():
   route('/alunos/'+target);q.get_by_role('tab',name='Visão geral',exact=True).click();q.get_by_role('tab',name='Dados pessoais',exact=True).click();return q.locator('form').filter(has=q.get_by_role('heading',name=re.compile('Cadastro Profissional')))
  f=form();t=time.perf_counter();f.locator('input[required]').first.fill('Alterado Escala QA');f.get_by_role('button',name='Salvar cadastro profissional').click();expect(q.get_by_role('heading',name='Alterado Escala QA',exact=True)).to_be_visible();edit=round((time.perf_counter()-t)*1000)
  f=form();f.locator('select').filter(has=q.locator('option[value=inativo]')).select_option('inativo');q.once('dialog',lambda d:d.accept());t=time.perf_counter();f.get_by_role('button',name='Salvar cadastro profissional').click();expect(q.get_by_text('Aluno inativo — histórico preservado')).to_be_visible();archive=round((time.perf_counter()-t)*1000)
  route('/personal-local');q.locator('#eg-stu-filter').select_option('inactive');expect(q.locator('tbody tr')).to_have_count(1);assert q.locator('tbody tr a').filter(has_text='Perfil unificado').get_attribute('href').endswith(target)
  f=form();f.locator('select').filter(has=q.locator('option[value=inativo]')).select_option('ativo');q.once('dialog',lambda d:d.accept());t=time.perf_counter();f.get_by_role('button',name='Salvar cadastro profissional').click();expect(q.get_by_role('link',name='Iniciar atendimento')).to_be_visible();restore=round((time.perf_counter()-t)*1000)
  final=snap();assert final['legacy']['rowsCount']==101 and final['stores']['sessions']==initial['stores']['sessions'] and final['stores']['prescriptions']==initial['stores']['prescriptions']
  note('CRUD reversível',{'createMs':created,'editMs':edit,'archiveMs':archive,'restoreMs':restore,'rows':101,'sessionsPreserved':True,'prescriptionsPreserved':True,'policy':'arquivamento reversível, exclusão definitiva não exercitada'})
  route('/biblioteca');picker=q.locator('[data-eg-catalog-picker="biblioteca"]');picker.get_by_role('button',name='Mostrar todos (532)').click();expect(picker.locator('[data-catalog-id]')).to_have_count(532)
  note('catálogo',{'items':532,'unique':len(set(picker.locator('[data-catalog-id]').evaluate_all('(x)=>x.map(y=>y.dataset.catalogId)')))})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

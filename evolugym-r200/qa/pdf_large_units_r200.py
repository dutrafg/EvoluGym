from ui_r210 import open_catalog,presc_action
"""Histórico extenso sintético restaurado pela interface; relatório nativo e unidades."""
import argparse,json,hashlib,re,copy,uuid,time,subprocess
from datetime import datetime,date,timedelta,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
data=json.loads(Path(a.backup).read_text());data.pop('checksum',None);sample=data['stores']['sessions'][0];sid=sample['studentId'];rows=[]
for i in range(1000):
 s=copy.deepcopy(sample);day=(date(2026,12,23)-timedelta(days=i%350)).isoformat()
 s.update(id='sess_'+str(uuid.uuid4()),date=day,startedAt=day+f'T{(i//350+8):02d}:00:00.000Z',finishedAt=day+f'T{(i//350+9):02d}:00:00.000Z',appointmentId=None)
 rows.append(s)
data['stores']['sessions']=rows;data['stores']['agenda']=[];data['counts']={k:len(v) for k,v in data['stores'].items()};expected=sum(x['totalVolumeKg'] for x in rows)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.clock.set_fixed_time(datetime(2026,12,23,12,tzinfo=timezone.utc))
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def pdf(btn,name):
  t=time.perf_counter()
  with q.expect_popup() as pop:btn.click()
  pg=pop.value;pg.wait_for_load_state();f=out/(name+'.pdf');pg.pdf(path=str(f),format='A4',print_background=True);text=subprocess.check_output(['pdftotext',str(f),'-'],text=True);pg.close()
  assert '0.1-R230' in text and 'NaN' not in text and all(x.strip() for x in text.split('\f')[:-1])
  return text,round((time.perf_counter()-t)*1000)
 try:
  route('/settings');signed=q.evaluate('async x=>{const raw=JSON.stringify(x),hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw));return JSON.stringify({...x,checksum:Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,"0")).join("")})}',data);fixture=out/'fixture-1000.json';fixture.write_text(signed)
  q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible(timeout=60000);q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=90000)
  t=time.perf_counter();route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);q.get_by_label('Período de análise').select_option('365');expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(expected)));loadMs=round((time.perf_counter()-t)*1000)
  text,pdfMs=pdf(q.get_by_role('button',name='PDF Evolução',exact=True),'1000-sessoes');assert f'{expected:,.0f}'.replace(',','.')+' kg' in text and ('1000' in text or '1.000' in text)
  note('LOAD-08',{'sessions':1000,'volumeKg':expected,'uiVolume':int(q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume')),'renderMs':loadMs,'pdfMs':pdfMs,'pages':len(text.split('\f'))-1,'native':True})
  before=q.evaluate('async()=> (await __EG_PRO__.getAll("sessions")).map(x=>[x.id,x.totalVolumeKg])')
  route('/settings');q.get_by_role('button',name=re.compile('Unidades e idioma')).click();q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)')).select_option('lb');q.locator('select').filter(has=q.get_by_role('option',name='Quilômetros (km)')).select_option('mi');q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload()
  q.get_by_role('button',name=re.compile('Aparência e início')).click();q.get_by_label('Tema do aplicativo').select_option('dark');q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();assert 'lb' in q.locator('body').inner_text();assert q.evaluate('()=>document.documentElement.dataset.egTheme')=='dark'
  ft,_=pdf(presc_action(q,"PDF A4"),'ficha-lb');assert 'lb' in ft
  route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card').first).to_be_visible();assert 'lb' in q.locator('.eg-focus-set-card').first.inner_text();q.reload();expect(q.locator('.eg-focus-set-card').first).to_be_visible();assert 'lb' in q.locator('.eg-focus-set-card').first.inner_text()
  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);q.get_by_label('Período de análise').select_option('365');expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(expected)));et,_=pdf(q.get_by_role('button',name='PDF Evolução',exact=True),'evolucao-lb');assert 'Unidades: lb / mi' in et and 'lb' in et
  assert q.evaluate('async()=> (await __EG_PRO__.getAll("sessions")).map(x=>[x.id,x.totalVolumeKg])')==before
  note('E2E-13',{'themeDark':True,'prescriptionLb':True,'trainingLbReload':True,'reportLbMi':True,'canonicalUnchanged':True,'volumeKg':expected})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

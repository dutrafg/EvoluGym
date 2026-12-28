"""100 trocas reais de rota/aluno, temporizador e modal, memória após coleta de lixo."""
import argparse,json,hashlib,re,statistics,time,math
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup).resolve();data=json.loads(fixture.read_text());sid=data['stores']['sessions'][0]['studentId'];studentA=next(x['student'] for x in data['legacy']['rows'] if x['student']['id']==sid);studentB=next(x['student'] for x in data['legacy']['rows'] if x['student']['id']!=sid and not any(p['studentId']==x['student']['id'] for p in data['stores']['prescriptions']))
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'fixtureHash':hashlib.sha256(fixture.read_bytes()).hexdigest(),'routes':[],'samples':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox','--js-flags=--expose-gc']);q=b.new_page(viewport={'width':1360,'height':900})
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 cdp=q.context.new_cdp_session(q);cdp.send('Performance.enable')
 def sample(label):
  cdp.send('HeapProfiler.collectGarbage');d={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']};mem={k:d[k] for k in ['JSHeapUsedSize','JSEventListeners','Nodes','Documents']};r['samples'].append({'label':label,**mem});return mem
 def route(path,assertion,record=True):
  t=time.perf_counter();q.goto(app.as_uri()+'#'+path);assertion();latency=(time.perf_counter()-t)*1000
  if record:r['routes'].append({'route':path,'ms':round(latency,3)})
 def cycle(record):
  route('/alunos/'+studentA['id'],lambda:expect(q.get_by_role('heading',name=studentA['name'],exact=True)).to_be_visible(),record)
  route('/aluno/'+studentA['id'],lambda:expect(q.locator('.eg-focus-set-card').first).to_be_visible(),record)
  timer=q.get_by_role('heading',name='Descanso',exact=True).locator('../..');timer.get_by_role('button',name='Reiniciar',exact=True).click();timer.get_by_role('button',name='Iniciar',exact=True).click();expect(timer.get_by_role('button',name='Pausar',exact=True)).to_be_visible();timer.get_by_role('button',name='Pausar',exact=True).click();expect(timer.get_by_role('button',name='Retomar',exact=True)).to_be_visible()
  q.get_by_role('button',name='Substituir',exact=True).click();picker=q.locator('[data-eg-catalog-picker="treinamento"]');expect(picker).to_be_visible();q.get_by_role('button',name='Cancelar substituição',exact=True).click() if q.get_by_role('button',name='Cancelar substituição',exact=True).count() else q.get_by_role('button',name='Substituir',exact=True).click();expect(picker).to_have_count(0)
  route('/alunos/'+studentB['id'],lambda:expect(q.get_by_role('heading',name=studentB['name'],exact=True)).to_be_visible(),record)
  route('/aluno/'+studentB['id'],lambda:expect(q.get_by_role('heading',name='Nenhuma ficha vigente para este aluno')).to_be_visible(),record)
  assert q.locator('.eg-focus-set-card').count()==0 and q.locator('[data-student-id]').get_attribute('data-student-id')==studentB['id']
  assert q.get_by_role('heading',name='Descanso',exact=True).count()==0
 try:
  q.goto(app.as_uri()+'#/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  for i in range(3):cycle(False)
  before=sample('aquecido')
  for i in range(25):
   cycle(True)
   if (i+1)%5==0:sample(str((i+1)*4)+' rotas')
  after=r['samples'][-1];r['modalCycles']=25;r['timerCycles']=25;r['isolatedStudents']=[studentA['id'],studentB['id']]
  ts=sorted(x['ms'] for x in r['routes']);r['p50ms']=statistics.median(ts);r['p95ms']=ts[math.ceil(.95*len(ts))-1]
  # Tolerâncias explícitas no mesmo processo: heap no máximo +25% e 5 MiB; listeners +100; DOM/Documentos +20%.
  r['limits']={'heap':before['JSHeapUsedSize']*1.25+5*1024*1024,'listeners':before['JSEventListeners']+100,'nodes':before['Nodes']*1.2+100,'documents':before['Documents']+2}
  r['withinLimits']=after['JSHeapUsedSize']<=r['limits']['heap'] and after['JSEventListeners']<=r['limits']['listeners'] and after['Nodes']<=r['limits']['nodes'] and after['Documents']<=r['limits']['documents']
  print('samples',r['samples'],'within limits',r['withinLimits'],flush=True)
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] or len(r['routes'])!=100 or not r.get('withinLimits') else 0)

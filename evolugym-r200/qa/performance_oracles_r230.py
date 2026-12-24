"""Oráculos independentes de session-RPE, repouso confirmado e razão acoplada.
Registros pela interface real, aritmética de referência em Python, banco isolado."""
import json,hashlib,statistics,math
from pathlib import Path
from datetime import datetime,date,timedelta,timezone
from playwright.sync_api import sync_playwright,expect
app=Path('output/R230-CANDIDATA.html').resolve();out=Path('output/r230/scientific-oracles');out.mkdir(exist_ok=True)
r={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'checks':[],'errors':[]}
def note(name,obs):r['checks'].append({'case':name,'observed':obs});print(name,obs,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844},accept_downloads=True)
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('dialog',lambda d:d.accept());q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(x):q.goto(app.as_uri()+'#'+x);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(150)
 def btn(n):return q.get_by_role('button',name=n,exact=True)
 def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 try:
  route('/settings');btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=25000)
  before=snap();student=next(x['student'] for x in before['legacy']['rows'] if x['student']['name']=='Gabriel Martins');sid=student['id'];others={x['student']['id'] for x in before['legacy']['rows'] if x['student']['id']!=sid}
  # Registrar prontidão real na interface de atendimento, sem simular dados medidos.
  route('/aluno/'+sid);f=q.locator('details.eg-perf-capture').filter(has_text='Prontidão pré-treino');f.locator('summary').first.click()
  for pattern,val in [('Qualidade do sono','8'),('Disposição','7'),('Fadiga','3'),('Estresse','2'),('Dor muscular tardia','4'),('Motivação','9'),('Recuperação percebida','7'),('Horas de sono','7.5')]:
   f.get_by_label(pattern,exact=False).fill(val)
  f.get_by_label('Desconfortos e observações').fill('QA sintético');f.get_by_role('button',name='Salvar prontidão').click();expect(f.get_by_text('Prontidão registrada.')).to_be_visible()
  d=snap();ready=next(x for x in d['stores']['checkins'] if x.get('kind')=='readiness' and x['studentId']==sid and x.get('notes')=='QA sintético');assert ready['studentId']==sid and ready['sleepHours']==7.5
  score=q.evaluate('(a)=>__egProQA.performanceReadiness(a)',ready);assert math.isclose(score,statistics.mean([8,7,7,8,6,9,7]));note('prontidão no Modo Aluno',{'score':score,'campos':7})
  # PSE posterior numa sessão existente, via histórico real.
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click()
  detail=q.locator('[data-eg-pro-history=true] [data-session-id]').first;detail.locator('summary').first.click();session_id=detail.get_attribute('data-session-id')
  f=detail.locator('details.eg-perf-capture').filter(has_text='Registrar PSE global');f.locator('summary').first.click();f.get_by_label('PSE global (0–10)').fill('7');f.get_by_label('Duração efetiva (min)').fill('60');f.get_by_label('Percepção de desempenho').fill('8');f.get_by_role('button',name='Salvar PSE').click();expect(f.get_by_text('PSE gravada: 420 u.a.')).to_be_visible()
  after=snap();assert after['stores']['sessions']==before['stores']['sessions'];pse=next(x for x in after['stores']['feedbacks'] if x.get('kind')=='session-pse' and x.get('sessionId')==session_id);assert pse['studentId']==sid and pse['sessionId']==session_id and pse['durationSec']==3600;note('PSE global posterior, snapshot intacto',420)
  # Oráculos matemáticos independentes: 28 dias, 7 dias finais alternados, múltiplas sessões, descanso e ausências.
  start=date(2026,11,27);vals=[0,100,200,0,300,0,400]*4;ss=[];ff=[];cc=[]
  for i,v in enumerate(vals):
   dt=str(start+timedelta(days=i))
   if v==0:cc.append({'id':'rest'+str(i),'kind':'rest-confirmed','studentId':sid,'date':dt})
   else:
    count=2 if i==27 else 1
    for j in range(count):
     ident=f's{i}-{j}';ss.append({'id':ident,'studentId':sid,'status':'completed','date':dt,'totalSetsDone':1});ff.append({'kind':'session-pse','studentId':sid,'sessionId':ident,'date':dt,'pse':5,'durationSec':v/count/5*60})
  # Sessão de outro aluno e cancelada devem ser ignoradas.
  ss.append({'id':'other','studentId':next(iter(others)),'date':str(start+timedelta(days=27)),'status':'completed','totalSetsDone':1});ff.append({'kind':'session-pse','studentId':next(iter(others)),'sessionId':'other','date':ss[-1]['date'],'pse':10,'durationSec':6000})
  ss.append({'id':'cancel','studentId':sid,'date':ss[-1]['date'],'status':'canceled','totalSetsDone':1})
  args=[sid,ss,ff,cc,str(start),str(start+timedelta(days=27))]
  actual=q.evaluate('(a)=>__egProQA.performanceAdvanced(__egProQA.performanceDaily(...a))',args)
  acute=sum(vals[-7:]);chronic=sum(vals)/4;mono=statistics.mean(vals[-7:])/statistics.pstdev(vals[-7:])
  for key,expected in [('acute',acute),('chronic',chronic),('acwr',acute/chronic),('monotony',mono),('strain',acute*mono)]:assert math.isclose(actual[key],expected,rel_tol=1e-10),(key,actual[key],expected)
  note('oráculos 7/28, múltiplas sessões e isolamento',actual)
  missing=[sid,ss,ff[:-2],cc,args[4],args[5]];a=q.evaluate('(a)=>__egProQA.performanceAdvanced(__egProQA.performanceDaily(...a))',missing);assert a['acute'] is None and a['chronic'] is None and a['acwr'] is None;note('sessão sem PSE não vira zero',a['acuteCoverage'])
  zero=[sid,[],[],[{'kind':'rest-confirmed','studentId':sid,'date':str(start+timedelta(days=i))} for i in range(28)],args[4],args[5]];a=q.evaluate('(a)=>__egProQA.performanceAdvanced(__egProQA.performanceDaily(...a))',zero);assert a['acute']==0 and a['chronic']==0 and a['acwr'] is None and a['monotony'] is None and a['strain'] is None;note('repouso, denominador zero e DP zero',a)
  assert q.evaluate('()=>[__egProQA.performanceLoad(0,3600),__egProQA.performanceLoad(null,3600),__egProQA.performanceLoad(11,3600),__egProQA.performanceLoad(7,0)]')==[0,None,None,None]
  assert q.evaluate('()=>__egProQA.performanceReadiness({sleepQuality:8})') is None;note('zero explícito e ausência distinta',True)
  q.reload();assert next(x for x in snap()['stores']['feedbacks'] if x.get('kind')=='session-pse' and x.get('sessionId')==session_id)['pse']==7;note('persistência reabertura',True)
 except Exception as e:r['failure']=str(e);q.screenshot(path=str(out/'failure.png'),full_page=True);raise
 finally:(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));b.close()
assert not r['errors'],r['errors']

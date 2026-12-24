"""Migração real R216→R230 por backup, enriquecimento idempotente e associação descritiva."""
import hashlib,json,math,statistics,re,sys
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
app=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
legacy=Path('../evolugym-r216-work/output/entrega-r216/EvoluGym-R216-Demonstrativos.json').resolve()
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844},accept_downloads=True);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('dialog',lambda d:d.accept());q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(x):q.goto(app.as_uri()+'#'+x);expect(q.locator('.eg-pro-app')).to_be_visible()
 def btn(x):return q.get_by_role('button',name=x,exact=True)
 def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 route('/settings');btn('Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(legacy));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();btn('Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
 before=snap();assert len(before['legacy']['rows'])==3
 btn('Carregar alunos demonstrativos').click();expect(q.get_by_text(re.compile('registros de performance demonstrativos acrescentados'))).to_be_visible(timeout=25000)
 after=snap()
 for key in ['sessions','agenda','student_meta','prescriptions','programs']:assert after['stores'][key]==before['stores'][key],key
 assert len(after['stores']['feedbacks'])==47 and len(after['stores']['checkins'])==133 and len(after['stores']['cycles'])==3
 btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('Alunos demonstrativos já carregados. Nenhum cadastro duplicado.')).to_be_visible(timeout=25000);assert snap()['stores']==after['stores']
 r['steps'].append({'step':'upgrade idempotente sem alterar histórico R216','observed':after['counts']})
 for row in after['legacy']['rows']:
  sid=row['student']['id'];m=q.evaluate('(a)=>__egProQA.performanceMetrics(...a)',[sid,after['stores']['sessions'],after['stores']['feedbacks'],after['stores']['checkins'],after['stores']['agenda'],'2026-11-25','2026-12-24'])
  days={x['date']:statistics.mean([x['sleepQuality'],x['disposition'],10-x['fatigue'],10-x['stress'],10-x['soreness'],x['motivation'],x['recovery']]) for x in after['stores']['checkins'] if x['studentId']==sid and x['kind']=='readiness'}
  perf={}
  for x in after['stores']['feedbacks']:
   if x['studentId']==sid:perf.setdefault(x['date'],[]).append(x['performance'])
  xs=[days[d] for d in perf];ys=[statistics.mean(perf[d]) for d in perf]
  expected=statistics.correlation(xs,ys) if len(xs)>=5 and statistics.pstdev(xs) and statistics.pstdev(ys) else None
  actual=m['recoverySummary'];assert actual['pairs']==len(xs)
  if expected is None:assert actual['correlation'] is None
  else:assert math.isclose(actual['correlation'],expected,abs_tol=1e-12)
  assert math.isclose(actual['weekly']['value'],statistics.mean(v for d,v in days.items() if d>='2026-12-18'))
  assert math.isclose(actual['monthly']['value'],statistics.mean(days.values()))
  r['steps'].append({'step':row['student']['name'],'observed':{'pairs':len(xs),'correlation':expected,'weekly':actual['weekly'],'monthly':actual['monthly']}})
 route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Performance',exact=True).click()
 panel=q.get_by_label('Performance individual');expect(panel).to_be_visible();panel.get_by_role('button',name='Cargas',exact=True).click();expect(panel.get_by_role('heading',name='Carga aguda × crônica')).to_be_visible();expect(panel.get_by_role('heading',name='Volume planejado × realizado')).to_be_visible()
 panel.get_by_role('button',name='Recuperação',exact=True).click();expect(panel.get_by_text(re.compile('Associação descritiva prontidão'))).to_be_visible()
 r['steps'].append({'step':'painel de comparação e recuperação','observed':True});q.screenshot(path=str(out/'recuperacao.png'),full_page=True)
 assert not r['errors'];b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('OK',len(r['steps']))

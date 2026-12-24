"""R225 e R227: edição real de planejamento, versão, cópia, sessão nova, PSE pós, e isolamento."""
import json,hashlib,re
from pathlib import Path
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
APP=Path('output/R230-CANDIDATA.html').resolve();out=Path('output/r230/periodization');out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(APP.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':390,'height':844});q=ctx.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('dialog',lambda d:d.accept());q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(x):q.goto(APP.as_uri()+'#'+x);expect(q.locator('.eg-pro-app')).to_be_visible()
 def btn(n):return q.get_by_role('button',name=n,exact=True)
 def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def note(n,v):r['steps'].append({'step':n,'observed':v});print(n,v,flush=True)
 try:
  route('/settings');btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=25000)
  before=snap();sid=next(x['student']['id'] for x in before['legacy']['rows'] if x['student']['name']=='Gabriel Martins')
  # Edit only in demonstration scope, keep real scope excluded.
  route('/programas');scope=q.get_by_label('Escopo dos dados');expect(scope).to_be_visible();scope.select_option('demo');q.get_by_role('button',name=re.compile('Ciclos e Periodização')).click();article=q.locator('article').filter(has=q.get_by_text('Ciclo demonstrativo · Gabriel Martins',exact=True));expect(article).to_be_visible();article.get_by_role('button',name='Editar ciclo').click()
  form=q.locator('form').filter(has=q.get_by_role('heading',name='Editar ciclo / mesociclo'));plan=form.locator('details.eg-perf-capture');plan.locator(':scope > summary').click()
  plan.get_by_label('Modelo de periodização').select_option('blocks');plan.get_by_label('Macrociclo',exact=True).fill('Macro QA');plan.get_by_label('Nome do microciclo',exact=True).fill('Semana QA original');plan.get_by_label('Volume planejado (kg)').fill('5000');plan.get_by_label('Semana de recuperação / deload').check()
  plan.get_by_role('button',name='Mover semana seguinte').click();expect(plan.get_by_label('Semana / microciclo')).to_have_value('1');expect(plan.get_by_label('Nome do microciclo',exact=True)).to_have_value('Semana QA original')
  form.get_by_role('button',name='Salvar alterações do ciclo').click();expect(q.get_by_text('Ciclo de periodização salvo.',exact=False)).to_be_visible()
  now=snap();a=next(x for x in before['stores']['cycles'] if x['studentId']==sid);updated=next(x for x in now['stores']['cycles'] if x['id']==a['id'])
  assert updated['version']==a['version']+1 and updated['periodPlan']['model']=='blocks' and updated['periodPlan']['weeks'][1]['volumeKg']==5000 and updated['periodPlan']['weeks'][1]['recover']
  assert updated['history'][-1]['periodPlan']==a['periodPlan'] and before['stores']['sessions']==now['stores']['sessions']
  note('ciclo editado e versão preservada',{'version':updated['version'],'oldVersion':a['version'],'model':updated['periodPlan']['model'],'volumeSecondWeek':5000})
  article.get_by_role('button',name='Duplicar ciclo').click();q.get_by_role('button',name='Criar ciclo',exact=True).click();expect(q.get_by_text('Ciclo de periodização salvo.',exact=False)).to_be_visible()
  now=snap();copy=next(x for x in now['stores']['cycles'] if x['name']=='Ciclo demonstrativo · Gabriel Martins (cópia)');assert copy['id']!=a['id'] and copy['periodPlan']==updated['periodPlan'];note('duplicação independente',{'student':sid,'new':copy['id']})
  # Real new completion via existing student mode, no snapshot changes to older history.
  route('/aluno/'+sid);cards=q.locator('.eg-focus-set-card');expect(cards.first).to_be_visible();first=cards.first
  first.get_by_label(re.compile('Carga')).fill('25');first.get_by_label('Reps').fill('10');first.get_by_role('button',name='Concluir série').click()
  btn('Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  summary=q.locator('details.eg-perf-capture').filter(has_text='Registrar PSE global da sessão');expect(summary).to_be_visible();summary.locator(':scope > summary').click()
  summary.get_by_label('PSE global (0–10)').fill('6');summary.get_by_label('Duração efetiva (min)').fill('45');summary.get_by_label('Percepção de desempenho').fill('8');summary.get_by_label('Observações finais').fill('QA após treino');summary.get_by_role('button',name='Salvar PSE').click();expect(summary.get_by_text('PSE gravada: 270 u.a.')).to_be_visible()
  final=snap();oldids={x['id'] for x in before['stores']['sessions']};new=[x for x in final['stores']['sessions'] if x['id'] not in oldids];assert len(new)==1 and new[0]['studentId']==sid
  p=[x for x in final['stores']['feedbacks'] if x.get('sessionId')==new[0]['id']];assert len(p)==1 and p[0]['pse']==6 and p[0]['durationSec']==2700
  assert before['stores']['sessions']==[x for x in final['stores']['sessions'] if x['id'] in oldids]
  note('sessão nova e PSE global',{'load':270,'student':sid,'sessionId':new[0]['id'],'oldSessionsUnchanged':True})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'));raise
 finally:(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));b.close()
assert not r['errors'],r['errors']

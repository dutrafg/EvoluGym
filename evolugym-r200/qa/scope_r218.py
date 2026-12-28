"""Escopo real/demo/todos por UUID, observado em UI e PDF, em base descartável."""
import json,hashlib,re
from pathlib import Path
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
import fitz
app=Path('output/r218-candidate.html').resolve();out=Path('output/r218-scope');out.mkdir(exist_ok=True)
res={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'checks':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},accept_downloads=True);q=c.new_page()
 q.on('pageerror',lambda e:res['errors'].append(str(e)));q.on('dialog',lambda d:d.accept());q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(r):
  q.goto(app.as_uri()+'#'+r);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(300)
 def btn(n):return q.get_by_role('button',name=n,exact=True)
 def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def note(n,o):res['checks'].append([n,o]);print(n,o,flush=True)
 def scope(s):q.get_by_label('Escopo dos dados').select_option(s);q.wait_for_timeout(350)
 try:
  route('/personal-local');btn('+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Gabriel Martins');btn('Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  first=snap();rid=first['legacy']['rows'][0]['student']['id']
  route('/settings');btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=25000)
  bk=snap();demos=[m['id'] for m in bk['stores']['student_meta'] if m.get('demoDataset')];assert len(demos)==3 and rid not in demos
  expected=sum(x['totalVolumeKg'] for x in bk['stores']['sessions'] if x['studentId'] in demos)
  route('/home');expect(q.get_by_label('Escopo dos dados')).to_have_value('real');body=q.locator('#eg-main-content')
  expect(body).not_to_contain_text('Mariana Oliveira');expect(body).not_to_contain_text('Rafael Almeida')
  assert body.locator('.eg-kpi-value').all_text_contents()[0]=='1'
  note('dashboard real',body.locator('.eg-kpi-value').all_text_contents())
  scope('demo');expect(body).to_contain_text('Mariana Oliveira');assert body.locator('.eg-kpi-value').all_text_contents()[0]=='3';note('dashboard demo',body.locator('.eg-kpi-value').all_text_contents())
  scope('all');assert body.locator('.eg-kpi-value').all_text_contents()[0]=='4';expect(q.get_by_text('Inclui dados demonstrativos',exact=True)).to_be_visible();note('dashboard todos',body.locator('.eg-kpi-value').all_text_contents())
  # Navegação SPA por link preserva escopo; reload direto retorna padrão real.
  route('/evolucao');scope('real');assert float(q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume'))==0
  opts=q.get_by_label('Filtrar aluno na evolução').locator('option').evaluate_all('(els)=>els.map(x=>x.value)');assert opts==['',rid],opts
  note('evolucao real',opts)
  scope('demo');v=float(q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume'));assert abs(v-expected)<1,(v,expected)
  note('evolucao demo',v);scope('all');assert abs(float(q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume'))-expected)<1
  scope('real');btn('PDF Aderência').click();modal=q.locator('[data-eg-pdf-preview-modal=true]');expect(modal).to_be_visible()
  with q.expect_download() as dl:modal.get_by_role('button',name='Baixar PDF',exact=True).click()
  f=out/'aderencia-real.pdf';dl.value.save_as(f);txt=''.join(z.get_text() for z in fitz.open(f));assert 'Mariana Oliveira' not in txt and 'Rafael Almeida' not in txt and 'Nenhum agendamento' in txt;modal.get_by_role('button',name='Fechar',exact=True).click();note('pdf aderencia real',txt[:350])
  route('/personal-local');expect(q.locator('tbody tr')).to_have_count(1);scope('demo');expect(q.locator('tbody tr')).to_have_count(3);scope('all');expect(q.locator('tbody tr')).to_have_count(4);note('alunos homonimos',4)
  route('/agenda');scope('real');opts=q.get_by_label('Aluno do compromisso').locator('option').evaluate_all('(o)=>o.map(x=>x.value)');assert opts==['',rid],opts;assert 'Mariana Oliveira' not in q.locator('#eg-main-content').inner_text();scope('demo');opts=q.get_by_label('Aluno do compromisso').locator('option').evaluate_all('(o)=>o.map(x=>x.value)');assert set(opts)==set(['']+demos),opts;note('agenda escopo',opts)
  route('/programas');scope('real');assert 'Mariana Oliveira (Demonstrativo)' not in q.locator('#eg-main-content').inner_text();scope('demo');expect(q.get_by_text(re.compile('Upper/Lower · Mariana Oliveira'))).to_be_visible();note('programas escopo',True)
  route('/treinos');scope('real');assert 'Gabriel Martins (Demonstrativo)' not in q.locator('#eg-main-content').inner_text();scope('demo');assert 'Gabriel Martins (Demonstrativo)' in q.locator('#eg-main-content').inner_text();note('treinamento escopo',True)
  route('/settings');btn('Remover alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos removidos. Dados reais preservados.')).to_be_visible(timeout=25000)
  last=snap();assert last['legacy']==first['legacy'] and last['stores']==first['stores'];note('remoção preserva real homônimo',True)
  route('/home');expect(q.get_by_label('Escopo dos dados')).to_have_count(0);note('sem demos volta ao real',True)
 except Exception as e:
  res['failure']=str(e);q.screenshot(path=str(out/'failure.png'),full_page=True);raise
 finally:
  (out/'result.json').write_text(json.dumps(res,ensure_ascii=False,indent=2));b.close()
assert not res['errors'],res['errors']

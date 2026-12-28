"""Reprodução dos achados AUD216 no HTML publicado, com banco isolado."""
import json,hashlib
from pathlib import Path
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
out=Path('output/r217-before');out.mkdir(exist_ok=True);app=Path('output/base.html').resolve()
res={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'observacoes':{},'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},accept_downloads=True)
 q=c.new_page();q.on('pageerror',lambda e:res['errors'].append(str(e)));q.on('dialog',lambda d:d.accept());q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(r):
  q.goto(app.as_uri()+'#'+r);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(250)
 def btn(n):return q.get_by_role('button',name=n,exact=True)
 def record(name):
  txt=q.locator('#eg-main-content').inner_text() if q.locator('#eg-main-content').count() else q.locator('body').inner_text()
  res['observacoes'][name]={'texto':txt[:18000],'width':q.evaluate('document.documentElement.scrollWidth'),'headings':q.locator('h1,h2,h3').all_text_contents()}
  q.screenshot(path=str(out/(name+'.png')),full_page=True)
 route('/personal-local');btn('+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Controle Real Sintético');btn('Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
 rid=q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup()).legacy.rows[0].student.id')
 route('/treinos?student='+rid);record('01-treino-sem-ficha')
 route('/settings');record('03-configuracoes');btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=25000)
 bk=q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 demo=next(x['student']['id'] for x in bk['legacy']['rows'] if x['student']['name']=='Gabriel Martins');pr=next(x for x in bk['stores']['prescriptions'] if x['studentId']==demo)
 route('/home');record('02-dashboard-misto')
 route('/personal-local');record('11-13-alunos')
 route('/evolucao');record('06-10-evolucao')
 with q.expect_popup() as pop:btn('PDF Evolução').click()
 pdf=pop.value;pdf.wait_for_load_state();res['observacoes']['07-pdf']={'texto':pdf.locator('body').inner_text()[:12000]};pdf.pdf(path=str(out/'07-pdf-consolidado.pdf'));pdf.close()
 route('/treinos?student='+demo);record('04-05-08-treino-com-ficha')
 for width in [390,1366]:
  q.set_viewport_size({'width':width,'height':844});route('/prescricao?student='+demo+'&prescriptionId='+pr['id']);record('09-12-prescricao-'+str(width))
 route('/settings');record('14-16-configuracoes-com-demo')
 b.close()
(out/'result.json').write_text(json.dumps(res,ensure_ascii=False,indent=2))
print('capturas',len(res['observacoes']),'exceções',res['errors'])

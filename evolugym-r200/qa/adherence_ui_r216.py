"""Oráculo de 75% em 7/30/90d por agenda nativa; teste do fallback sem dados."""
import argparse,json,hashlib,re,subprocess
from pathlib import Path
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);ctx=b.new_context(accept_downloads=True,viewport={'width':1280,'height':850});q=ctx.new_page()
 q.clock.set_fixed_time(datetime(2026,12,23,12,tzinfo=timezone.utc));q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(s,v):r['steps'].append({'step':s,'observed':v});print(s,v,flush=True)
 def generate(scope,period,expected):
  q.get_by_label('Filtrar aluno na evolução').select_option(scope);q.get_by_label('Período de análise').select_option(str(period))
  q.get_by_role('button',name='PDF Aderência',exact=True).click()
  modal=q.locator('[data-eg-pdf-preview-modal=true]');expect(modal).to_be_visible();page=modal.frame_locator('iframe')
  expect(page.locator('[data-pdf-adherence-kpis=true]')).to_be_visible()
  kpis=page.locator('[data-pdf-adherence-kpis=true]');actual=kpis.locator('.kpi-val').all_inner_texts()
  assert actual==expected,(scope,period,actual,expected)
  text=page.locator('body').inner_text();assert f'{period} dias' in text
  if scope==ids[0]:assert 'B-único' not in text and 'Aluno A QA' in text
  if scope==ids[1]:assert 'A-agenda' not in text and 'Aluno B QA' in text
  name=('A' if scope==ids[0] else 'B' if scope==ids[1] else 'todos')+'-'+str(period)
  with q.expect_download() as dl:modal.get_by_role('button',name='Baixar PDF',exact=True).click()
  dl.value.save_as(out/(name+'.pdf'));assert (out/(name+'.pdf')).read_bytes().startswith(b'%PDF-')
  modal.get_by_role('button',name='Fechar',exact=True).click()
  txt=subprocess.check_output(['pdftotext',str(out/(name+'.pdf')),'-'],text=True)
  assert expected[0] in txt and '0.1-R216' in txt
  note(name,{'kpis':actual,'period':period,'scope':scope})
 try:
  route('/personal-local')
  for name in ['Aluno A QA','Aluno B QA']:
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.locator('tbody tr')).to_have_count(2)
  ids=[q.locator('tbody tr').filter(has_text=name).get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1] for name in ['Aluno A QA','Aluno B QA']]
  route('/agenda');form=q.get_by_role('heading',name='Agendar sessão').locator('..')
  statuses=['✓']*6+['Falta']*2+['Justif.','Cancelar']
  for i,st in enumerate(statuses+['Falta']):
   sid=ids[0] if i<10 else ids[1];title='A-agenda '+str(i) if i<10 else 'B-único'
   form.locator('select').select_option(sid);form.locator('input[type=date]').fill('2026-12-'+str(17+i%6));form.locator('input[type=time]').fill(f'{8+i:02d}:00')
   form.locator('input').last.fill(title);form.get_by_role('button',name='Salvar na agenda').click()
   entry=q.locator('article').filter(has=q.get_by_text(title,exact=True));expect(entry).to_be_visible();entry.get_by_role('button',name=st,exact=True).click()
   expect(entry.locator('.eg-badge')).not_to_have_text(re.compile('Agendado'))
  note('agenda manual pela interface',{'A':{'completed':6,'missed':2,'justified':1,'canceled':1},'B':{'missed':1}})
  route('/evolucao')
  for period in [7,30,90]:
   generate(ids[0],period,['75%','10','6 / 2','1 / 0'])
   generate('',period,['66.7%','11','6 / 3','1 / 0'])
  generate(ids[1],30,['0%','1','0 / 1','0 / 0'])
  # Contexto separado e sem dados; bloquear popup por simulação explícita do navegador.
  q2=b.new_page(accept_downloads=True);q2.on('pageerror',lambda e:r['errors'].append(str(e)))
  q2.goto(app.as_uri()+'#/evolucao');expect(q2.locator('.eg-pro-app')).to_be_visible();q2.evaluate('window.open=()=>null')
  q2.context.set_offline(True);q2.get_by_role('button',name='PDF Aderência',exact=True).click()
  modal=q2.locator('[data-eg-pdf-preview-modal=true]');expect(modal).to_be_visible()
  frame=modal.frame_locator('iframe');expect(frame.get_by_text('Sem dados',exact=True)).to_be_visible()
  # Apenas capturar entrada na função de impressão do iframe, diálogo físico permanece manual.
  f=modal.locator('iframe').content_frame
  q2.evaluate("()=>{let w=document.querySelector('[data-eg-pdf-preview-modal] iframe').contentWindow; w.print=()=>{window.__printed=true}}")
  modal.get_by_role('button',name='Imprimir / Salvar como PDF').click();assert q2.evaluate('window.__printed') is True
  with q2.expect_download() as dl:modal.get_by_role('button',name='Baixar PDF',exact=True).click()
  d=dl.value;assert d.suggested_filename.endswith('.pdf');d.save_as(out/'fallback-sem-dados.pdf')
  assert (out/'fallback-sem-dados.pdf').read_bytes().startswith(b'%PDF-')
  note('fallback offline sem dados',{'modal':True,'printInvoked':True,'downloadName':d.suggested_filename,'physicalDialog':'MANUAL'})
  q2.screenshot(path=str(out/'fallback.png'));q2.close()
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Reprodução da R205: UI isolada e medidas DOM. Não modifica código, produção ou dados reais."""
import argparse, json, hashlib, re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
result={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'widths':[],'findings':{},'errors':[]}
def dom(q):
 return q.evaluate('''()=>{
 const grid=document.querySelector('.eg-builder-grid'),box=el=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth}};
 const vis=el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=='hidden'};
 const controls=[...document.querySelectorAll('#eg-main-content button,#eg-main-content input,#eg-main-content select,#eg-main-content a')].filter(vis);
 const unnamed=[...document.querySelectorAll('#eg-main-content input,#eg-main-content select,#eg-main-content textarea')].filter(vis).filter(x=>!x.getAttribute('aria-label')&&!x.getAttribute('aria-labelledby')&&!(x.labels?.length)).map(x=>({tag:x.tagName,type:x.type,placeholder:x.placeholder||'',id:x.id,class:x.className}));
 return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,grid:box(grid),columns:grid?[...grid.children].map(box):[],table:box(grid?.querySelector('table')),tableWrap:box(grid?.querySelector('.eg-table-wrap')),catalog:box(grid?.querySelector('aside')),editor:box(grid?.querySelector('section')),tiny:controls.filter(x=>!x.disabled&&(x.getBoundingClientRect().width<32||x.getBoundingClientRect().height<32)).length,unnamed,actions:[...document.querySelectorAll('.eg-pro-header .eg-pro-actions button')].map(x=>x.innerText)};
 }''')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']); ctx=b.new_context(viewport={'width':1366,'height':900});q=ctx.new_page();q.on('pageerror',lambda e:result['errors'].append(str(e)))
 def route(x):q.goto(app.as_uri()+'#/'+x);expect(q.locator('.eg-pro-app')).to_be_visible()
 try:
  for width in [320,390,1366]:
   q.set_viewport_size({'width':width,'height':844 if width<500 else 900});route('prescricao');expect(q.locator('.eg-builder-grid')).to_be_visible()
   d=dom(q);q.screenshot(path=str(out/f'{width}-prescricao.png'));q.locator('.eg-table-wrap').first.scroll_into_view_if_needed();q.screenshot(path=str(out/f'{width}-series.png'))
   route('programas');expect(q.get_by_role('heading',name='Programas e Periodização')).to_be_visible();prog=dom(q);q.screenshot(path=str(out/f'{width}-programas.png'))
   route('home');expect(q.get_by_role('heading',name='Dashboard Operacional')).to_be_visible();dash=q.locator('.eg-kpi-card').evaluate_all('(x)=>x.map(e=>({name:e.innerText.split("\\n")[0],y:Math.round(e.getBoundingClientRect().y),x:Math.round(e.getBoundingClientRect().x)}))');q.screenshot(path=str(out/f'{width}-dashboard.png'))
   result['widths'].append({'width':width,'prescricao':d,'programas':prog,'dashboard':dash})
  route('personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('   ');q.get_by_role('button',name='Cadastrar aluno').click();q.wait_for_timeout(250);body=q.locator('body').inner_text();result['findings']['UX210-02']={'feedback':bool(re.search('Informe o nome|nome.*obrigat',body,re.I)),'formRetained':q.locator('#eg-new-stu-name').is_visible(),'students':q.locator('tbody tr').count()};q.screenshot(path=str(out/'nome-vazio.png'))
  for i in range(2):
   if not q.locator('#eg-new-stu-name').is_visible():q.get_by_role('button',name='+ Novo aluno').click()
   q.locator('#eg-new-stu-name').fill('Maria sintética');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  expect(q.locator('tbody tr')).to_have_count(2);result['findings']['UX210-03']={'sameNameRows':q.locator('tbody tr').count(),'confirmDialog':q.get_by_role('dialog').count(),'idsDistinct':len(set(q.locator('tbody tr a').evaluate_all('(els)=>els.map(e=>e.href)')))>1};q.screenshot(path=str(out/'homonimos.png'))
  route('agenda');q.get_by_label('Aluno do compromisso').wait_for();expect(q.get_by_label('Aluno do compromisso').locator('option')).to_have_count(3)
  result['findings']['UX210-05']={'autoSelected':bool(q.get_by_label('Aluno do compromisso').input_value()),'options':q.get_by_label('Aluno do compromisso').locator('option').count()};q.screenshot(path=str(out/'agenda-autoselecao.png'))
  route('prescricao');expect(q.locator('.eg-builder-grid')).to_be_visible();rep=q.get_by_label('Repetições ou tempo').first;rep.fill('-5');q.get_by_role('button',name='Salvar ficha',exact=True).click();q.wait_for_timeout(200)
  s=q.locator('body').inner_text();result['findings']['UX210-04']={'repError':'Repetições inválidas' in s,'cadenceError':'Cadência inválida' in s};q.screenshot(path=str(out/'reps-invalidas.png'))
  result['findings']['UX210-07']={'repType':rep.get_attribute('type'),'min':rep.get_attribute('min'),'negativeAcceptedInInput':rep.input_value()=='-5'}
  # Real widget labels, duplicate nomenclature and terminology.
  result['findings']['UX210-13']={'mobileNav':q.locator('.eg-pro-bottom-nav').inner_text() if q.locator('.eg-pro-bottom-nav').count() else '', 'screen':q.locator('h1').first.inner_text()}
  route('settings');q.screenshot(path=str(out/'settings-technical.png'));result['findings']['UX210-16']={'settingsSHA256':'SHA-256' in q.locator('body').inner_text()}
  route('home');result['findings']['UX210-15']={'plusAlunos':q.get_by_role('link',name='+ Alunos',exact=True).get_attribute('href')}
  route('treinos');result['findings']['UX210-16']['trainingTechnical']='Timestamps' in q.locator('body').inner_text()
 except Exception as e:result['failure']=str(e) or repr(e);print('FAIL',result['failure']);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False)[:7000]);raise SystemExit(2 if 'failure' in result or result['errors'] else 0)

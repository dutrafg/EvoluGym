from ui_r210 import open_catalog,presc_action
"""Auditoria de modais, zoom equivalente, alvos e rolagem com Chromium real."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,accept_downloads=True)
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,str(v)[:600],flush=True)
 def inspect_modal(name,locator,close):
  expect(locator).to_be_visible();loc=locator.first
  first=loc.locator('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]').first
  first.focus()
  confined=True;focuses=[]
  n=loc.locator('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]').count()
  for _ in range(n+2):
   q.keyboard.press('Tab');x=loc.evaluate('(e)=>({inside:e.contains(document.activeElement),tag:document.activeElement.tagName,text:document.activeElement.textContent?.slice(0,45)||""})');focuses.append(x);confined&=x['inside']
  q.screenshot(path=str(out/(name+'.png')))
  q.keyboard.press('Escape');q.wait_for_timeout(120);dismissed=not loc.is_visible()
  if not dismissed:close()
  expect(loc).to_have_count(0)
  print('modal',name,'confined',confined,'escape',dismissed,flush=True)
  return {'name':name,'confined':confined,'escapeCloses':dismissed,'focuses':focuses,'controls':n}
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').tap();expect(q.locator('#eg-new-stu-name')).to_be_focused();q.keyboard.press('Escape');expect(q.locator('#eg-new-stu-name')).to_have_count(0)
  q.get_by_role('button',name='+ Novo aluno').tap();q.locator('#eg-new-stu-name').fill('UX QA');q.get_by_role('button',name='Cadastrar aluno').tap();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/programas');card=q.get_by_role('heading',name='Divisão ABC Clássica',exact=True).locator('..').locator('..');card.get_by_role('button',name='Aplicar a aluno').tap();results=[inspect_modal('programa',q.locator('.eg-pro-drawer-backdrop'),lambda:q.locator('.eg-pro-drawer-backdrop').get_by_role('button',name='Cancelar',exact=True).tap())]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('UX edição QA');expect(q.get_by_text('Rascunho salvo no aparelho · Ficha ainda não salva.',exact=True)).to_be_visible();q.get_by_role('button',name='← Cancelar / Voltar').tap()
  results.append(inspect_modal('cancelamento',q.get_by_role('dialog',name='Confirmar cancelamento da edição da ficha'),lambda:q.get_by_role('button',name='Continuar editando').tap()))
  q.get_by_role('button',name='← Cancelar / Voltar').tap();q.get_by_role('button',name='Descartar e sair').tap();expect(q.get_by_role('link',name='Abrir no Construtor 3.0')).to_be_visible()
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();pick=open_catalog(q,"prescricao");pick.locator('input[type=search]').fill('supino');expect(pick.locator('[data-catalog-id]').first).to_be_visible();pick.locator('[data-catalog-id]').last.scroll_into_view_if_needed();expect(pick.locator('[data-catalog-id]').last).to_be_in_viewport()
  with q.expect_popup() as po:presc_action(q,"PDF A4").tap()
  pg=po.value;pg.wait_for_load_state();expect(pg.get_by_role('button',name=re.compile('Imprimir|Salvar PDF')).first).to_be_visible();pg.close()
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').tap();expect(q.get_by_role('button',name='Exportar backup completo')).to_be_visible();q.screenshot(path=str(out/'backup.png'));q.get_by_role('button',name='Recolher',exact=True).tap();expect(q.get_by_role('button',name='Exportar backup completo')).to_have_count(0)
  note('UX-05',{'modals':results,'studentInlineEscape':True,'catalogUsable':True,'pdfPopup':True,'backupInline':True})
  # Empty vs populated in isolated contexts. Scroll final actionable DOM element into viewport and measure.
  q.close();q=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,accept_downloads=True);q.on('pageerror',lambda e:r['errors'].append(str(e)))
  surfaces=['home','personal-local','prescricao','programas','treinos','agenda','evolucao','biblioteca','settings','diagnostic'];records=[]
  for state in ['empty','populated']:
   if state=='populated':
    route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').tap();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(Path(a.backup).resolve()));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name=re.compile('Confirmar restauração integral')).tap();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000)
   for path in surfaces:
    route('/'+path);q.wait_for_timeout(120)
    q.screenshot(path=str(out/f'{state}-{path}-top.png'))
    d=q.evaluate('''()=>{const root=document.querySelector('#eg-main-content')||document.querySelector('main');const a=[...root.querySelectorAll('button,a[href],input:not([type=file]),select')].filter(e=>{let r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.disabled});const last=a.at(-1);if(last)last.scrollIntoView({block:"center"});return {heading:root.querySelector("h1")?.textContent||document.querySelector("h1")?.textContent,last:last?.innerText||last?.getAttribute("aria-label")||last?.type||null,controls:a.length,tiny:a.filter(e=>{let r=e.getBoundingClientRect();return Math.min(r.width,r.height)<24}).slice(0,12).map(e=>({name:e.textContent.slice(0,40)||e.getAttribute("aria-label"),width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})),viewport:innerWidth,scroll:document.documentElement.scrollWidth,rect:last?{top:last.getBoundingClientRect().top,bottom:last.getBoundingClientRect().bottom,right:last.getBoundingClientRect().right,left:last.getBoundingClientRect().left}:null,innerHeight}}''')
    d.update(state=state,route=path);records.append(d);q.screenshot(path=str(out/f'{state}-{path}-last.png'))
  note('UX-12/11',records)
  # 200% effective viewport equivalence (683 CSS px for 1366; 2 device pixels per CSS px).
  zoom=b.new_page(viewport={'width':683,'height':450},device_scale_factor=2);zoomRows=[]
  for path in surfaces:
   zoom.goto(app.as_uri()+'#/'+path);expect(zoom.locator('.eg-pro-app')).to_be_visible();zoom.wait_for_timeout(100)
   row=zoom.evaluate('''()=>({width:innerWidth,dpr:devicePixelRatio,docWidth:document.documentElement.scrollWidth,heading:document.querySelector("h1")?.textContent||"",textSize:getComputedStyle(document.querySelector("h1")||document.body).fontSize})''');row['route']=path;zoomRows.append(row);zoom.screenshot(path=str(out/f'zoom-{path}.png'))
  note('UX-08 emulation',zoomRows)
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

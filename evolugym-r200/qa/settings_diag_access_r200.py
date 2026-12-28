"""Acesso técnico a partir dos Ajustes, exportação real e diagnóstico responsivo."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},accept_downloads=True)
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  q.goto(app.as_uri()+'#/settings');q.get_by_role('button',name=re.compile('Sobre e atualizações')).first.click();expect(q.get_by_text('EvoluGym 0.1-R241',exact=True)).to_be_visible()
  q.goto(app.as_uri()+'#/settings');q.reload();q.get_by_role('button',name=re.compile('Diagnóstico')).first.click();expect(q.get_by_role('heading',name='Diagnóstico',exact=True)).to_be_visible()
  print('diagnostic section',q.locator('#eg-main-content').inner_text()[:1800],flush=True)
  link=q.get_by_role('link',name=re.compile('Diagnóstico',re.I));print(link.all_text_contents(),flush=True)
  if link.count()==1:link.click()
  else:q.get_by_role('button',name=re.compile('Abrir.*diagnóstico',re.I)).click()
  expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
  q.get_by_role('button',name='Executar diagnóstico').click();expect(q.get_by_role('button',name='Executar diagnóstico')).to_be_enabled(timeout=120000)
  with q.expect_download() as d:q.get_by_role('button',name='Exportar JSON',exact=True).click()
  f=out/'logs.json';d.value.save_as(f);data=json.loads(f.read_text())
  with q.expect_download() as d:q.get_by_role('button',name='Exportar Markdown',exact=True).click()
  m=out/'logs.md';d.value.save_as(m)
  assert data['revision']=='0.1-R241' and data['runId'] in m.read_text() and data['total']==len(data['checks'])>0
  note('CFG-11',{'fromSettings':True,'aboutVersion':data['revision'],'logChecks':data['total'],'runId':data['runId'],'jsonAndMarkdown':True})
  # Inspeção com captura e medições em cada tamanho e tema.
  observed=[]
  for theme in ['light','dark']:
   q.goto(app.as_uri()+"#/settings");q.reload();q.get_by_role("button",name=re.compile("Aparência e início")).click();q.get_by_label("Tema do aplicativo").select_option(theme);q.get_by_role("button",name="Salvar preferências").click();expect(q.get_by_text("Preferências salvas neste aparelho.",exact=True)).to_be_visible();q.goto(app.as_uri()+"#/diagnostic");q.get_by_role("button",name="Executar diagnóstico").click();expect(q.get_by_role("button",name="Executar diagnóstico")).to_be_enabled(timeout=120000)
   for w,h in [(390,844),(768,1024),(1366,900)]:
    q.set_viewport_size({'width':w,'height':h});q.wait_for_timeout(100)
    btn=q.get_by_role('button',name='Detalhes técnicos');expect(btn).to_be_visible();btn.scroll_into_view_if_needed();btn.focus();q.keyboard.press('Enter');expect(q.get_by_role('heading',name=re.compile('Histórico local'))).to_be_visible()
    rect=q.evaluate("()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,theme:document.querySelector('.eg-pro-app').getAttribute('data-theme'),focused:document.activeElement.textContent,pageX:document.querySelector('#eg-main-content').getBoundingClientRect().left,sidebarRight:document.querySelector('.eg-pro-sidebar').getBoundingClientRect().right,headingX:document.querySelector('h1').getBoundingClientRect().left})")
    q.screenshot(path=str(out/f'{theme}-{w}-expanded.png'))
    btn.click();expect(q.get_by_role('heading',name=re.compile('Histórico local'))).to_have_count(0)
    q.screenshot(path=str(out/f'{theme}-{w}-collapsed.png'))
    observed.append({'requestedTheme':theme,'w':w,**rect,'collapsedDetails':True})
  note('DIAG-A14 preliminary',observed)
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

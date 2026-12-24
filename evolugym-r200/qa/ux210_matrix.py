"""Matriz de 10 larguras em ambos os temas e orientações. Registra overflow real, controles
cortados e identificações ausentes. Tabelas intencionalmente roláveis são inventariadas,
não confundidas com corte da página. A captura não substitui revisão visual humana."""
import argparse,json,hashlib,re,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'cases':[],'errors':[]}
routes={'home':'Dashboard','personal-local':'Alunos','prescricao':'Prescrição','programas':'Programas','treinos':'Treinamento','agenda':'Agenda','evolucao':'Evolução','biblioteca':'Catálogo','settings':'Configurações'}
widths=(320,360,384,390,412,768,1024,1280,1366,1920)
def measurement(q):
 return q.evaluate('''()=>{const content=document.querySelector('#eg-main-content');const visible=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return b.width&&b.height&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden]');};const desc=e=>({tag:e.tagName,label:(e.getAttribute('aria-label')||e.innerText||e.placeholder||e.id||'').slice(0,80),box:[...['left','top','width','height'].map(k=>Math.round(e.getBoundingClientRect()[k]))]});const controls=[...content.querySelectorAll('input:not([type=hidden]),select,textarea,button,a,summary')].filter(visible);const fields=controls.filter(e=>['INPUT','SELECT','TEXTAREA'].includes(e.tagName));const unlabeled=fields.filter(e=>!(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.labels?.length||e.title));const beyond=controls.filter(e=>{const b=e.getBoundingClientRect();return b.right>innerWidth+2&&b.left>=0&&!e.closest('.eg-table-wrap')});const series=[...content.querySelectorAll('.eg-presc-series')].filter(visible).map(e=>({client:e.clientWidth,scroll:e.scrollWidth}));const tables=[...content.querySelectorAll('.eg-table-wrap')].filter(visible).map(e=>({client:e.clientWidth,scroll:e.scrollWidth}));const clipped=controls.filter(e=>{const b=e.getBoundingClientRect(),w=e.closest('.eg-presc-series');return w&&(b.right>w.getBoundingClientRect().right+2||b.left<w.getBoundingClientRect().left-2)});const compact=innerWidth<=767,small=compact?controls.filter(e=>!e.disabled&&e.tagName!=='A'&&e.type!=='checkbox'&&e.type!=='radio'&&e.getBoundingClientRect().height<43):[];return {viewport:innerWidth,height:innerHeight,docWidth:document.documentElement.scrollWidth,theme:document.documentElement.dataset.egTheme,offscreen:beyond.map(desc),unlabeled:unlabeled.map(desc),small:small.map(desc),series,tables,clipped:clipped.map(desc),controls:controls.length};}''')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(k):q.goto(app.as_uri()+'#/'+k);expect(q.get_by_role('heading',name=re.compile(routes[k])).first).to_be_visible()
 try:
  if a.backup:
   route('settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(Path(a.backup).resolve()));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  for theme in ('dark','light'):
   q.set_viewport_size({'width':1366,'height':900});route('settings');q.get_by_role('button',name=re.compile('Aparência e início')).click();q.get_by_label('Tema do aplicativo').select_option(theme);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
   for width in widths:
    for orientation in ('retrato','paisagem'):
     # Largura solicitada é a largura efetiva em ambos os casos.
     height=round(width*1.55) if orientation=='retrato' else max(320,round(width*.62))
     q.set_viewport_size({'width':width,'height':height})
     for k in routes:
      before=len(r['errors']);case={'width':width,'height':height,'orientation':orientation,'themeRequested':theme,'route':k}
      try:
       route(k);q.wait_for_timeout(30)
       case.update(measurement(q));case['errors']=r['errors'][before:];case['layoutOK']=case['docWidth']<=width+2 and not case['offscreen'] and not case['clipped'] and all(x['scroll']<=x['client']+2 for x in case['series']) and case['theme']==theme and not case['errors']
       if width in (320,390,768,1366,1920) and orientation==('retrato' if width<=768 else 'paisagem') or not case['layoutOK']:
        q.screenshot(path=str(out/f'{theme}-{width}-{orientation}-{k}.png'),timeout=15000)
      except Exception as e:case['failure']=str(e);case['layoutOK']=False
      r['cases'].append(case)
     print(theme,width,orientation,len(r['cases']),sum(x['layoutOK'] for x in r['cases']),flush=True)
     (out/'result.json').write_text(json.dumps(r,ensure_ascii=False))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
raise SystemExit(2 if r['errors'] or not all(x['layoutOK'] for x in r['cases']) else 0)

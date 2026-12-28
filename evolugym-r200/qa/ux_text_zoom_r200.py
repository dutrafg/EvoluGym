"""Zoom equivalente 200% e escala textual 200%, com medidas reais e captura."""
import argparse,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 for theme in ['dark','light']:
  q=b.new_page(viewport={'width':683,'height':450},device_scale_factor=2);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.goto(app.as_uri()+'#/settings');q.get_by_role('button',name='Aparência e início',exact=False).click();q.get_by_label('Tema do aplicativo').select_option(theme);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
  for route in ['home','personal-local','prescricao','programas','treinos','agenda','evolucao','biblioteca','settings','diagnostic']:
   q.goto(app.as_uri()+'#/'+route);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(100)
   before=q.evaluate('()=>parseFloat(getComputedStyle(document.documentElement).fontSize)')
   q.evaluate('size=>{document.documentElement.style.fontSize=(size*2)+"px"}',before)
   d=q.evaluate('''()=>({width:innerWidth,dpr:devicePixelRatio,docWidth:document.documentElement.scrollWidth,rootFont:parseFloat(getComputedStyle(document.documentElement).fontSize),heading:document.querySelector("h1")?.textContent,theme:document.documentElement.dataset.egTheme,offscreen:[...document.querySelectorAll('button,a,input,select')].filter(e=>{let r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>innerWidth+2&&r.left>=0&&!e.closest('.eg-table-wrap')}).slice(0,15).map(e=>e.textContent.slice(0,60)||e.getAttribute('aria-label')||e.type)})''')
   d.update(route=route,baselineFont=before,scale=d['rootFont']/before);r['steps'].append({'step':theme+'/'+route,'observed':d});q.screenshot(path=str(out/f'{theme}-{route}.png'))
   q.evaluate('()=>document.documentElement.style.removeProperty("font-size")')
  q.close()
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print([(x['step'],x['observed']['docWidth'],x['observed']['offscreen']) for x in r['steps']]);raise SystemExit(2 if r['errors'] else 0)

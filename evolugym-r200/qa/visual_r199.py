"""Capturas reais e medidas iniciais da responsividade; não substitui inspeção humana."""
import argparse,json,time,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
routes={'home':'Dashboard','personal-local':'Alunos','prescricao':'Prescrição','programas':'Programas','treinos':'Treinamento','agenda':'Agenda','evolucao':'Evolução','biblioteca':'Catálogo','settings':'Configurações'}
cases=[];errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900})
 q.on('pageerror',lambda e:errors.append(str(e)));q.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 url=app.as_uri()
 for theme in ['dark','light']:
  q.set_viewport_size({'width':1366,'height':900});q.goto(url+'#/settings');q.wait_for_selector('.eg-pro-app')
  q.get_by_role('button',name=re.compile('Aparência e início')).click()
  q.get_by_label('Tema do aplicativo').select_option(theme)
  q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.wait_for_timeout(200)
  for width,height in [(390,844),(768,1024),(1366,900)]:
   q.set_viewport_size({'width':width,'height':height})
   for route,heading in routes.items():
    before=len(errors);start=time.monotonic()
    try:
     q.goto(url+'#/'+route);q.wait_for_selector('.eg-pro-app')
     expect(q.get_by_role('heading',name=re.compile(heading)).first).to_be_visible()
     q.wait_for_timeout(70)
     data=q.evaluate('''()=>({viewport:innerWidth,docWidth:document.documentElement.scrollWidth,theme:document.documentElement.dataset.egTheme,offscreen:[...document.querySelectorAll('button,input,select,a')].filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&r.right>innerWidth+2&&r.left>=0&&!e.closest('.eg-table-wrap')}).slice(0,12).map(e=>({tag:e.tagName,text:(e.innerText||e.getAttribute('aria-label')||e.id||'').slice(0,70),right:Math.round(e.getBoundingClientRect().right)}))})''')
     assert 'Não foi possível abrir a tela' not in q.locator('body').inner_text()
     data.update({'route':route,'requestedTheme':theme,'height':height,'elapsedMs':round((time.monotonic()-start)*1000),'errors':errors[before:]})
     data['status']='PASS' if data['docWidth']<=width+2 and not data['offscreen'] and not data['errors'] and data['theme']==theme else 'FAIL'
    except Exception as e:data={'route':route,'requestedTheme':theme,'viewport':width,'status':'FAIL','error':str(e)}
    cases.append(data);q.screenshot(path=str(out/f'{theme}-{width}-{route}.png'))
   print(theme,width,{k:sum(x['status']==k for x in cases) for k in ['PASS','FAIL']},flush=True)
 b.close()
(out/'result.json').write_text(json.dumps({'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'cases':cases,'console':errors},ensure_ascii=False,indent=2))
raise SystemExit(2 if errors or any(c['status']=='FAIL' for c in cases) else 0)

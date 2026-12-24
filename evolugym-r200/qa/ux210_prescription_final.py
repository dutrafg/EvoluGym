"""Exercita o editor principal, catálogo recolhível e campos reais em vários tamanhos."""
import json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
app=Path('EvoluGym-R210-CANDIDATA.html').resolve();out=Path('output/r210-prescription');out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'widths':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)))
 try:
  q.goto(app.as_uri()+'#/prescricao');expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled()
  pick=q.locator('[data-eg-catalog-picker=prescricao]');expect(pick).to_be_hidden()
  q.locator('#eg-presc-name').fill('QA layout R207')
  for w in (320,390,768,1024,1366,1920):
   q.set_viewport_size({'width':w,'height':840})
   wrap=q.locator('.eg-presc-series').first;expect(wrap).to_be_visible()
   wrap.scroll_into_view_if_needed()
   d=wrap.evaluate("""x=>({width:innerWidth,docWidth:document.documentElement.scrollWidth,wrapWidth:x.clientWidth,wrapScroll:x.scrollWidth,tableWidth:x.querySelector('table').getBoundingClientRect().width,editorWidth:document.querySelector('.eg-presc-editor').getBoundingClientRect().width,clipped:[...x.querySelectorAll('input,select,button')].filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().right>x.getBoundingClientRect().right+1).length,first:x.querySelector('tbody tr').getBoundingClientRect().height,seriesInputs:x.querySelectorAll('input,select').length})""")
   assert d['wrapScroll']<=d['wrapWidth']+2 and d['clipped']==0 and d['docWidth']<=w+1,d
   q.screenshot(path=str(out/f'{w}-series.png'))
   r['widths'].append(d)
  q.set_viewport_size({'width':390,'height':844})
  q.get_by_role('button',name='+ Exercício',exact=True).click();expect(pick).to_be_visible();expect(pick.get_by_role('heading',name='Catálogo (532)')).to_be_visible()
  pick.locator('input[type=search],#eg-cat-search').first.fill('tríceps');item=pick.locator('[data-catalog-id]').first;expect(item).to_be_visible();name=item.locator('strong').inner_text();item.get_by_role('button',name='Adicionar '+name,exact=True).click()
  q.screenshot(path=str(out/'390-catalog.png'))
  q.get_by_role('button',name='Concluir seleção de exercícios').click();expect(pick).to_be_hidden();expect(q.locator('article').filter(has_text=name).first).to_be_visible();assert q.locator('#eg-presc-name').input_value()=='QA layout R207'
  q.get_by_role('button',name='Recolher resumo e validação').click();expect(q.locator('#eg-presc-summary')).to_be_hidden()
  q.get_by_role('button',name='Mostrar resumo e validação').click();expect(q.locator('#eg-presc-summary')).to_be_visible()
  assert not r['errors'],r['errors'];r['catalog']={'total':532,'selection':name,'editorRetained':True,'summaryToggle':True}
 except Exception as e:
  r['failure']=str(e) or repr(e);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps(r,ensure_ascii=False));raise SystemExit(2 if 'failure' in r else 0)

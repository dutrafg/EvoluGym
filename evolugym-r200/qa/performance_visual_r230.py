"""Inspeção responsiva da nova área de Performance, sem dados reais."""
from pathlib import Path
import json,hashlib,re
from playwright.sync_api import sync_playwright,expect
app=Path('output/R230-CANDIDATA.html').resolve();out=Path('output/r230/performance-visual');out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'cases':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 q=b.new_page(viewport={'width':390,'height':844},accept_downloads=True);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('dialog',lambda d:d.accept())
 def route(x):q.goto(app.as_uri()+'#'+x);expect(q.locator('.eg-pro-app')).to_be_visible()
 def btn(n):return q.get_by_role('button',name=n,exact=True)
 route('/settings');btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=25000)
 sid=q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup()).legacy.rows[0].student.id')
 for theme in ['light','dark']:
  route('/settings');q.get_by_role('button',name=re.compile('Aparência e início')).click();q.get_by_label('Tema do aplicativo').select_option(theme);btn('Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
  for w,h in [(390,844),(768,1024),(1366,900)]:
   q.set_viewport_size({'width':w,'height':h});route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Performance',exact=True).click()
   panel=q.get_by_label('Performance individual');expect(panel).to_be_visible()
   for tab in ['Resumo','Cargas','Recuperação','Periodização']:
    panel.get_by_role('button',name=tab,exact=True).click()
    status=panel.evaluate("""e=>({theme:document.documentElement.dataset.egTheme,width:innerWidth,documentWidth:document.documentElement.scrollWidth,panelWidth:e.clientWidth,panelScroll:e.scrollWidth,visible:e.getBoundingClientRect().width>0})""")
    assert status['theme']==theme and status['documentWidth']<=w+1 and status['panelScroll']<=status['panelWidth']+2 and status['visible'],status
    panel.screenshot(path=str(out/f'{theme}-{w}-{tab}.png'))
    r['cases'].append(dict(status,tab=tab))
   q.add_script_tag(path='qa/vendor/axe.min.js')
   axe=q.evaluate("async()=>await axe.run(document.querySelector('.eg-perf-panel'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})")
   r['cases'][-1]['axeViolations']=[{'id':x['id'],'impact':x['impact'],'nodes':len(x['nodes'])} for x in axe['violations']]
   print(theme,w,r['cases'][-1]['axeViolations'],flush=True)
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));assert not r['errors']

import json, sys, pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve();out=root/'evidence/baseline';out.mkdir(exist_ok=True,parents=True)
res={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
 c=b.new_context(viewport={'width':390,'height':844},locale='pt-BR')
 p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 base=(root/'base/EvoluGym-R230.html').as_uri()
 for route in ['/home','/personal-local','/prescricao','/programas','/treinamento','/agenda','/evolucao','/biblioteca','/settings']:
  p.goto(base+'#'+route);p.wait_for_selector('.eg-pro-app',timeout=30000);p.wait_for_timeout(200)
  res[route]={'title':p.title(),'text':p.locator('body').inner_text()[:2500],'scrollWidth':p.evaluate('document.documentElement.scrollWidth')}
  if route in ['/home','/programas','/biblioteca','/settings']:p.screenshot(path=str(out/('pro-'+route[1:]+'.png')))
 res['catalog']=p.evaluate('()=>egProCatalogService.getAll().map(e=>({id:e.id,name:e.name,muscle:e.muscle,equipment:e.equipment}))')
 res['core_probe']=p.evaluate('()=>({catalog:egProCatalogService.getAll().length,ids:["5965","0025","10014"].map(id=>({id,raw:egProCatalogService.getAll().find(e=>e.id===id)?.name||null})),crypto:!!crypto.subtle})')
 res['proErrors']=errors[:];c.close()
 c=b.new_context(viewport={'width':390,'height':844},locale='pt-BR');p=c.new_page();te=[];p.on('pageerror',lambda e:te.append(str(e)))
 p.goto((root/'base/EvoluGym-Trainer-R100-INDEPENDENTE.html').as_uri()+'#/personal')
 p.get_by_test_id('professional-tabbar').or_(p.get_by_role('button',name='Continuar sem conta')).first.wait_for(timeout=30000)
 import re
 for _ in range(12):
  btn=p.get_by_role('button',name=re.compile(r'^(Usar neste dispositivo|Continuar sem conta|Continuar|Concluído)$'))
  if btn.count() and btn.first.is_visible():btn.first.click()
  elif p.get_by_test_id('professional-tabbar').count():break
  p.wait_for_timeout(200)
 for route in ['/personal','/personal?tab=treinamento','/settings']:
  p.goto((root/'base/EvoluGym-Trainer-R100-INDEPENDENTE.html').as_uri()+'#'+route)
  p.get_by_test_id('professional-tabbar').wait_for();p.wait_for_timeout(250)
  res['trainer'+route]={'text':p.locator('body').inner_text()[:2500]}
  p.screenshot(path=str(out/('trainer-'+route.replace('/','').replace('?','-').replace('=','-')+'.png')))
 res['trainerErrors']=te;b.close()
(out/'inventory.json').write_text(json.dumps(res,ensure_ascii=False,indent=2))
print('catalog',len(res['catalog']),'core',res['core_probe'],'errors',len(res['proErrors']),len(res['trainerErrors']))

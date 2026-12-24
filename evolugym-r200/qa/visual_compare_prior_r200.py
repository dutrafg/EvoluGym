"""Comparação visual anterior e candidata sob base vazia comum (perfis isolados)."""
import argparse,json,hashlib,time,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--prior165',required=True);p.add_argument('--prior175',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 for ver,path in [('R165',Path(a.prior165)),('R175',Path(a.prior175)),('R200',app)]:
  q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(ver+': '+str(e)))
  cases=[];times=[];heap=[];cdpHeap=[];cdp=q.context.new_cdp_session(q)
  for w,h in [(390,844),(1366,900)]:
   q.set_viewport_size({'width':w,'height':h})
   for route in ['home','personal-local','prescricao','programas']:
    t=time.perf_counter();q.goto(path.resolve().as_uri()+'#/'+route);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(150)
    d=q.evaluate('''()=>({heading:document.querySelector('h1')?.textContent,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,visibleButtons:[...document.querySelectorAll('button')].filter(x=>x.getBoundingClientRect().width>0).length,heap:performance.memory?.usedJSHeapSize??null})''');d.update(route=route,width=w,ms=round((time.perf_counter()-t)*1000));cases.append(d);cdpHeap.append(cdp.send('Runtime.getHeapUsage'));q.screenshot(path=str(out/f'{ver}-{w}-{route}.png'))
   # Additional same-origin route repetitions (fixed wait included equally for all versions).
   for _ in range(4):
    for route in ['home','personal-local','prescricao','programas']:
     t=time.perf_counter();q.goto(path.resolve().as_uri()+'#/'+route);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(30);times.append(round((time.perf_counter()-t)*1000));heap.append(q.evaluate('()=>performance.memory?.usedJSHeapSize??null'))
  r['steps'].append({'step':ver,'observed':{'hash':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size,'fixture':'empty clean browser context','cases':cases,'times':times,'p50':statistics.median(times),'p95':sorted(times)[int(.95*(len(times)-1))],'heap':heap,'cdpHeap':cdpHeap}})
  q.close()
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r['errors'] else 0)

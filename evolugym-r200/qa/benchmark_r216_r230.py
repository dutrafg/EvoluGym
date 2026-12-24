"""Compara a R216 oficial e a candidata no mesmo Chromium, perfis vazios isolados."""
from pathlib import Path
import hashlib,json,time,statistics
from playwright.sync_api import sync_playwright,expect
out=Path('output/r230/benchmark');out.mkdir(parents=True,exist_ok=True);r={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 for name,path in [('R216','EvoluGym-R216-CANDIDATA.html'),('R230','output/R230-CANDIDATA.html')]:
  app=Path(path).resolve();ctx=b.new_context();q=ctx.new_page();cdp=ctx.new_cdp_session(q);errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
  times=[];memory=[];per_route={}
  for w,h in [(390,844),(1366,900)]:
   q.set_viewport_size({'width':w,'height':h})
   for route in ['home','personal-local','prescricao','programas']:
    q.goto(app.as_uri()+'#/'+route);expect(q.locator('.eg-pro-app')).to_be_visible()
   for rep in range(4):
    for route in ['home','personal-local','prescricao','programas']:
     t=time.perf_counter();q.goto(app.as_uri()+'#/'+route);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(30)
     ms=round(1000*(time.perf_counter()-t),2);times.append(ms);per_route.setdefault(route,[]).append(ms)
    memory.append(cdp.send('Runtime.getHeapUsage'))
  r[name]={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'bytes':app.stat().st_size,'repetitions':len(times),'times_ms':times,'p50_ms':statistics.median(times),'p95_ms':sorted(times)[int(.95*(len(times)-1))],'heap_used_samples':memory,'per_route':per_route,'errors':errors}
  assert not errors;ctx.close()
 b.close()
r['delta']={'html_bytes_pct':100*(r['R230']['bytes']/r['R216']['bytes']-1),'p50_ms_pct':100*(r['R230']['p50_ms']/r['R216']['p50_ms']-1),'p95_ms_pct':100*(r['R230']['p95_ms']/r['R216']['p95_ms']-1)}
(out/'result.json').write_text(json.dumps(r,indent=2));print({v:{k:r[v][k] for k in ('bytes','p50_ms','p95_ms')} for v in ('R216','R230')},r['delta'])

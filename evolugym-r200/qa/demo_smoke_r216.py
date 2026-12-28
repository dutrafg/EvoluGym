from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json
from datetime import datetime,timezone
OUT=Path('output/r216-demo');OUT.mkdir(exist_ok=True); app=Path('output/R216-INITIAL.html').resolve()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);ctx=b.new_context(accept_downloads=True,viewport={'width':390,'height':844});q=ctx.new_page();q.on('pageerror',lambda e:print('ERROR',e,flush=True));q.on('console',lambda m:print('CONSOLE',m.text,flush=True) if m.type=='error' else None);q.on('dialog',lambda d:d.accept())
 q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(r):
  q.goto(app.as_uri()+'#'+r);expect(q.locator('.eg-pro-app')).to_be_visible()
 route('/settings')
 q.get_by_role('button',name='Carregar alunos demonstrativos',exact=True).click()
 q.wait_for_timeout(2000)
 print(q.get_by_role('status').all_inner_texts(),flush=True)
 q.screenshot(path=str(OUT/'settings.png'))
 q.get_by_role('button',name='Baixar backup demonstrativo',exact=True).click()
 q.wait_for_timeout(1000)
 print(q.get_by_role('status').all_inner_texts(),flush=True)
 route('/personal-local');print(q.locator('tbody').inner_text(),flush=True)
 b.close()

import pathlib,json,sys,re
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(sys.argv[1]).resolve();out=root/'evidence/stress-students';out.mkdir(parents=True,exist_ok=True);app=root/'candidate/output/R241-CANDIDATA.html';results=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);p=b.new_page(viewport={'width':390,'height':844},accept_downloads=True)
 p.goto(app.as_uri()+'#/diagnostic');expect(p.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible();p.locator('#eg-diag-mode').select_option('audit')
 for n in [50,100,250]:
  btn=p.get_by_role('button',name=f'Estresse {n} alunos',exact=True);btn.click();expect(btn).to_be_enabled(timeout=180000)
  text=p.get_by_text(re.compile('Status: .*Gravados:')).inner_text();print(n,text,flush=True);ok='Status: PASS' in text and f'Gravados: {n*12}' in text and f'Lidos: {n*12}' in text;results.append({'students':n,'sessions':n*12,'status':'PASS' if ok else 'FAIL','observed':text})
  p.screenshot(path=str(out/f'{n}.png'),full_page=True)
 b.close()
(out/'result.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))

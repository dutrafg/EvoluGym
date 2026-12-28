"""Limites de entrada/mídia e ausência de carregamento remoto de mídia não confiável."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]};requests=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844})
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None);q.on('request',lambda z:requests.append(z.url) if z.url.startswith(('http:','https:')) else None)
 try:
  q.goto(app.as_uri()+'#/biblioteca');q.get_by_role('button',name='+ Novo exercício personalizado').click()
  form=q.locator('[data-eg-catalog-picker="biblioteca"] form');field=form.locator('input[type=file]');errors=[]
  for name,mime,content in [('active.svg','image/svg+xml',b'<svg xmlns="http://www.w3.org/2000/svg"><script>window.__mediaAttack=true</script></svg>'),('wrong.txt','text/plain',b'https://invalid.example/image.jpg'),('fake.png','image/png',b'not a png'),('huge.png','image/png',b'x'*(4*1024*1024+1))]:
   field.set_input_files({'name':name,'mimeType':mime,'buffer':content});expect(form.get_by_role('alert')).to_be_visible();expect(form.get_by_alt_text('Prévia da mídia local')).to_have_count(0)
   errors.append({'name':name,'size':len(content),'reason':form.get_by_role('alert').inner_text()})
  assert not requests and not q.evaluate('()=>Boolean(window.__mediaAttack)')
  name=form.get_by_placeholder('Ex.: Supino articulado convergente');name.fill('X'*10000);form.get_by_role('button',name='Salvar exercício').click();expect(form.get_by_role('alert')).to_contain_text('140 caracteres');assert q.evaluate('()=>__EG_PRO__.getAll("custom_exercises")')==[]
  name.fill('Exercício válido QA');form.get_by_role('button',name='Salvar exercício').click();expect(q.get_by_text(re.compile('Exercício personalizado salvo'))).to_be_visible();rows=q.evaluate('()=>__EG_PRO__.getAll("custom_exercises")');assert len(rows)==1 and rows[0]['name']=='Exercício válido QA' and rows[0]['media'] is None
  r['steps'].append({'step':'SEC-02','observed':{'rejectedFiles':errors,'oversizedNameRejected':True,'noUrlInput':form.locator('input[type=url]').count()==0,'noRemoteRequests':not requests,'noExecution':not q.evaluate('()=>Boolean(window.__mediaAttack)'),'validAfterRejection':True}})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Reprodução R215: botão nativo, bloqueio/abertura inefetiva simulados, não dispositivo físico."""
import json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path('.').resolve();app=root/'EvoluGym-R215-CANDIDATA.html';out=root/'output/r216-before'
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'cases':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 for mode in ['blocked','non-null-no-document']:
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True);q=c.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)))
  q.goto(app.as_uri()+'#/evolucao');expect(q.get_by_role('button',name='PDF Aderência',exact=True)).to_be_enabled()
  q.evaluate("window.open=()=>null" if mode=='blocked' else "window.open=()=>({opener:null,closed:false})")
  q.get_by_role('button',name='PDF Aderência',exact=True).click()
  if mode=='blocked':
   modal=q.locator('[data-eg-pdf-preview-modal=true]');expect(modal).to_be_visible();frame=modal.frame_locator('iframe');expect(frame.get_by_text('Sem dados',exact=True)).to_be_visible()
   with q.expect_download() as d:modal.get_by_role('button',name='Baixar HTML para impressão (.html)').click()
   file=d.value;fp=out/'fallback.html';file.save_as(fp);r['cases'].append({'mode':mode,'download':file.suggested_filename,'header':fp.read_bytes()[:15].decode(),'pdfDownloadButton':modal.get_by_role('button',name='Baixar PDF',exact=True).count()})
  else:
   expect(q.get_by_text('PDF Aderência aberto em nova aba pronto para impressão / salvar como PDF.')).to_be_visible()
   r['cases'].append({'mode':mode,'successMessage':True,'pages':len(c.pages),'actualReportOpened':len(c.pages)>1,'previewVisible':q.locator('[data-eg-pdf-preview-modal=true]').count()})
  q.screenshot(path=str(out/(mode+'.png')));c.close()
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(r)

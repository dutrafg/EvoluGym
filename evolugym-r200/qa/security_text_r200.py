"""Entradas hostis inertes: nomes, observações, catálogo e histórico CSV; dados sintéticos."""
import argparse,json,hashlib,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
name='QA <svg onload=window.__qaXSS=1>';notes='QA <img src=data:,x onerror=window.__qaXSS=2>';ex='QA <svg onload=window.__qaXSS=3>';work='QA <svg onload=window.__qaXSS=4>'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 q.add_init_script('window.__qaXSS=0')
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def safe():return q.evaluate('()=>({marker:window.__qaXSS,nodes:document.querySelectorAll("svg[onload],img[onerror]").length})')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,str(v)[:300],flush=True)
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);q.locator('#eg-new-stu-goal').fill(notes);q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();row=q.locator('tbody tr').filter(has_text=name);expect(row).to_be_visible();sid=row.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1];assert safe()=={'marker':0,'nodes':0}
  route('/alunos/'+sid);expect(q.get_by_role('heading',name=name,exact=True)).to_be_visible();expect(q.get_by_text(notes,exact=False).first).to_be_visible();assert safe()=={'marker':0,'nodes':0}
  route('/biblioteca');picker=q.locator('[data-eg-catalog-picker="biblioteca"]');picker.get_by_role('button',name='+ Novo exercício personalizado').click();form=picker.locator('form');form.get_by_placeholder('Ex.: Supino articulado convergente').fill(ex);form.get_by_role('button',name='Salvar exercício').click();expect(q.get_by_text(re.compile('Exercício personalizado salvo'))).to_be_visible();assert safe()=={'marker':0,'nodes':0};assert q.evaluate('async()=> (await __EG_PRO__.getAll("custom_exercises"))[0].name')==ex
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Visão geral',exact=True).click();q.get_by_role('tab',name='Dados pessoais',exact=True).click();q.get_by_role('button',name='Abrir ferramentas legadas').click();panel=q.locator('details').filter(has_text='Importar histórico (CSV ou JSON)').last;panel.locator('summary').click()
  path=out/'hostile.csv';path.write_text('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2026-12-20 18:05:00,'+work+',1h 5m,Bench Press (Barbell),1,60,8,0,0,,,8\n')
  panel.locator('input[type=file]').set_input_files(str(path));expect(panel.get_by_role('button',name='Confirmar importação')).to_be_visible();panel.get_by_role('button',name='Confirmar importação').click();expect(panel.get_by_role('button',name='Confirmar importação')).to_have_count(0)
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click();hist=q.locator('[data-session-id]').first;expect(hist).to_contain_text(work);hist.locator(':scope > summary').click();assert safe()=={'marker':0,'nodes':0}
  with q.expect_popup() as pop:hist.get_by_role('button',name='PDF da sessão executada').click()
  page=pop.value;page.wait_for_load_state();assert name in page.locator('body').inner_text() and work in page.locator('body').inner_text();assert page.evaluate('()=>document.querySelectorAll("svg[onload],img[onerror]").length')==0;page.close()
  note('SEC-01',{'nameLiteral':True,'notesLiteral':True,'customLiteral':True,'importLiteral':True,'pdfLiteral':True,'executed':False,'injectedNodes':0})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

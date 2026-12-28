"""Modelo não associado e vínculo explícito por cópia; nunca mascarar ficha órfã como aluno."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def rows():return q.evaluate('async()=>await __EG_PRO__.getAll("prescriptions")')
 try:
  q.goto(app.as_uri()+'#/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Vínculo QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  q.goto(app.as_uri()+'#/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-stu').select_option('');expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Modelo sem aluno QA');q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salvo sem aluno vinculado'))).to_be_visible()
  model=rows()[0];assert model['studentId']=='sem_aluno';q.reload();expect(q.locator('#eg-presc-name')).to_have_value('Modelo sem aluno QA');banner=q.get_by_text(re.compile('Modo modelo sem aluno vinculado')).count()>0
  q.locator('#eg-presc-name').fill('Cópia vinculada QA');q.locator('#eg-presc-stu').select_option(sid);q.get_by_role('button',name='Vincular esta ficha ao aluno').click();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  rr=rows();linked=next(x for x in rr if x['studentId']==sid);original=next(x for x in rr if x['id']==model['id']);assert original==model
  r['steps'].append({'step':'FIC-18','observed':{'modelStudentId':model['studentId'],'reloadBanner':banner,'linkedStudentId':linked['studentId'],'expectedStudentId':sid,'idsDistinct':linked['id']!=model['id'],'originalPreserved':True,'count':len(rr)}});print(r['steps'],flush=True)
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

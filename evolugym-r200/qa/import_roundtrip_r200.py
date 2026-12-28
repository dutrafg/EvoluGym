"""Exportação individual real, reimportação como cópia, lb → kg e cardio separados."""
import argparse,json,hashlib,datetime,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
stamp=int(datetime.datetime.fromisoformat('2026-12-19T18:00:00-03:00').timestamp()*1000)
fixture=out/'OpenGym-lb-cardio.json';fixture.write_text(json.dumps({'unit':'lb','routines':[],'workouts':[{'id':'lb-cardio','name':'QA unidades mistas','d':'2026-12-19','start':stamp,'end':stamp+1800000,'entries':[{'id':'0025','sets':[{'w':100,'r':10,'done':True}]},{'id':'0685','sets':[{'min':10,'distanceKm':1.5,'done':True}]}]}]}))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},accept_downloads=True);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def rows():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup()).legacy.rows')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Unidades QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Visão geral',exact=True).click();q.get_by_role('tab',name='Dados pessoais',exact=True).click();q.get_by_role('button',name='Abrir ferramentas legadas').click()
  panel=q.locator('details').filter(has_text='Importar histórico (CSV ou JSON)').last;panel.locator('summary').click();panel.locator('input[type=file]').set_input_files(str(fixture));expect(panel.get_by_role('button',name='Confirmar importação')).to_be_visible();panel.get_by_role('button',name='Confirmar importação').click();expect(panel.get_by_role('button',name='Confirmar importação')).to_have_count(0)
  orig=rows()[0];w=orig['training']['state']['workouts'][0];assert abs(w['entries'][0]['sets'][0]['w']-45.359)<.001;assert w['entries'][1]['sets'][0]['min']==10 and w['entries'][1]['sets'][0]['distanceKm']==1.5
  backup=q.locator('details').filter(has_text='Backup individual').last;backup.locator('summary').click()
  with q.expect_download() as download:backup.get_by_role('button',name='Exportar backup').click()
  exported=out/'backup-individual.json';download.value.save_as(str(exported));assert exported.stat().st_size>100
  route('/settings');q.reload();q.get_by_role('button',name=re.compile('Dados e backup')).click();restore=q.get_by_role('heading',name='Restaurar backup individual de aluno').locator('..');restore.locator('input[type=file]').set_input_files(str(exported));restore.get_by_role('button',name='Restaurar como cópia').click();expect(q.get_by_text(re.compile('Backup individual restaurado como novo aluno'))).to_be_visible(timeout=15000)
  data=rows();assert len(data)==2;new=next(x for x in data if x['student']['id']!=sid);assert next(x for x in data if x['student']['id']==sid)==orig
  copy=new['training']['state']['workouts'][0];assert copy['entries']==w['entries'] and copy['d']==w['d'] and copy['vol']==w['vol'];assert new['training']['state']['studentId']==new['student']['id']
  for student_id in [sid,new['student']['id']]:
   route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(student_id);val=q.locator('[data-eg-real-volume]');expect(val).to_be_visible();assert abs(float(val.get_attribute('data-eg-real-volume'))-453.59)<.02
   cardio=q.locator('.eg-kpi-card').filter(has_text='Cardio executado');expect(cardio).to_contain_text('10 min');expect(cardio).to_contain_text('1,5')
  note('IMP-06',{'exportedRealFile':True,'newStudentId':new['student']['id'],'originalStudentId':sid,'originalUnchanged':True,'sameEntries':True,'weightKg':w['entries'][0]['sets'][0]['w'],'volumeKg':w['vol'],'cardioMinutes':10,'cardioKm':1.5,'bothReportsVerified':True})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

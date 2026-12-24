from ui_r210 import open_catalog,presc_action
"""Regressão de relatórios reais por interface, restaurando backup nativo do cenário 30d."""
import argparse, hashlib, json, re, subprocess
from pathlib import Path
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();backup=Path(a.backup).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
fixture=json.loads(backup.read_text());sessions=fixture['stores']['sessions'];sid=sessions[0]['studentId'];presc=next(v for v in fixture['stores']['prescriptions'] if v['studentId']==sid)
result={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'backupSha256':hashlib.sha256(backup.read_bytes()).hexdigest(),'provenance':'R199, 26 sessões registradas via UI real com calendário simulado, restauradas pela interface R200','steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 q=b.new_page(viewport={'width':1360,'height':900},accept_downloads=True)
 q.clock.set_fixed_time(datetime(2026,12,23,12,tzinfo=timezone.utc))
 q.on('pageerror',lambda e:result['errors'].append(str(e)));q.on('console',lambda m:result['errors'].append(m.text) if m.type=='error' else None)
 def note(n,v): result['steps'].append({'step':n,'observed':v});print(n,v,flush=True)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def pdf(button,filename,valid):
  with q.expect_popup() as po:button.click()
  page=po.value;page.wait_for_load_state();expect(page.get_by_role('button',name=re.compile('Imprimir|Salvar PDF')).first).to_be_visible()
  text=page.locator('body').inner_text();file=out/(filename+'.pdf');page.pdf(path=str(file),format='A4',print_background=True)
  assert file.read_bytes()[:5]==b'%PDF-'
  pdftext=subprocess.check_output(['pdftotext','-layout',str(file),'-'],text=True)
  pageinfo=subprocess.check_output(['pdfinfo',str(file)],text=True);pages=int(re.search(r'Pages:\s+(\d+)',pageinfo).group(1))
  assert all(v.strip() for v in pdftext.split('\f')[:-1]),'página sem texto'
  assert '0.1-R230' in pdftext,text[-250:]
  observation=valid(text,pdftext,page)
  note(filename,{'pages':pages,'sha256':hashlib.sha256(file.read_bytes()).hexdigest(),**observation})
  (out/(filename+'.txt')).write_text(pdftext);page.close()
 def restore():
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click()
  q.locator('input[type=file][accept*="json"]').first.set_input_files(str(backup));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible()
  q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  note('backup restaurado',len(sessions))
 def ficha_check(t,pt,page):
  rows=page.locator('table tbody tr')
  exs=[e for d in presc['days'] for e in d['exercises']];assert len(exs)==rows.count()==21
  for idx,ex in enumerate(exs):
   row=rows.nth(idx).inner_text()
   labels={'tradicional':'Tradicional','piramide_cresc':'Pirâmide crescente','piramide_decresc':'Pirâmide decrescente','drop_set':'Drop set','rest_pause':'Rest-pause','cluster':'Cluster','bi_set':'Bi-set','tri_set':'Tri-set','superset':'Superset','circuito':'Circuito','isometria':'Isometria'}
   assert ex['name'] in row and labels[ex['method']] in row,(ex['method'],row)
   for i,st in enumerate(ex['sets'],1):
    assert f'S{i} ({st["type"]})' in row and f'{st["reps"]} ×' in row and f'Descanso {st["rest"]} s' in row and f'RIR {st["rir"]}' in row and f'RPE {ex["rpe"]}' in row and st['cadence'] in row,(ex['name'],row)
    assert str(st['weightKg'])+' kg' in row,(st,row)
  assert all(d['name'] in pt for d in presc['days']);assert pt.count('Descanso 90 s')==63
  return {'exercises':21,'sets':63,'restOccurrences':63,'allSeriesMetadata':True,'allDivisionNames':True}
 def session_check(t,pt,page,ss):
  assert str(ss['totalSetsDone'])+' ' in t and ss['dayLabel'] in t and ss['prescriptionName'] in t
  assert f'{ss["totalVolumeKg"]:,.0f}'.replace(',','.') in t or str(ss['totalVolumeKg']) in t
  rows=page.locator('table tbody tr');assert rows.count()==7
  for i,ex in enumerate(ss['exercises']):
   row=rows.nth(i).inner_text()
   assert ex['executedName'] in row
   for st in ex['sets']:
    assert f'{st["reps"]} ×' in row and f'Descanso {st["rest"]} s' in row
  return {'id':ss['id'],'series':21,'exercises':7,'volumeKg':ss['totalVolumeKg'],'date':ss['date']}
 try:
  restore()
  route('/prescricao?student='+sid+'&prescriptionId='+presc['id']);expect(q.locator('#eg-presc-name')).to_have_value(presc['name'])
  pdf(presc_action(q,"PDF A4"),'ficha',ficha_check)
  route('/alunos/'+sid)
  q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Treinos',exact=True).click()
  q.get_by_label('Subseções de Treinos').get_by_role('tab',name=re.compile('Fichas')).click()
  pdf(q.get_by_role('button',name='PDF da ficha',exact=True),'ficha-perfil',ficha_check)
  q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click()
  q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click()
  sec=q.locator('[data-eg-pro-history=true]');expect(sec.locator('[data-session-id]')).to_have_count(20)
  detail=sec.locator('[data-session-id]').first;session_id=detail.get_attribute('data-session-id');ss=next(v for v in sessions if v['id']==session_id)
  detail.locator(':scope > summary').click();expect(detail.get_by_text(ss['exercises'][0]['executedName'],exact=True)).to_be_visible();assert str(ss['totalSetsDone'])+' séries' in detail.inner_text()
  pdf(detail.get_by_role('button',name='PDF da sessão executada'),'sessao',lambda t,pt,page:session_check(t,pt,page,ss))
  q.screenshot(path=str(out/'historico.png'))
  q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Mais',exact=True).click()
  q.get_by_label('Subseções de Mais').get_by_role('tab',name='Relatórios PDF',exact=True).click()
  pdf(q.get_by_role('button',name='Gerar PDF de Evolução (A4)'), 'evolucao-perfil',lambda t,pt,page: {'volume':158550,'student':'Gabriel QA'} if '158.550 kg' in pt and 'Gabriel QA' in pt else (_ for _ in ()).throw(AssertionError(pt[:400])))
  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);q.get_by_label('Período de análise').select_option('90')
  exvol=sum(v['totalVolumeKg'] for v in sessions);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(exvol)))
  pdf(q.get_by_role('button',name='PDF Evolução',exact=True),'evolucao-90d',lambda t,pt,page: {'volume':exvol} if f'{exvol:,.0f}'.replace(',','.') in pt else (_ for _ in ()).throw(AssertionError(pt[:400])))
  def muscle_check(t,pt,page):
   oracle={}
   for d in presc['days']:
    for e in d['exercises']:
     oracle[e['muscle']]=oracle.get(e['muscle'],0)+sum(st['type']=='trabalho' for st in e['sets'])
   rows=page.locator('table tbody tr')
   observed={row.locator('td').nth(0).inner_text():int(row.locator('td').nth(1).inner_text()) for row in rows.all()}
   assert observed==oracle,(observed,oracle)
   return {'muscleSeries':observed}
  pdf(q.get_by_role('button',name='PDF Muscular',exact=True),'muscular',muscle_check)
 except Exception as e:
  result['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:
  result['url']=q.url;result['body']=q.locator('body').inner_text()[:3000];b.close()
(out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));raise SystemExit(2 if result.get('failure') or result['errors'] else 0)

from ui_r210 import open_catalog,presc_action
"""Tipos de séries, oráculo de resumo força/cardio e execução, duplo save/rollback."""
import argparse,hashlib,json,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1440,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def inp(row,n):return row.locator('td').nth(n).locator('input')
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Tipos QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Tipos e resumo QA')
  tbl=q.locator('table.eg-table').first;article=tbl.locator('../..')
  while tbl.locator('tbody tr').count()<7:article.get_by_role('button',name='+ Adicionar série').click()
  types=['aquecimento','preparatoria','trabalho','topset','backoff','complementar','falha']
  for i,t in enumerate(types):
   row=tbl.locator('tbody tr').nth(i);row.locator('select').first.select_option(t);inp(row,2).fill('10');inp(row,3).fill('10');inp(row,6).fill('0');row.get_by_placeholder('3-1-1-0').fill('2-0-3-0')
  pk=open_catalog(q,"prescricao");pk.locator('select').first.select_option('Cardiovascular');item=pk.locator('[data-catalog-id]').first;name=item.locator('strong').inner_text();item.get_by_role('button',name='Adicionar '+name,exact=True).click()
  cardio=q.locator('table.eg-table').nth(1);expect(cardio.locator('tbody tr')).to_have_count(3)
  for row in cardio.locator('tbody tr').all():
   inp(row,2).fill('0.5');inp(row,3).fill('60');inp(row,4).fill('10');inp(row,5).fill('0')
  summary=q.get_by_role('heading',name='Resumo e validação').locator('..');text=summary.inner_text()
  q.get_by_role('button',name='Salvar ficha',exact=True).evaluate('(el)=>{el.click();el.click()}');expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  rows=db('prescriptions');assert len(rows)==1;doc=rows[0];expected={'force':500,'cardioKm':1.5,'cardioMin':3,'durationMin':9,'workingSets':8,'allSets':10}
  note('FIC-21',{'summary':text,'expected':expected,'types':[x['type'] for x in doc['days'][0]['exercises'][0]['sets']],'uiForce':'500 kg' in text,'uiCardio':'1,5' in text,'uiTime':'~9 min' in text,'uiCount':'8 / 10' in text})
  note('FIC-05 cardio duração',{'sets':doc['days'][0]['exercises'][1]['sets'],'durationAll':all(x['durationSec']==60 and x['distanceKm']==.5 for x in doc['days'][0]['exercises'][1]['sets'])})
  # Fail during actual save: guard and transaction preserve previous persisted revision.
  q.locator('#eg-presc-name').fill('Falha ficha QA')
  q.evaluate('()=>{const p=IDBObjectStore.prototype,orig=p.put;p.put=function(...a){if(this.name==="prescriptions"){p.put=orig;throw new DOMException("QA falta quota","QuotaExceededError")}return orig.apply(this,a)}}')
  q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('Ficha não salva; seus dados anteriores estão preservados'))).to_be_visible(timeout=15000);assert db('prescriptions')==rows
  q.get_by_role('button',name='← Cancelar / Voltar',exact=True).click();q.get_by_role('button',name='Descartar e sair').click();expect(q.get_by_role('link',name='Abrir no Construtor 3.0')).to_be_visible()
  note('FIC-19',{'doubleClickOne':len(rows)==1,'failurePreserved':db('prescriptions')==rows,'version':doc['version']})
  route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card')).to_have_count(7)
  for c in q.locator('.eg-focus-set-card').all():
   c.get_by_role('button',name='Concluir série').click()
  # Auto-advance may be triggered at final series, then three cardio sets.
  expect(q.locator('.eg-focus-set-card')).to_have_count(3)
  for c in q.locator('.eg-focus-set-card').all():c.get_by_role('button',name='Concluir série').click()
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();record=db('sessions')[0]
  route('/evolucao?student='+sid);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','500')
  note('FIC-06',{'typesPrescribed':types,'typesExecuted':[x['type'] for x in record['exercises'][0]['sets']],'actualVolume':record['totalVolumeKg'],'actualSets':record['totalSetsDone'],'actualWorkingSets':record['totalWorkingSets'],'evolutionForce':int(q.locator('[data-eg-real-volume]').get_attribute('data-eg-real-volume')),'cardio':record['totalCardioDistanceKm']})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

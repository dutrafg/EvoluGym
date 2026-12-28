from ui_r210 import open_catalog,presc_action
"""Assistência, peso corporal e isometria por catálogo e UI; oráculo externo de volume."""
import argparse,hashlib,json,re,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1360,'height':900})
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(s):return q.evaluate('async s=>await __EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def choose(name):
  q.get_by_role('button',name='Ver lista',exact=True).click()
  item=q.get_by_text(re.compile(r'^\d+\. '+re.escape(name)+'$')).locator('../..')
  item.get_by_role('button',name='Focar',exact=True).click()
  expect(q.get_by_text(re.compile('Exercício .*: '+re.escape(name)+'$'))).to_be_visible()
  return q.locator('.eg-focus-set-card').first
 def finish(card):card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Semântica QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Semântica QA')
  picker=open_catalog(q,"prescricao")
  names=[('0017','Barra fixa assistida'),('0662','Flexão de braços'),('0463','Prancha frontal')]
  for cid,name in names:
   search=picker.locator('input[type=search],#eg-cat-search').first;search.fill(name)
   row=picker.locator('[data-catalog-id="'+cid+'"]');expect(row).to_be_visible();row.get_by_role('button',name='Adicionar '+name,exact=True).click()
  q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  prescription=db('prescriptions')[0];exs={e['catalogId']:e for e in prescription['days'][0]['exercises'] if e.get('catalogId')}
  assert exs['0017']['assisted'] and exs['0662']['bodyweight'] and exs['0463']['isometric'] and exs['0463']['sets'][0]['durationSec']==30
  note('catálogo e prescrição',{'assisted':exs['0017']['assisted'],'bodyweight':exs['0662']['bodyweight'],'isometric':exs['0463']['isometric'],'duration':exs['0463']['sets'][0]['durationSec'],'bodyweightInitialAdditionalKg':exs['0662']['sets'][0]['weightKg']})
  for i,assist in enumerate([40,30]):
   route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card').first).to_be_visible()
   card=choose('Barra fixa assistida');card.get_by_label('Assistência (kg)').fill(str(assist));card.get_by_label('Reps').fill('10');finish(card)
   card=choose('Flexão de braços');card.get_by_label('Carga adicional (kg)').fill(str(5*i));card.get_by_label('Reps').fill('10');finish(card)
   card=choose('Prancha frontal');card.get_by_label('Duração isométrica (s)').fill('0');card.get_by_role('button',name='Concluir série').click();expect(q.get_by_role('status').filter(has_text='Duração isométrica (s) fora dos limites')).to_be_visible()
   card.get_by_label('Duração isométrica (s)').fill(str(30+10*i));card.get_by_label('Carga adicional (kg)').fill('0');finish(card)
   q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  sessions=db('sessions');assert len(sessions)==2
  assert sorted(s['totalVolumeKg'] for s in sessions)==[0,50]
  for ss in sessions:
   assert ss['totalVolumeKg'] in [0,50] and ss['totalCardioDurationSec']==0 and ss['totalSetsDone']==3
   exe={e['catalogId']:e for e in ss['exercises'] if e.get('catalogId')}
   assert exe['0017']['sets'][0]['volumeKg']==0 and exe['0662']['sets'][0]['volumeKg']==ss['totalVolumeKg'] and exe['0463']['sets'][0]['volumeKg']==0
  note('volume real por tipo',{'volumes':[s['totalVolumeKg'] for s in sessions],'cardioDurations':[s['totalCardioDurationSec'] for s in sessions],'isometricTimes':[next(e for e in s['exercises'] if e.get('catalogId')=='0463')['sets'][0]['durationSec'] for s in sessions]})
  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','50')
  metrics=q.evaluate('async()=>__egR160Api.computeEvolutionMetrics(await __EG_PRO__.getAll("sessions"))')
  ass=next(x for x in metrics['exercises'] if x['id']=='0017');iso=next(x for x in metrics['exercises'] if x['id']=='0463');bw=next(x for x in metrics['exercises'] if x['id']=='0662')
  note('ordem cronológica observada',{'sessions':[{k:ss.get(k) for k in ['id','date','startedAt','finishedAt']} for ss in sessions],'assistanceFirstLast':[ass['firstWeightKg'],ass['lastWeightKg']],'isometricFirstLast':[iso['firstDurationSec'],iso['lastDurationSec']],'bodyweightFirstLast':[bw['firstWeightKg'],bw['lastWeightKg']]})
  assert ass['firstWeightKg']==40 and ass['lastWeightKg']==30 and ass['deltaKg']==10 and ass['deltaPct']==25 and ass['best1RMKg']==0
  assert iso['firstDurationSec']==30 and iso['lastDurationSec']==40 and iso['best1RMKg']==0 and bw['best1RMKg']==0 and bw['firstWeightKg']==0 and bw['lastWeightKg']==5 and bw['deltaPct'] is None
  reversed_metrics=q.evaluate('async()=>__egR160Api.computeEvolutionMetrics((await __EG_PRO__.getAll("sessions")).reverse())')
  assert reversed_metrics==metrics,"Métricas devem ser invariantes à ordem de entrada dos mesmos snapshots datados."
  note('ordem invertida independente',{'sameMetrics':reversed_metrics==metrics,'sameCivilDay':sessions[0]['date']==sessions[1]['date']})
  note('oráculo evolução',{'total':metrics['totalStrengthVolKg'],'assistanceReductionPct':ass['deltaPct'],'estimated1RM':[ass['best1RMKg'],iso['best1RMKg'],bw['best1RMKg']],'isometricFirstLast':[iso['firstDurationSec'],iso['lastDurationSec']],'bodyweightFirstLast':[bw['firstWeightKg'],bw['lastWeightKg']],'bodyweightPct':bw['deltaPct']})
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click();d=q.locator('[data-session-id]').first;d.locator(':scope > summary').click()
  expect(d).to_contain_text('assistência');expect(d).to_contain_text('isometria');expect(d).to_contain_text('carga adicional')
  with q.expect_popup() as pop:d.get_by_role('button',name='PDF da sessão executada').click()
  page=pop.value;page.wait_for_load_state();txt=page.locator('body').inner_text();assert 'assistência' in txt and 'Isometria' in txt and 'carga adicional' in txt
  page.pdf(path=str(out/'sessao.pdf'),format='A4',print_background=True);page.close()
  extracted=subprocess.check_output(['pdftotext',str(out/'sessao.pdf'),'-'],text=True);assert 'assistência' in extracted and 'Isometria' in extracted
  note('histórico e PDF',{'actualReport':True,'labels':['assistência','Isometria','carga adicional']})
 except Exception as e:r['failure']=repr(e);print(repr(e),flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

from ui_r210 import open_catalog,presc_action
"""Métodos avançados por UI: rodadas, descanso, segmentos reais, recuperação, métricas e PDF."""
import argparse,json,hashlib,re,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def draft():return q.evaluate("()=>JSON.parse(localStorage.getItem('eg_pro_active_session_v2'))")
 def rows(store):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',store)
 def focus(i):expect(q.get_by_text(re.compile('Exercício '+str(i+1)+'/12:'))).to_be_visible()
 groups=[('biset','BI',2),('triset','TRI',3),('superset','SUP',2),('circuito','CIR',3)]
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Métodos reais QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Grupos + segmentos QA');q.get_by_role('button',name='Remover',exact=True).click()
  pk=open_catalog(q,"prescricao");pk.locator('select').first.select_option('Peitoral');items=pk.locator('[data-catalog-id]');expect(items.first).to_be_visible()
  selected=items.evaluate_all('(xs)=>xs.slice(0,12).map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
  assert len(selected)==12,selected
  for x in selected:pk.locator('[data-catalog-id="'+x['id']+'"]').get_by_role('button',name='Adicionar '+x['name'],exact=True).click()
  specs=[]
  for method,gid,num in groups:specs.extend([(method,gid,num)]*num)
  specs.extend([('cluster','',1),('restpause','',1)])
  for i,(method,gid,num) in enumerate(specs):
   table=q.locator('table.eg-table').nth(i);article=table.locator('../..');article.get_by_text('Método',exact=True).locator('..').locator('select').select_option(method)
   if gid:
    article.get_by_label('Grupo do método').fill(gid);article.get_by_label('Intervalo entre exercícios (s)').fill('0' if gid=='BI' else '5')
   else:
    article.get_by_label('Repetições por segmento').fill('5+3+2');article.get_by_label('Intervalo intra-série (s)').fill('15' if method=='cluster' else '20')
   n=2 if gid else 1
   while table.locator('tbody tr').count()>n:table.get_by_role('button',name='Remover série').last.click()
   for row in table.locator('tbody tr').all():
    # O cenário verifica exclusivamente séries efetivas, sem depender da recomendação preparatória variável do catálogo.
    row.get_by_label('Tipo da série').select_option('trabalho')
    row.locator('td').nth(2).locator('input').fill('10');row.locator('td').nth(3).locator('input').first.fill('20');row.locator('td').nth(6).locator('input').first.fill('90')
  # Negative control: group size invalid prevents save. Restore exact grouping.
  a0=q.locator('table.eg-table').nth(0).locator('../..');a0.get_by_label('Grupo do método').fill('ERR')
  save=q.get_by_role('button',name='Salvar ficha',exact=True)
  assert save.is_disabled() or q.get_by_text(re.compile('Grupo ERR: exercícios contíguos')).count()>0;assert not rows('prescriptions')
  a0.get_by_label('Grupo do método').fill('BI');expect(save).to_be_enabled();save.click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  doc=rows('prescriptions')[0];exs=doc['days'][0]['exercises'];assert [x['method'] for x in exs]==[x[0] for x in specs];assert [x.get('groupId','') for x in exs]==[x[1] for x in specs];assert len(exs)==12;assert all(z['type']=='trabalho' for x in exs for z in x['sets'])
  q.reload();expect(q.locator('table.eg-table')).to_have_count(12);expect(q.locator('table.eg-table').nth(0).locator('../..').get_by_label('Grupo do método')).to_have_value('BI')
  note('prescrição agrupada',{'groups':[x.get('groupId') for x in exs[:10]],'negativeRejected':True,'reloadPersisted':True,'intra':[{k:x[k] for k in ['segmentPlan','segmentRestSec']} for x in exs[-2:]]})
  route('/aluno/'+sid);focus(0)
  # Attempt round 2 prematurely, then execute ordered rounds for all four groups.
  q.locator('.eg-focus-set-card').nth(1).get_by_role('button',name='Concluir série').click();expect(q.get_by_text(re.compile('Siga a ordem do grupo'))).to_be_visible();expect(q.locator('.eg-focus-set-card').nth(1).get_by_role('button',name='Concluir série')).to_be_visible()
  sequence=[];offset=0
  for method,gid,num in groups:
   for round_ in range(2):
    for member in range(num):
     i=offset+member;focus(i);card=q.locator('.eg-focus-set-card').nth(round_)
     card.get_by_role('button',name='Concluir série').click()
     successor=offset+member+1 if member<num-1 else offset if round_==0 else offset+num
     focus(successor)
     state=draft();expected_rest=(0 if gid=='BI' else 5) if member<num-1 else 90
     assert state['completedSets'][f"0::{exs[i]['id']}_{round_}"] and state['restRemaining']==expected_rest,(method,i,round_,state['restRemaining'])
     sequence.append({'group':gid,'member':member+1,'round':round_+1,'rest':state['restRemaining'],'next':successor+1})
   offset+=num
  note('TRE-08 grupos',{'sequence':sequence,'outOfOrderBlocked':True,'totalGroupSets':len(sequence)})
  # Cluster: partial, reload, undo/discard, then actual segments. Rest-pause records 9 actual reps, not planned 10.
  focus(10);card=q.locator('.eg-focus-set-card').first;card.get_by_label('Reps do segmento').fill('5');card.get_by_role('button',name='Registrar segmento').click();expect(card.get_by_text('Segmentos registrados: 1/3')).to_be_visible();assert draft()['restRemaining']==15
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('Há segmentos parciais'))).to_be_visible()
  q.reload();focus(10);card=q.locator('.eg-focus-set-card').first;expect(card.get_by_text('Segmentos registrados: 1/3')).to_be_visible()
  card.get_by_label('Reps do segmento').fill('3');card.get_by_role('button',name='Registrar segmento').click();expect(card.get_by_text('Segmentos registrados: 2/3')).to_be_visible()
  q.get_by_role('button',name='Desfazer',exact=True).click();expect(card.get_by_text('Segmentos registrados: 1/3')).to_be_visible()
  for n in [3,2]:
   card.get_by_label('Reps do segmento').fill(str(n));card.get_by_role('button',name='Registrar segmento').click()
  focus(11);card=q.locator('.eg-focus-set-card').first
  for i,n in enumerate([6,2,1]):
   card.get_by_label('Reps do segmento').fill(str(n));card.get_by_role('button',name='Registrar segmento').click()
   if i<2:expect(card.get_by_text(f'Segmentos registrados: {i+1}/3')).to_be_visible();assert draft()['restRemaining']==20
  expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  ss=rows('sessions')[0];snap=ss['exercises'];assert ss['totalSetsDone']==22 and ss['totalWorkingSets']==22 and ss['totalVolumeKg']==4380,ss
  assert [z['sets'][0]['segmentReps'] for z in snap[-2:]]==[[5,3,2],[6,2,1]]
  assert [z['sets'][0]['reps'] for z in snap[-2:]]==['10','9']
  for i,x in enumerate(snap[:10]):
   assert all(z['groupRound']==j+1 and z['groupId']==specs[i][1] and z['done'] for j,z in enumerate(x['sets']))
  assert rows('prescriptions')[0]==doc
  note('MA017 execução',{'series':ss['totalSetsDone'],'working':ss['totalWorkingSets'],'volume':ss['totalVolumeKg'],'segments':[z['sets'][0]['segmentReps'] for z in snap[-2:]],'actualReps':[z['sets'][0]['reps'] for z in snap[-2:]],'partialBlocked':True,'reloadPartial':True,'undoPartial':True,'prescriptionUnchanged':True})
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click();d=q.locator('[data-session-id]').first;d.locator(':scope > summary').click();expect(d).to_contain_text('Grupo BI');expect(d).to_contain_text('Segmentos 6+2+1')
  with q.expect_popup() as pop:d.get_by_role('button',name='PDF da sessão executada').click()
  page=pop.value;page.wait_for_load_state();assert 'Grupo BI' in page.locator('body').inner_text() and 'Segmentos 6+2+1' in page.locator('body').inner_text();page.pdf(path=str(out/'metodos.pdf'),format='A4',print_background=True);page.close()
  text=' '.join(subprocess.check_output(['pdftotext','-layout',str(out/'metodos.pdf'),'-'],text=True).split());assert 'Grupo BI' in text and '6+2+1' in text,text;note('FIC-07 relatório',{'nativePdf':True,'group':True,'segments':True})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

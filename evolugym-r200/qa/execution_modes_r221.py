from ui_r210 import create_student
"""Cenário integrado incremental por interface, sem popular bancos por APIs."""
import argparse, hashlib, json, re, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
result={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 q=b.new_context(viewport={'width':1360,'height':900},accept_downloads=True).new_page()
 q.on('pageerror',lambda e:result['errors'].append(str(e)));q.on('console',lambda m:result['errors'].append(m.text) if m.type=='error' else None)
 def route(s):
  q.goto(app.as_uri()+'#'+s);q.wait_for_selector('.eg-pro-app')
 def db(store):
  return q.evaluate('async (store)=>await new Promise((ok,ng)=>{let r=indexedDB.open("EvoluGymProV2");r.onsuccess=()=>{let d=r.result;let t=d.transaction(store).objectStore(store).getAll();t.onsuccess=()=>{ok(t.result);d.close()};t.onerror=ng};r.onerror=ng})',store)
 def note(step,observed):
  result['steps'].append({'step':step,'observed':observed});print(step,observed,flush=True)
 def field(label):
  return q.get_by_text(label,exact=True).locator('..').locator('input')
 try:
  route('/personal-local')
  for name in ['Gabriel QA','Gabriel QA','Ângela QA']:
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);q.locator('#eg-new-stu-goal').fill('Hipertrofia');create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.locator('tbody tr')).to_have_count(3)
  ids=[row.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1] for row in q.locator('tbody tr').filter(has_text='Gabriel QA').all()];assert len(set(ids))==2;note('IDs homônimos',ids)
  route('/alunos/'+ids[0]);expect(q.get_by_role('heading',name='Gabriel QA')).to_be_visible();q.get_by_text('Experiência',exact=True).locator('..').locator('select').select_option('iniciante');field('Frequência planejada (x/sem)').fill('6');q.get_by_role('button',name='Salvar contexto do aluno').click();expect(q.get_by_text('Metadados do perfil salvos com segurança.')).to_be_visible()
  route('/programas');expect(q.get_by_role('heading',name='Divisão ABC Clássica')).to_be_visible()
  # Duplicação de modelo, edição de uma cópia de QA.
  q.get_by_role('button',name='Duplicar',exact=True).first.click();expect(q.get_by_role('heading',name='Divisão ABC Clássica (cópia)')).to_be_visible()
  card=q.get_by_role('heading',name='Divisão ABC Clássica (cópia)').locator('..').locator('..')
  card.get_by_role('button',name='Editar',exact=True).click();expect(q.get_by_role('heading',name=re.compile('Editar programa:'))).to_be_visible()
  field('Nome do programa').fill('Gabriel ABC QA')
  field('Frequência semanal').fill('6')
  # Modelos podem ter dias sem exercícios: selecionar sete entradas distintas por dia, via catálogo público.
  expected_ids=[]
  for i,group in enumerate(['Peitoral','Costas','Cardiovascular']):
   # Dia existente do modelo ABC, por ordem.
   days=q.get_by_role('button',name=re.compile(r'\(\d+\)$')).filter(has_not_text=re.compile('Biblioteca|Ciclos'))
   # Usar texto dos botões no editor, excluindo demais botões.
   editor=q.get_by_role('heading',name=re.compile('Editar programa:')).locator('..').locator('..').locator('..')
   daybuttons=editor.get_by_role('button',name=re.compile(r'Treino.*\(\d+\)'))
   if daybuttons.count()<3:
    note('editor buttons',editor.get_by_role('button').all_text_contents());raise AssertionError('dias ABC não localizados')
   daybuttons.nth(i).click()
   picker=q.locator('[data-eg-catalog-picker="programas"]')
   picker.locator('select').first.select_option(group)
   items=picker.locator('[data-catalog-id]');expect(items.first).to_be_visible()
   choice=items.evaluate_all('(els)=>els.map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
   if i==1:
    cat0={x['id']:x for x in q.evaluate('()=>egProCatalogService.getAll()')}
    choice=[x for x in choice if not any(cat0[x['id']].get(k) for k in ['bodyweight','assisted','isometric','unilateral'])][:3]
   else: choice=choice[:3]
   assert len(choice)==3,choice
   for x in choice:picker.locator('[data-catalog-id="'+x['id']+'"]').get_by_role('button',name='Adicionar '+x['name'],exact=True).click()
   expected_ids.append([x['id'] for x in choice]);note('seleção dia '+str(i),choice)
  q.get_by_role('button',name='Salvar programa').click();expect(q.get_by_role('heading',name='Gabriel ABC QA')).to_be_visible()
  prog=next(x for x in db('programs') if x['name']=='Gabriel ABC QA');actual=[[e['catalogId'] for e in d['exercises']] for d in prog['days']];assert actual==expected_ids,(actual,expected_ids);assert prog['frequency']==6;note('programa persisted',{'id':prog['id'],'counts':[len(x) for x in actual],'frequency':prog['frequency']})
  card=q.get_by_role('heading',name='Gabriel ABC QA').locator('..').locator('..')
  for sid in ids:
   card.get_by_role('button',name='Aplicar a aluno').click();q.locator('.eg-pro-drawer-backdrop select').select_option(sid);q.get_by_role('button',name='Confirmar aplicação individualizada').click();expect(q.locator('.eg-pro-drawer-backdrop')).to_have_count(0)
  prescs=db('prescriptions');assert len(prescs)==2 and set(x['studentId'] for x in prescs)==set(ids);assert len(set(x['id'] for x in prescs))==2;note('association persisted',[(x['id'],x['studentId'],[len(d['exercises']) for d in x['days']]) for x in prescs])
  # Ajuste individual da ficha, pelo editor da interface, mantendo a cópia de B intacta.
  target=next(x for x in prescs if x['studentId']==ids[0]);targetB=next(x for x in prescs if x['studentId']==ids[1])
  route('/prescricao?student='+ids[0]+'&prescriptionId='+target['id'])
  expect(q.locator('#eg-presc-name')).to_have_value(target['name'])
  q.get_by_label('Unilateral (E/D)').first.check()
  q.get_by_label('Tipo da série').first.select_option('trabalho')
  q.get_by_role('button',name='Salvar ficha',exact=True).click()
  expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  current=next(x for x in db('prescriptions') if x['id']==target['id']);assert current['days'][0]['exercises'][0]['unilateral']
  assert next(x for x in db('prescriptions') if x['id']==targetB['id'])==targetB
  route('/alunos/'+ids[0]);q.get_by_role('link',name='Iniciar atendimento').click()
  expect(q.get_by_text('Atendimento Presencial',exact=True)).to_be_visible()
  card=q.locator('.eg-focus-set-card').first
  card.get_by_label(re.compile('Carga esquerda')).fill('10');card.get_by_label(re.compile('Carga direita')).fill('12')
  card.get_by_label('Reps').fill('0');card.get_by_label('RIR').fill('3');card.get_by_label('RPE').fill('7')
  card.get_by_role('button',name='Concluir série').click();expect(q.get_by_role('status').filter(has_text='Repetições fora dos limites')).to_be_visible()
  assert card.get_by_role('button',name='Concluir série').is_visible()
  note('repetições inválidas rejeitadas',0)
  card.get_by_label('Reps').fill('12');card.get_by_label('RIR').fill('11')
  card.get_by_role('button',name='Concluir série').click();expect(q.get_by_role('status').filter(has_text='RIR fora dos limites')).to_be_visible()
  card.get_by_label('RIR').fill('3');card.get_by_label('RPE').fill('0')
  card.get_by_role('button',name='Concluir série').click();expect(q.get_by_role('status').filter(has_text='RPE fora dos limites')).to_be_visible()
  card.get_by_label('RPE').fill('7');note('RIR RPE inválidos rejeitados',{'rir':11,'rpe':0})
  card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  note('limites e registro RIR RPE',{'weightLeftKg':10,'weightRightKg':12,'reps':12,'rir':3,'rpe':7})
  q.get_by_role('button',name='Desfazer',exact=True).click();expect(card.get_by_role('button',name='Concluir série')).to_be_visible();note('desfazer série restaura pendente',True)
  card.get_by_role('button',name='Concluir série').click()
  q.get_by_label('Selecionar dia do treino').select_option('1')
  expect(q.get_by_text('Conclua ou cancele a sessão antes de trocar o dia.',exact=True)).to_be_visible()
  expect(q.get_by_label('Selecionar dia do treino')).to_have_value('0')
  q.get_by_role('button',name='Pausar sessão').click();expect(q.get_by_role('button',name='Retomar sessão')).to_be_visible()
  q.reload();expect(q.get_by_role('button',name='Retomar sessão')).to_be_visible()
  q.get_by_role('button',name='Retomar sessão').click()
  expect(q.locator('.eg-focus-set-card').first.get_by_label(re.compile('Carga esquerda'))).to_have_value('10')
  expect(q.locator('.eg-focus-set-card').first.get_by_label(re.compile('Carga direita'))).to_have_value('12')
  note('recarregamento e pausa',{'left':10,'right':12,'day':'0'})
  # Outra aba do mesmo aluno abre a revisão salva: aba antiga não pode sobrescrever.
  q2=q.context.new_page();q2.goto(q.url);expect(q2.locator('.eg-focus-set-card').first.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  q2.locator('.eg-focus-set-card').nth(1).get_by_label('Reps').fill('10')
  q.wait_for_timeout(300)
  q.locator('.eg-focus-set-card').nth(1).get_by_label('Reps').fill('8')
  expect(q.get_by_text('Outra aba alterou ou concluiu a sessão. Reabra para recuperar o estado atual.',exact=True)).to_be_visible()
  assert q2.locator('.eg-focus-set-card').nth(1).get_by_label('Reps').input_value()=='10'
  q2.get_by_role('button',name='Concluir sessão').click();expect(q2.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();expect(q2.get_by_text(re.compile('Séries: 1 · Volume: 264 kg'))).to_be_visible();note('resumo sessão executada',{'sets':1,'volumeKg':264})
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_role('status').filter(has_text=re.compile('Outra aba alterou ou concluiu|Registre ao menos uma série|já foi concluída'))).to_be_visible()
  sessions=db('sessions');assert len(sessions)==1,len(sessions)
  ss=sessions[0];st=ss['exercises'][0]['sets'][0]
  assert (st['weightLeftKg'],st['weightRightKg'],st['rir'],st['rpe'],st['reps'],st['volumeKg'])==(10,12,3,7,'12',264),st
  assert ss['totalVolumeKg']==264
  note('snapshot unilateral + multiaba',{'id':ss['id'],'volume':ss['totalVolumeKg'],'set':st,'sessions':len(sessions)})
  q2.close();q.reload()
  route('/alunos/'+ids[0]);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click()
  detail=q.locator('[data-session-id="'+ss['id']+'"]');detail.locator(':scope > summary').click()
  with q.expect_popup() as po:detail.get_by_role('button',name='PDF da sessão executada').click()
  pg=po.value;pg.wait_for_load_state();f=out/'unilateral.pdf';pg.pdf(path=str(f),format='A4',print_background=True);txt=subprocess.check_output(['pdftotext',str(f),'-'],text=True);pg.close();assert '264 kg' in txt and '10' in txt and '12' in txt and '0.1-R221' in txt,txt
  note('PDF unilateral',{'volumeKg':264,'left':10,'right':12,'native':True,'fileSha':hashlib.sha256(f.read_bytes()).hexdigest()})
  route('/aluno/'+ids[0]);expect(q.get_by_label('Selecionar dia do treino')).to_be_visible()
  q.get_by_label('Selecionar dia do treino').select_option('2')
  card=q.locator('.eg-focus-set-card').first
  card.get_by_label('Duração (s)').fill('1200');card.get_by_label(re.compile('Distância')).fill('2.5');card.get_by_label('RPE').fill('6')
  card.get_by_role('button',name='Concluir série').click();q.get_by_role('button',name='Concluir sessão').click()
  expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();sessions=db('sessions')
  cardio=next(x for x in sessions if x['dayIdx']==2)
  assert cardio['totalVolumeKg']==0 and cardio['totalCardioDurationSec']==1200 and cardio['totalCardioDistanceKm']==2.5,cardio
  note('snapshot cardiovascular',{'volume':cardio['totalVolumeKg'],'durationSec':cardio['totalCardioDurationSec'],'distanceKm':cardio['totalCardioDistanceKm']})
  q.get_by_label('Selecionar dia do treino').select_option('1')
  q.get_by_role('button',name='Substituir',exact=True).click()
  picker=q.locator('[data-eg-catalog-picker="treinamento"]')
  expect(picker).to_be_visible();picker.locator('select').first.select_option('Costas')
  # Oracle apenas para escolher substituto compatível; seleção e gravação continuam por UI.
  old=current['days'][1]['exercises'][0]
  choices=picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
  cat=q.evaluate('()=>egProCatalogService.getAll()')
  compatible=lambda x: all(bool(next(c for c in cat if c['id']==x['id']).get(k))==bool(old.get(k)) for k in ['unilateral','assisted','bodyweight','isometric'])
  incompatible=next((x for x in choices if x['id']!=old['catalogId'] and not compatible(x)),None)
  if incompatible:
   picker.locator('[data-catalog-id="'+incompatible['id']+'"]').get_by_role('button',name='Adicionar '+incompatible['name'],exact=True).click()
   expect(picker).to_be_visible();expect(q.get_by_role('status').filter(has_text=re.compile('mesma modalidade e lateralidade|mesma forma de registrar'))).to_be_visible()
   note('substituição incompatível rejeitada',incompatible['id'])
  selected=next(x for x in choices if x['id']!=old['catalogId'] and compatible(x))
  picker.locator('[data-catalog-id="'+selected['id']+'"]').get_by_role('button',name='Adicionar '+selected['name'],exact=True).click();expect(picker).to_have_count(0)
  card=q.locator('.eg-focus-set-card').first
  card.get_by_label('Reps').fill('9')
  if old.get('unilateral'):
   card.get_by_label(re.compile('Carga esquerda')).fill('11');card.get_by_label(re.compile('Carga direita')).fill('12')
  else: card.get_by_label(re.compile('Carga')).fill('33')
  card.get_by_role('button',name='Concluir série').click();q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  sessions=db('sessions');sub=next(x for x in sessions if x['dayIdx']==1)['exercises'][0]
  assert sub['executedCatalogId']==selected['id'] and sub['originalCatalogId']==old['catalogId'] and sub['executedName']==selected['name'],sub
  assert next(x for x in db('prescriptions') if x['id']==target['id'])==current
  note('substituição por catálogo preserva ficha',{'original':old['catalogId'],'executed':selected['id'],'name':selected['name']})
  q.get_by_label('Selecionar dia do treino').select_option('0')
  card=q.locator('.eg-focus-set-card').first;card.get_by_label('Reps').fill('12')
  q.get_by_role('button',name='Cancelar sessão').click();q.get_by_role('button',name='Confirmar cancelamento').click();expect(q.get_by_text('Rascunho de sessão descartado.',exact=True)).to_be_visible()
  assert len(db('sessions'))==3
  note('cancelamento não cria sessão',3)
  q.screenshot(path=str(out/'final.png'))
 except Exception as e:
  result['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
  q.screenshot(path=str(out/'failure.png'))
 finally:
  result['url']=q.url;result['body']=q.locator('body').inner_text()[:3500];b.close()
  (out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
raise SystemExit(2 if result.get('failure') or result['errors'] else 0)

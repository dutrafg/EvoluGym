from ui_r210 import open_catalog,presc_action
"""Execução presencial: dia B, troca bloqueada, modo lista/foco, histórico, cronômetros e rollback."""
import argparse,json,hashlib,re,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 q.clock.install()
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def rows(store):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',store)
 def draft():return q.evaluate("()=>JSON.parse(localStorage.getItem('eg_pro_active_session_v2'))")
 def add_student(name):
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();return q.locator('tbody tr').filter(has_text=name).get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
 def save():q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
 try:
  sid=add_student('Ferramentas QA A');other=add_student('Ferramentas QA B')
  route('/prescricao?student='+other);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();save();other_p=rows('prescriptions')[0]['id']
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Ficha ferramentas QA')
  pk=open_catalog(q,"prescricao");pk.locator('select').first.select_option('Peitoral');item=pk.locator('[data-catalog-id]').first;name=item.locator('strong').inner_text();item.get_by_role('button',name='Adicionar '+name,exact=True).click()
  q.get_by_role('button',name='Duplicar dia').click();q.get_by_role('button',name='Treino A (cópia)',exact=True).click();q.get_by_label('Nome do dia').fill('Treino B QA');save()
  doc=next(x for x in rows('prescriptions') if x['studentId']==sid);assert len(doc['days'])==2 and len(doc['days'][1]['exercises'])==2
  route('/treinos?student='+sid+'&prescriptionId='+doc['id']);expect(q.get_by_label('Selecionar ficha de prescrição')).to_have_value(doc['id'])
  q.get_by_label('Selecionar dia do treino').select_option('1');card=q.locator('.eg-focus-set-card').first;card.get_by_label('Reps').fill('12');card.get_by_label(re.compile('Carga')).fill('37')
  q.get_by_label('Selecionar dia do treino').select_option('0');expect(q.get_by_text('Conclua ou cancele a sessão antes de trocar o dia.',exact=True)).to_be_visible();expect(q.get_by_label('Selecionar dia do treino')).to_have_value('1')
  q.get_by_label('Selecionar ficha de prescrição').select_option(other_p);expect(q.get_by_text('Conclua ou cancele a sessão antes de trocar a ficha.',exact=True)).to_be_visible();expect(q.get_by_label('Selecionar ficha de prescrição')).to_have_value(doc['id'])
  note('TRE-02',{'firstDay':draft()['dayIdx'],'dayName':doc['days'][1]['name'],'activeDayPreserved':True,'activePrescriptionPreserved':draft()['prescId']==doc['id'],'otherPrescriptionRejected':True})
  # mark/unmark, undo and list/focus navigation; preserve edited load/reps
  card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  card.get_by_role('button',name=re.compile('Concluída')).click();expect(card.get_by_role('button',name='Concluir série')).to_be_visible()
  card.get_by_role('button',name='Concluir série').click();q.get_by_role('button',name='Desfazer',exact=True).click();expect(card.get_by_role('button',name='Concluir série')).to_be_visible();expect(card.get_by_label(re.compile('Carga'))).to_have_value('37');expect(card.get_by_label('Reps')).to_have_value('12')
  note('TRE-06',{'undo':True,'weightRetained':'37','repsRetained':'12','originalUnchanged':next(x for x in rows('prescriptions') if x['id']==doc['id'])==doc})
  q.get_by_role('button',name='Ver lista',exact=True).click();expect(q.get_by_role('button',name='Focar')).to_have_count(2);q.get_by_role('button',name='Focar').first.click()
  for c in q.locator('.eg-focus-set-card').all():c.get_by_role('button',name='Concluir série').click()
  expect(q.get_by_text(re.compile('Exercício 2/2:'))).to_be_visible();note('TRE-03',{'markUnmark':True,'focusList':True,'autoAdvance':True,'completedSets':sum(bool(x) for x in draft()['completedSets'].values())})
  # Test timer operations on active draft, clock-based oracle, including reload pause.
  q.clock.pause_at(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=1));timer=q.get_by_role('heading',name='Descanso',exact=True).locator('../..')
  timer.get_by_role('button',name='Reiniciar',exact=True).evaluate('(x)=>x.click()');timer.get_by_role('button',name='Iniciar',exact=True).evaluate('(x)=>x.click()');q.clock.fast_forward(15000);expect(timer.get_by_text('01:15',exact=True)).to_be_visible()
  timer.get_by_role('button',name='Pausar',exact=True).evaluate('(x)=>x.click()');timer.get_by_role('button',name='-15s',exact=True).evaluate('(x)=>x.click()');expect(timer.get_by_text('01:00',exact=True)).to_be_visible();timer.get_by_role('button',name='+15s',exact=True).evaluate('(x)=>x.click()');expect(timer.get_by_text('01:15',exact=True)).to_be_visible()
  q.clock.fast_forward(20000);expect(timer.get_by_text('01:15',exact=True)).to_be_visible();timer.get_by_role('button',name='Retomar',exact=True).evaluate('(x)=>x.click()');q.clock.fast_forward(75000);expect(timer.get_by_text('00:00',exact=True)).to_be_visible()
  note('TRE-11',{'start':90,'minus':60,'plus':75,'paused':75,'end':0})
  q.clock.resume();sw=q.get_by_role('heading',name='Cronômetro de Execução').locator('../..');sw.get_by_role('button',name='Zerar',exact=True).click();sw.get_by_role('button',name='Iniciar',exact=True).click();q.clock.fast_forward(61000);expect(sw.get_by_text('01:01',exact=True)).to_be_visible();sw.get_by_role('button',name='Pausar',exact=True).click();q.clock.fast_forward(30000);expect(sw.get_by_text('01:01',exact=True)).to_be_visible();q.reload();expect(sw.get_by_text('01:01',exact=True)).to_be_visible();sw.get_by_role('button',name='Zerar',exact=True).click();expect(sw.get_by_text('00:00',exact=True)).to_be_visible();
  note('TRE-12',{'elapsed':61,'paused':61,'reload':61,'reset':0})
  # Quota failure during session completion must leave draft and zero sessions.
  before=draft();q.evaluate('()=>{const p=IDBObjectStore.prototype,orig=p.add;p.add=function(...a){if(this.name==="sessions"){p.add=orig;throw new DOMException("QA quota","QuotaExceededError")}return orig.apply(this,a)}}')
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('Erro ao concluir sessão: QA quota'))).to_be_visible()
  assert not rows('sessions');after=draft();assert after['sessionId']==before['sessionId'] and after['completedSets']==before['completedSets']
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();ss=rows('sessions')[0];assert ss['id']==before['sessionId'] and ss['dayIdx']==1
  note('TRE-23',{'failedNoSession':True,'draftPreserved':True,'retrySameId':True,'sessions':len(rows('sessions'))})
  # Last weight/reps from actual history and whether prefill exists, not infer from text.
  q.get_by_label('Selecionar dia do treino').select_option('1');card=q.locator('.eg-focus-set-card').first
  history=q.locator('[data-eg-exercise-history]');expect(history).to_contain_text('37 kg × 12');initial=[card.get_by_label(re.compile('Carga')).input_value(),card.get_by_label('Reps').input_value()]
  card.get_by_role('button',name='Usar última execução').click();expect(card.get_by_label(re.compile('Carga'))).to_have_value('37');expect(card.get_by_label('Reps')).to_have_value('12');prefill=['37','12'];card.get_by_label(re.compile('Carga')).fill('39');card.get_by_label('Reps').fill('11');expect(card.get_by_role('button',name='Usar última execução')).to_have_count(0)
  card.get_by_role('button',name='Concluir série').click();q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();repeated=next(x for x in rows('sessions') if x['id']!=ss['id']);assert repeated['totalVolumeKg']==429 and repeated['exercises'][0]['sets'][0]['weightKg']==39 and repeated['exercises'][0]['sets'][0]['reps']=='11';assert next(x for x in rows('prescriptions') if x['id']==doc['id'])==doc
  note('TRE-05',{'historyActual':True,'initial':initial,'prefill':prefill,'expected':['37','12'],'edited':[39,11],'actualVolume':429,'prescriptionUnchanged':True})
  q.get_by_label('Selecionar dia do treino').select_option('1')
  # Cancel substitution without modifying draft; then choose compatible substitute.
  q.get_by_role('button',name='Substituir',exact=True).click();picker=q.locator('[data-eg-catalog-picker="treinamento"]');expect(picker).to_be_visible();q.get_by_role('button',name='Fechar',exact=True).click();expect(picker).to_have_count(0);assert not (draft() or {}).get('substitutions')
  q.get_by_role('button',name='Substituir',exact=True).click();picker=q.locator('[data-eg-catalog-picker="treinamento"]');picker.locator('select').first.select_option('Peitoral');current=doc['days'][1]['exercises'][0];catalog=q.evaluate('()=>egProCatalogService.getAll()');replacement=next(x for x in catalog if x['muscle']==current['muscle'] and bool(x.get('unilateral'))==bool(current.get('unilateral')) and x['name']!=current['name']);picker.get_by_role('button',name=re.compile('Mostrar todos')).click() if picker.get_by_role('button',name=re.compile('Mostrar todos')).count() else None;picker.locator('[data-catalog-id="'+replacement['id']+'"]').get_by_role('button').last.click();expect(q.get_by_text(re.compile('Substituição temporária aplicada'))).to_be_visible();assert next(x for x in rows('prescriptions') if x['id']==doc['id'])==doc
  note('TRE-07',{'cancelNoChange':True,'compatibleApplied':True,'originalPreserved':True})
  q.get_by_role('button',name='Cancelar sessão').click();q.get_by_role('button',name='Confirmar cancelamento').click();expect(q.get_by_text('Rascunho de sessão descartado.')).to_be_visible()
  route('/aluno/'+sid);card=q.locator('.eg-focus-set-card').first;card.get_by_role('button',name='Concluir série').click();q.get_by_role('button',name='← Sair do atendimento').click();expect(q.get_by_role('alertdialog',name='Confirmar saída do atendimento')).to_be_visible();q.get_by_role('button',name='Continuar atendimento').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();q.get_by_role('button',name='← Sair do atendimento').click();expect(q.get_by_role('heading',name='Ferramentas QA A')).to_be_visible();assert q.url.endswith('/alunos/'+sid)
  note('TRE-22',{'cancelExitPreserved':True,'completed':True,'profileCorrect':True})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

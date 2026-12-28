from ui_r210 import open_catalog,presc_action
"""Testes específicos do Modo Aluno: ficha vigente, catálogo, histórico e temporizadores."""
import argparse,hashlib,json,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--oracle',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
baseline=json.loads(Path(a.oracle).read_text());canonical={x['id'] for x in baseline}
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1360,'height':900})
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(s):return q.evaluate('async s=>await __EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Atendimento QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Ficha antiga QA');q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();old=db('prescriptions')[0]
  presc_action(q,"+ Nova ficha").click();q.locator('#eg-presc-name').fill('Ficha vigente QA');q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  rows=db('prescriptions');new=next(x for x in rows if x['id']!=old['id']);assert new['active'] and not next(x for x in rows if x['id']==old['id'])['active']
  # URL histórica não deve selecionar ficha antiga.
  route('/aluno/'+sid+'?prescriptionId='+old['id']);expect(q.get_by_role('heading',name='A ficha solicitada não está vigente')).to_be_visible();q.get_by_role('link',name='Abrir ficha vigente').click();expect(q.locator('.eg-focus-set-card').first).to_be_visible()
  assert 'Ficha vigente QA' in q.locator('body').inner_text()
  assert 'Ficha antiga QA' not in q.locator('body').inner_text()
  note('MA006',{'old':old['id'],'current':new['id'],'oldRejected':True})
  # Temporizadores: relógio do navegador simulado, tempos esperados independentes.
  q.clock.install()
  timer=q.get_by_role('heading',name='Descanso',exact=True).locator('../..')
  timer.get_by_role('button',name='Reiniciar',exact=True).click()
  timer.get_by_role('button',name='Iniciar',exact=True).click();q.clock.fast_forward(15000)
  expect(timer.get_by_text('01:15',exact=True)).to_be_visible()
  timer.get_by_role('button',name='Pausar',exact=True).click();q.clock.fast_forward(20000);expect(timer.get_by_text('01:15',exact=True)).to_be_visible()
  timer.get_by_role('button',name='Retomar',exact=True).click();q.clock.fast_forward(75000);expect(timer.get_by_text('00:00',exact=True)).to_be_visible()
  note('timer descanso',{'start':90,'paused':75,'elapsedWhilePaused':20,'afterResume':0,'alertPhysical':'MANUAL'})
  stopwatch=q.get_by_role('heading',name='Cronômetro de Execução').locator('../..')
  stopwatch.get_by_role('button',name='Iniciar',exact=True).click();q.clock.fast_forward(61000);expect(stopwatch.get_by_text('01:01',exact=True)).to_be_visible()
  stopwatch.get_by_role('button',name='Pausar',exact=True).click();q.clock.fast_forward(30000);expect(stopwatch.get_by_text('01:01',exact=True)).to_be_visible()
  note('MA014',{'jumpMs':61000,'elapsedSec':61,'pausedJumpMs':30000,'afterPause':61})
  q.clock.resume()
  # Catálogo de substituição: IDs integrais e substituição selecionada na interface.
  q.get_by_role('button',name='Substituir',exact=True).click();picker=q.locator('[data-eg-catalog-picker="treinamento"]')
  expect(picker).to_be_visible();picker.get_by_role('button',name='Mostrar todos (532)').click()
  ids=picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)');assert set(ids)==canonical and len(ids)==len(canonical)==532
  catalog=q.evaluate('()=>egProCatalogService.getAll()');current=new['days'][0]['exercises'][0]
  replacement=next(x for x in catalog if x['muscle']==current['muscle'] and bool(x.get('unilateral'))==bool(current.get('unilateral')) and x['name']!=current['name'])
  picker.locator('[data-catalog-id="'+replacement['id']+'"]').get_by_role('button').last.click()
  expect(q.get_by_text(re.compile('Substituição temporária aplicada'))).to_be_visible()
  card=q.locator('.eg-focus-set-card').first;card.get_by_label('Reps').fill('12');card.get_by_label(re.compile('Carga')).fill('40');card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  ss=db('sessions')[0];exe=ss['exercises'][0];assert exe['executedCatalogId']==replacement['id'] and exe['originalName']==current['name'] and exe['executedName']==replacement['name'] and exe['substituted']
  assert next(x for x in db('prescriptions') if x['id']==new['id'])==new
  note('MA016',{'catalogIds':ids,'original':exe['originalName'],'replacement':exe['executedName'],'samePrescription':True,'sessionId':ss['id']})
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click()
  detail=q.locator('[data-session-id="'+ss['id']+'"]');detail.locator(':scope > summary').click()
  text=detail.inner_text();assert exe['executedName'] in text and ss['prescriptionName'] in text and '40 kg × 12' in text and '/'.join(ss['date'].split('-')[::-1]) in text
  note('MA025',{'student':sid,'name':'Atendimento QA','sessionId':ss['id'],'date':ss['date'],'prescription':ss['prescriptionName'],'visibleText':text})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Verifica correções via interface real e gravações no banco isolado."""
import json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
app=Path('EvoluGym-R215-CANDIDATA.html').resolve();out=Path('output/r210-validation');out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'checks':{},'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844});q.on('pageerror',lambda e:r['errors'].append(str(e)))
 def route(x):q.goto(app.as_uri()+'#/'+x);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(st):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',st)
 try:
  route('personal-local');q.get_by_role('button',name='+ Novo aluno').click();name=q.locator('#eg-new-stu-name');name.fill('   ');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Informe o nome do aluno.',exact=True)).to_be_visible();expect(name).to_be_focused();assert name.get_attribute('aria-invalid')=='true';q.screenshot(path=str(out/'nome-vazio.png'));r['checks']['UX210-02']={'focused':True,'error':'Informe o nome do aluno.','saved':q.locator('tbody tr').count()}
  for variant,accept in [('Maria Sintética',None),('  MARIA sintetica  ',False),('Maria Sintética',True)]:
   if not name.is_visible():q.get_by_role('button',name='+ Novo aluno').click()
   name.fill(variant)
   if accept is not None:
    with q.expect_event('dialog') as e:
     # Playwright handles native confirm in listener to avoid waiting on modal.
     q.once('dialog',lambda d:d.accept() if accept else d.dismiss())
     q.get_by_role('button',name='Cadastrar aluno').click()
    assert 'nome semelhante' in e.value.message
   else:q.get_by_role('button',name='Cadastrar aluno').click()
   if accept is not False:expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
   else:expect(name).to_be_visible();expect(q.locator('tbody tr')).to_have_count(1)
  expect(q.locator('tbody tr')).to_have_count(2)
  ids=q.locator('tbody tr').evaluate_all('(xs)=>xs.map(x=>x.querySelector("a").href.split("/").pop())');assert len(set(ids))==2
  r['checks']['UX210-03']={'confirmed':True,'cancelPreserved':True,'distinctIds':ids};q.screenshot(path=str(out/'homonimos.png'))
  route('agenda');sel=q.get_by_label('Aluno do compromisso');expect(sel.locator('option')).to_have_count(3);assert sel.input_value()==''
  q.get_by_role('button',name='Salvar na agenda').click();expect(q.get_by_role('status').filter(has_text='Selecione um aluno.')).to_be_visible();assert not db('agenda')
  values=sel.locator('option').evaluate_all('(els)=>els.map(e=>e.value).filter(Boolean)');sel.select_option(values[1]);q.get_by_role('button',name='Salvar na agenda').click();expect(q.get_by_text('1 agendamento(s) salvo(s) na agenda.')).to_be_visible();assert db('agenda')[0]['studentId']==values[1];assert sel.input_value()=='';q.screenshot(path=str(out/'agenda.png'))
  route('home');route('agenda?student='+values[0]);expect(sel).to_have_value(values[0]);r['checks']['UX210-05']={'blank':True,'isolated':db('agenda')[0]['studentId']==values[1],'contextId':sel.input_value()}
  route('prescricao');expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();rep=q.get_by_label('Repetições ou tempo').first;cad=q.get_by_label('Cadência',exact=True).first
  rep.fill('-5');q.get_by_role('button',name='Salvar ficha',exact=True).click();text=q.locator('body').inner_text();assert 'Repetições inválidas' in text and 'Cadência inválida' not in text,text[-2000:];q.screenshot(path=str(out/'reps-invalidas.png'))
  cad.fill('abc');q.get_by_role('button',name='Salvar ficha',exact=True).click();text=q.locator('body').inner_text();assert 'Repetições inválidas' in text and 'Cadência inválida' in text
  rep.fill('10');cad.fill('3-1-1-0');load=q.get_by_label('Carga',exact=True).first;load.fill('1001');q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text('Carga acima do limite de 1000 kg',exact=False).last).to_be_visible();load.fill('0');q.get_by_label('Descanso (s)',exact=True).first.fill('0');q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text('salva neste aparelho com sucesso.',exact=False)).to_be_visible()
  docs=db('prescriptions');assert any(x['days'][0]['exercises'][0]['sets'][0]['weightKg']==0 and x['days'][0]['exercises'][0]['sets'][0]['rest']==0 for x in docs)
  r['checks']['UX210-04']={'independent':True,'bothInvalid':True};r['checks']['UX210-07']={'limitRejected':True,'zeroPreserved':True,'repPattern':rep.get_attribute('pattern'),'loadBounds':[load.get_attribute('min'),load.get_attribute('max')]}
  assert not r['errors']
 except Exception as e:r['failure']=str(e) or repr(e);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps(r,ensure_ascii=False));raise SystemExit(2 if 'failure' in r else 0)

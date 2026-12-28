from ui_r210 import create_student
from ui_r210 import open_catalog,presc_action
"""UI real FIC: criação direta, estrutura, campos, modalidades, validação e rollback.
Cada grupo tem prova independente; não aprova capacidades ausentes."""
import argparse,hashlib,json,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[],'issues':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1440,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def rows():return q.evaluate('async()=>await __EG_PRO__.getAll("prescriptions")')
 def draft(id_):return q.evaluate('(id)=>JSON.parse(localStorage.getItem("eg_pro_draft_"+id)||"null")',id_)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def edit(sid,pid=None):
  target='/prescricao?student='+sid+('&prescriptionId='+pid if pid else '');same=q.url==app.as_uri()+'#'+target;route(target)
  if same:q.reload()
  expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled()
 def save():
  q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso|salvo sem aluno vinculado'))).to_be_visible(timeout=15000)
 def fresh(name):
  if q.get_by_role('button',name='Recuperar rascunho').count():q.get_by_role('button',name='Descartar',exact=True).click()
  handler=lambda d:d.accept();q.on('dialog',handler);presc_action(q,"+ Nova ficha").click();q.remove_listener('dialog',handler);q.locator('#eg-presc-name').fill(name)
 def picker():return open_catalog(q,"prescricao")
 def add(n,group=None):
  pk=picker()
  if group:pk.locator('select').first.select_option(group)
  items=pk.locator('[data-catalog-id]');expect(items.first).to_be_visible()
  vals=items.evaluate_all('(els)=>els.slice(0,'+str(n)+').map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
  assert len(vals)==n
  for item in vals:pk.locator('[data-catalog-id="'+item['id']+'"]').get_by_role('button',name='Adicionar '+item['name'],exact=True).click()
  return vals
 def cards():return q.locator('table.eg-table').filter(has=q.get_by_role('columnheader',name='Tipo',exact=True))
 def card(i=0):return cards().nth(i).locator('../..')
 def setrow(i=0,j=0):return cards().nth(i).locator('tbody tr').nth(j)
 def inputtd(row,n):return row.locator('td').nth(n).locator('input')
 def remove_all():
  while q.get_by_role('button',name='Remover',exact=True).count():q.get_by_role('button',name='Remover',exact=True).first.click()
 def run(name,fn):
  try:fn()
  except Exception as e:r['issues'].append({'group':name,'error':str(e),'trace':traceback.format_exc()[-1000:]});print('ISSUE',name,str(e),flush=True);q.screenshot(path=str(out/(name+'-issue.png')))
 try:
  route('/personal-local')
  for i in range(2):
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Homônimo Ficha QA');create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.locator('tbody tr')).to_have_count(2);A,B=[x.split('/')[-1] for x in q.locator('tbody tr').get_by_role('link',name='Perfil unificado').evaluate_all('(xs)=>xs.map(x=>x.getAttribute("href"))')]
  def direct():
   route('/alunos/'+A);q.get_by_role('link',name='Abrir no Construtor 3.0').click();expect(q.locator('#eg-presc-stu')).to_have_value(A);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled()
   note('FIC-02',{'selected':q.locator('#eg-presc-stu').input_value(),'expected':A,'other':B})
   q.locator('#eg-presc-name').fill('ABC direto QA');q.locator('#eg-presc-start').fill('2026-12-20');q.locator('#eg-presc-rev').fill('2027-01-30');remove_all()
   expected=[]
   for idx,group in enumerate(['Peitoral','Costas','Quadríceps']):
    if idx:q.get_by_role('button',name='+ Dia',exact=True).click()
    expected.append([x['id'] for x in add(7,group)])
   save();doc=next(x for x in rows() if x['name']=='ABC direto QA');actual=[[e['catalogId'] for e in day['exercises']] for day in doc['days']]
   assert actual==expected;assert doc['studentId']==A
   route('/alunos/'+A);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Treinos',exact=True).click();q.get_by_label('Subseções de Treinos').get_by_role('tab',name=re.compile('Fichas')).click();expect(q.get_by_text('ABC direto QA',exact=True)).to_be_visible()
   route('/aluno/'+A);expect(q.get_by_text('Atendimento Presencial',exact=True)).to_be_visible();expect(q.get_by_text(re.compile('ABC direto QA')).first).to_be_visible()
   note('FIC-01',{'id':doc['id'],'student':doc['studentId'],'expectedStudent':A,'expectedCatalog':expected,'actualCatalog':actual,'counts':[len(x) for x in actual],'dates':[doc['startDate'],doc['reviewDate']],'profile':True,'training':True})
   edit(A,doc['id']);expect(q.locator('#eg-presc-name')).to_have_value(doc['name']);q.reload();expect(q.locator('#eg-presc-name')).to_have_value(doc['name']);after=next(x for x in rows() if x['id']==doc['id']);note('FIC-11',{'identical':after==doc,'version':after['version'],'idsDistinct':len(set(e['id'] for d in doc['days'] for e in d['exercises']))==21,'days':len(doc['days'])})
  run('direct',direct)
  def divisions():
   edit(B);fresh('Divisões QA');q.get_by_role('button',name='+ Dia',exact=True).click();add(1,'Costas');q.get_by_role('button',name='+ Dia',exact=True).click();add(1,'Quadríceps');q.get_by_role('button',name='Duplicar dia',exact=True).click()
   d=draft(B);ids=[x['id'] for x in d['days']];buttons=q.get_by_role('button').all_text_contents();rename=q.get_by_label('Nome do dia').count()>0 or q.get_by_text('Nome do dia',exact=True).count()>0
   move=any('Mover dia' in t or t=='Mover →' for t in buttons);delete=any(t=='Remover dia' for t in buttons)
   q.get_by_role('button',name=re.compile('Treino C.*cópia')).click();q.get_by_label('Nome do dia',exact=True).fill('Treino D QA');q.get_by_role('button',name='Mover dia ←',exact=True).click();ordered=draft(B);q.once('dialog',lambda di:di.accept());q.get_by_role('button',name='Remover dia',exact=True).click();finalDays=draft(B)['days'];save();persisted=next(x for x in rows() if x['name']=='Divisões QA')
   note('FIC-03',{'dayCount':len(ids),'uniqueIds':len(set(ids)),'duplicateExerciseIdsDistinct':d['days'][-1]['exercises'][0]['id']!=d['days'][-2]['exercises'][0]['id'],'renamedMoved':ordered['days'][2]['name']=='Treino D QA','removed':len(finalDays)==3 and all(x['name']!='Treino D QA' for x in finalDays),'persistedDays':persisted['days']==finalDays,'otherDaysPreserved':set(x['id'] for x in finalDays)==set(ids[:-1])})
   # discard before independent test
   q.get_by_role('button',name='← Cancelar / Voltar',exact=True).click()
  run('divisions',divisions)
  def exercises():
   edit(B);fresh('Editor Ficha QA');remove_all();selected=add(3,'Peitoral');original=draft(B)['days'][0]['exercises'];card(0).get_by_role('button',name='Mover para baixo').click();moved=draft(B)['days'][0]['exercises'];card(1).get_by_role('button',name='Duplicar',exact=True).click();dup=draft(B)['days'][0]['exercises'];card(2).get_by_role('button',name='Remover',exact=True).click();final=draft(B)['days'][0]['exercises'];card(0).get_by_role('button',name='Substituir exercício').click();rep=add(1,'Peitoral')[0];replaced=draft(B)['days'][0]['exercises'];replace_available=replaced[0]['catalogId']==rep['id'] and replaced[0]['id']==final[0]['id'] and replaced[0]['sets']==final[0]['sets']
   note('FIC-04',{'selected':[x['id'] for x in selected],'originalIds':[x['id'] for x in original],'movedIds':[x['id'] for x in moved],'duplicateDistinct':len(set(x['id'] for x in dup))==4,'removedOne':len(final)==3,'finalIds':[x['id'] for x in final],'replacementControl':replace_available})
   # Edit values including load/reps/rest/rir/rpe/cadence; note actual presence of notes and duration.
   row=setrow(0,0);inputtd(row,2).fill('12');inputtd(row,3).fill('25.5');row.get_by_placeholder('RIR',exact=True).fill('1');row.get_by_placeholder('RPE',exact=True).fill('9');row.get_by_placeholder('3-1-1-0').fill('2-0-3-0');inputtd(row,6).fill('77')
   row.get_by_placeholder('Observações da série').fill('Nota de série QA');notesControl=True
   save();doc=next(x for x in rows() if x['name']=='Editor Ficha QA');st=doc['days'][0]['exercises'][0]['sets'][0]
   note('FIC-05',{'set':st,'notesControl':notesControl,'notePersisted':st['notes']=='Nota de série QA','persisted':st['reps']=='12' and st['weightKg']==25.5 and st['rest']==77 and str(st['rir'])=='1' and str(st['rpe'])=='9' and st['cadence']=='2-0-3-0'})
   # batch, copy and paste, undo exact state
   before=draft(B);first=card(0);first.get_by_placeholder('Aplicar a todas').fill('120');first.get_by_placeholder('Aplicar a todas').press('Tab')
   bat=draft(B);first.get_by_role('button',name='Copiar séries').click();card(1).get_by_role('button',name='Colar séries').click();pasted=draft(B);q.get_by_role('button',name=re.compile('Desfazer')).click();undone=draft(B)
   first.get_by_role('button',name='Preset 12-10-8').click();preset=draft(B);presetOK=[x['reps'] for x in preset['days'][0]['exercises'][0]['sets']]==['12','10','8'];note('FIC-08',{'presetApplied':presetOK,'batchAll':all(x['rest']==120 for x in bat['days'][0]['exercises'][0]['sets']),'batchOtherUnchanged':bat['days'][0]['exercises'][1]['sets']==doc['days'][0]['exercises'][1]['sets'],'pasteEqual':pasted['days'][0]['exercises'][0]['sets']==pasted['days'][0]['exercises'][1]['sets'],'undoRestoresTarget':undone['days'][0]['exercises'][1]['sets']==bat['days'][0]['exercises'][1]['sets'],'presetControl':bool(re.search(r'Preset|Predefini',q.locator('body').inner_text(),re.I))})
   cancel=q.get_by_role('button',name='← Cancelar / Voltar',exact=True);cancel.click();q.get_by_role('button',name='Descartar e sair').click()
  run('exercises',exercises)
  def invalid():
   q.wait_for_timeout(350);edit(B);expect(q.locator('#eg-presc-name')).to_be_visible();fresh('Vazia QA');remove_all();q.get_by_role('button',name='Salvar ficha',exact=True).click();q.wait_for_timeout(200);empty_saved=any(x['name']=='Vazia QA' for x in rows())
   fresh('Datas inválidas QA');q.locator('#eg-presc-start').fill('2027-01-20');q.locator('#eg-presc-rev').fill('2026-01-20');q.get_by_role('button',name='Salvar ficha',exact=True).click();q.wait_for_timeout(200);date_saved=any(x['name']=='Datas inválidas QA' for x in rows())
   fresh('Reps inválidas QA');setrow().locator('td').nth(2).locator('input').fill('-4');setrow().get_by_placeholder('RIR',exact=True).fill('99');q.get_by_role('button',name='Salvar ficha',exact=True).click();q.wait_for_timeout(200);reps_saved=any(x['name']=='Reps inválidas QA' for x in rows())
   note('FIC-10',{'emptyBlocked':not empty_saved,'dateBlocked':not date_saved,'negativeRepsRirBlocked':not reps_saved})
  run('validation',invalid)
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r['issues'] or r['errors'] else 0)

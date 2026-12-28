from ui_r210 import create_student
"""UI real modelos, programa personalizado, dias, aplicação, rollback, ciclo; evidências distintas."""
import argparse,hashlib,json,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'issues':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1440,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def run(name,fn):
  try:fn()
  except Exception as e:r['issues'].append({'group':name,'error':str(e),'trace':traceback.format_exc()[-1200:]});print('ISSUE',name,str(e),flush=True);q.screenshot(path=str(out/(name+'-issue.png')))
 def field(n,el='input',scope=q):return scope.get_by_text(n,exact=True).locator('..').locator(el)
 def card(name):return q.get_by_role('heading',name=name,exact=True).locator('..').locator('..')
 def edit(name):card(name).get_by_role('button',name='Editar',exact=True).click();expect(q.get_by_role('heading',name=re.compile('Editar programa:'))).to_be_visible()
 def save(name):q.get_by_role('button',name='Salvar programa').click();expect(q.get_by_role('heading',name=name,exact=True)).to_be_visible()
 def add(group,n=1,idx=0):
  pk=q.locator('[data-eg-catalog-picker="programas"]');pk.locator('select').first.select_option(group);items=pk.locator('[data-catalog-id]');expect(items.first).to_be_visible()
  if idx>=18:
   ctl=pk.get_by_role('button',name=re.compile('Mostrar todos'))
   if ctl.count():ctl.click()
  vals=items.evaluate_all('(els)=>els.slice('+str(idx)+','+str(idx+n)+').map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
  assert len(vals)==n
  for item in vals:pk.locator('[data-catalog-id="'+item['id']+'"]').get_by_role('button',name='Adicionar '+item['name'],exact=True).click()
  return vals
 def create(name):
  q.get_by_placeholder('Ex.: Hipertrofia 4x Intermediário').fill(name);field('Divisão','select').select_option('ABC');q.get_by_role('button',name='+ Criar',exact=True).click();expect(q.get_by_role('heading',name=name,exact=True)).to_be_visible()
 def apply(name,id_,twice=False,fail=False):
  card(name).get_by_role('button',name='Aplicar a aluno').click();modal=q.locator('.eg-pro-drawer-backdrop');modal.locator('select').select_option(id_)
  if fail:modal.get_by_label('Confirmo criar outra cópia se esta versão já estiver associada').check();q.evaluate('()=>{const p=IDBObjectStore.prototype,orig=p.put;p.put=function(...a){if(this.name==="prescriptions"&&a[0].active){p.put=orig;throw new DOMException("QA falha de gravação","QuotaExceededError")}return orig.apply(this,a)}}')
  ctl=modal.get_by_role('button',name='Confirmar aplicação individualizada')
  if twice:ctl.evaluate('(el)=>{el.click();el.click()}')
  else:ctl.click()
  if fail:expect(modal.get_by_text(re.compile('QA falha|Falha ao aplicar|Nenhuma ficha anterior'))).to_be_visible();return
  expect(modal).to_have_count(0)
 try:
  route('/personal-local')
  for i in range(2):
   q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Homônimo Programa QA');create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.reload();expect(q.locator('tbody tr')).to_have_count(2);A,B=[v.split('/')[-1] for v in q.locator('tbody tr').get_by_role('link',name='Perfil unificado').evaluate_all('(xs)=>xs.map(x=>x.getAttribute("href"))')]
  route('/programas');expect(q.get_by_role('heading',name='Divisão ABC Clássica',exact=True)).to_be_visible()
  def seeds():
   before=db('programs');q.reload();expect(q.get_by_role('heading',name='Divisão ABC Clássica',exact=True)).to_be_visible();after=db('programs')
   note('PROG-01',{'count':len(before),'splits':sorted(x['split'] for x in before),'sameIds':set(x['id'] for x in before)==set(x['id'] for x in after),'allVisible':all(card(x['name']).count()==1 for x in after)})
  run('seed',seeds)
  def build():
   create('Programa QA');initial=next(x for x in db('programs') if x['name']=='Programa QA');edit('Programa QA');field('Frequência semanal').fill('4');field('Duração (semanas)').fill('8')
   sel=add('Peitoral',1,23);q.get_by_role('button',name='+ Adicionar dia').click();field('Nome do dia').fill('Treino B QA');add('Costas');q.get_by_role('button',name='+ Adicionar dia').click();field('Nome do dia').fill('Treino C QA');add('Quadríceps');q.get_by_role('button',name='+ Adicionar dia').click();field('Nome do dia').fill('Treino D QA');q.get_by_role('button',name='← Mover',exact=True).click();q.get_by_role('button',name='Remover dia').click();q.get_by_role('button',name='Confirmar exclusão do dia').click();save('Programa QA');pr=next(x for x in db('programs') if x['name']=='Programa QA')
   note('PROG-02',{'initialId':initial['id'],'savedId':pr['id'],'frequency':pr['frequency'],'weeks':pr['weeks'],'split':pr['split'],'days':[d['name'] for d in pr['days']]})
   note('PROG-03',{'days':[d['name'] for d in pr['days']],'idsUnique':len(set(d['id'] for d in pr['days']))==3,'removedD':all(d['name']!='Treino D QA' for d in pr['days']),'catalogOutside18':sel[0]['id']})
   edit('Programa QA');editor=q.get_by_role('heading',name=re.compile('Editar programa:')).locator('../..').locator('..')
   editor.get_by_role('button',name=re.compile('^Treino A')).first.click();picks=add('Cardiovascular');add('Bíceps')
   # inspect whether modality-specific controls and notes exist; keep data to verify applied metadata.
   text=editor.inner_text();cardio=editor.get_by_role('textbox',name=re.compile('Nome do exercício')).nth(1).locator('../..');field('Distância (km)',scope=cardio).fill('2.5');field('Duração cardiovascular (s)',scope=cardio).fill('900');field('Velocidade (km/h)',scope=cardio).fill('10');uni=editor.get_by_role('textbox',name=re.compile('Nome do exercício')).nth(2).locator('../..');uni.get_by_role('checkbox',name='Unilateral (E/D)').check();field('Carga esquerda (kg)',scope=uni).fill('13');field('Carga direita (kg)',scope=uni).fill('15')
   first=editor.get_by_role('textbox',name=re.compile('Nome do exercício')).first.locator('../..')
   note('PROG-04',{'selectedOutside18':sel[0]['id'],'cardioSelected':picks[0]['id'],'cardioDurationControl':'Duração (s)' in text,'cardioDistanceControl':'Distância' in text,'unilateralControl':'Unilateral' in text})
   field('Descanso (s)',scope=first).fill('123');field('RIR',scope=first).fill('1');field('Séries',scope=first).fill('4');field('Repetições',scope=first).fill('9');field('Carga (kg)',scope=first).fill('32');field('Método','select',first).select_option('dropset');field('Observações',scope=first).fill('Nota programa QA')
   save('Programa QA');pr=next(x for x in db('programs') if x['name']=='Programa QA');ex=pr['days'][0]['exercises'][0]
   note('PROG-04 persisted',{'cardio':pr['days'][0]['exercises'][1],'unilateral':pr['days'][0]['exercises'][2]});note('PROG-05',{'sets':ex['sets'],'exerciseRest':ex.get('restSec'),'exerciseRir':ex.get('rir'),'method':ex['method'],'notesControl':'Observações' in text})
  run('build',build)
  def canceled():
   if q.get_by_role('heading',name=re.compile('Editar programa:')).count():q.get_by_role('button',name='Cancelar',exact=True).first.click();ctl=q.get_by_role('button',name=re.compile('Descartar'));ctl.first.click() if ctl.count() else None
   route('/programas');expect(q.get_by_role('heading',name='Programa QA',exact=True)).to_be_visible();prev=next(x for x in db('programs') if x['name']=='Programa QA')
   edit('Programa QA');q.get_by_role('button',name='Cancelar',exact=True).click();expect(q.get_by_role('heading',name=re.compile('Editar programa:'))).to_have_count(0)
   edit('Programa QA');field('Nome do programa').fill('Não salvar programa QA');q.get_by_role('button',name='Cancelar',exact=True).click();ctl=q.get_by_role('button',name=re.compile('Descartar'));expect(ctl.first).to_be_visible();ctl.first.click();expect(q.get_by_role('heading',name=re.compile('Editar programa:'))).to_have_count(0)
   note('PROG-06',{'unchanged':next(x for x in db('programs') if x['id']==prev['id'])==prev,'confirmed':True})
  run('cancel',canceled)
  def apply_flow():
   route('/programas');expect(q.get_by_role('heading',name='Programa QA',exact=True)).to_be_visible();prog=next(x for x in db('programs') if x['name']=='Programa QA')
   apply('Programa QA',A,twice=True);ap=[x for x in db('prescriptions') if x['studentId']==A];assert len(ap)==1;a0=ap[0]
   apply('Programa QA',B);b0=next(x for x in db('prescriptions') if x['studentId']==B)
   def fields0(ex):
    out={k:ex.get(k) for k in ['catalogId','block','equipment','unilateral','method','notes']}
    out['sets']=[{**st,'rest':st.get('rest',ex.get('restSec',90)),'cadence':st.get('cadence',ex.get('cadence','3-1-1-0'))} for st in ex['sets']];return out
   expectedFields=[[fields0(ex) for ex in day['exercises']] for day in prog['days']];appliedFields=[[fields0(ex) for ex in day['exercises']] for day in a0['days']]
   note('PROG-04/05 aplicação',{'sameMetadata':expectedFields==appliedFields,'cardioExpected':expectedFields[0][1],'cardioActual':appliedFields[0][1],'unilateralExpected':expectedFields[0][2],'unilateralActual':appliedFields[0][2]})
   note('PROG-08',{'sourceId':a0['sourceProgramId'],'expectedSourceId':prog['id'],'student':a0['studentId'],'expectedStudent':A,'days':len(a0['days']),'doubleClickOnlyOne':len(ap)==1})
   route('/alunos/'+A);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Treinos',exact=True).click();q.get_by_label('Subseções de Treinos').get_by_role('tab',name=re.compile('Fichas')).click();expect(q.get_by_text(a0['name'],exact=True)).to_be_visible();route('/aluno/'+A);expect(q.get_by_text(re.compile(a0['name'])).first).to_be_visible();note('PROG-08 perfil treino',{'profile':True,'training':True})
   route('/programas');edit('Programa QA');field('Nome do programa').fill('Programa QA editado');save('Programa QA editado')
   rows=db('prescriptions');note('PROG-09',{'AUnchanged':next(x for x in rows if x['id']==a0['id'])==a0,'BUnchanged':next(x for x in rows if x['id']==b0['id'])==b0,'distinctIds':a0['id']!=b0['id'],'sourceVersion':a0['sourceProgramVersion'],'newProgramVersion':next(x for x in db('programs') if x['id']==prog['id'])['version']})
   # Editar ficha individual de A após alterar o programa; B não deve acompanhar nenhuma alteração.
   route('/prescricao?student='+A+'&prescriptionId='+a0['id']);expect(q.locator('#eg-presc-name')).to_have_value(a0['name'])
   q.locator('#eg-presc-name').fill('Ficha individual A editada QA');q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
   changed=next(x for x in db('prescriptions') if x['id']==a0['id']);assert changed['studentId']==A and changed['name']=='Ficha individual A editada QA' and changed['version']>a0['version']
   route('/alunos/'+B);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Treinos',exact=True).click();q.get_by_label('Subseções de Treinos').get_by_role('tab',name=re.compile('Fichas')).click();expect(q.get_by_text(b0['name'],exact=True)).to_be_visible()
   route('/prescricao?student='+B+'&prescriptionId='+b0['id']);expect(q.locator('#eg-presc-name')).to_have_value(b0['name']);q.reload();expect(q.locator('#eg-presc-name')).to_have_value(b0['name'])
   afterB=next(x for x in db('prescriptions') if x['id']==b0['id']);assert afterB==b0
   note('E2E-03',{'a':A,'b':B,'aId':a0['id'],'bId':b0['id'],'programId':prog['id'],'bothHomonyms':A!=B,'aEdited':changed['name']!=a0['name'],'aVersionIncreased':changed['version']>a0['version'],'bExactAfterReload':afterB==b0,'bOriginalSource':afterB['sourceProgramId']==prog['id']})
   route('/programas')
   apply('Programa QA editado',A);rows=db('prescriptions');prior=next(x for x in rows if x['id']==a0['id']);note('PROG-10',{'countA':sum(x['studentId']==A for x in rows),'activeA':sum(x['studentId']==A and x['active'] for x in rows),'priorInactive':not prior['active'],'priorDaysPreserved':prior['days']==a0['days']})
   before=db('prescriptions');apply('Programa QA editado',A,fail=True);after=db('prescriptions');note('PROG-11',{'rollbackPreserved':before==after,'oneActive':sum(x['studentId']==A and x['active'] for x in after)==1,'doubleClickOnlyOne':len(ap)==1});q.locator('.eg-pro-drawer-backdrop').get_by_role('button',name='Cancelar').click()
   create('Vazio QA');edit('Vazio QA');lastDayGuard=q.get_by_role('button',name='Remover dia',exact=True).is_disabled();q.get_by_role('button',name='Cancelar',exact=True).click();note('PROG-03 último dia',lastDayGuard);before=db('prescriptions');card('Vazio QA').get_by_role('button',name='Aplicar a aluno').click();modal=q.locator('.eg-pro-drawer-backdrop');modal.locator('select').select_option(A);modal.get_by_role('button',name='Confirmar aplicação individualizada').click();expect(modal.get_by_text(re.compile('Adicione pelo menos um exercício'))).to_be_visible();emptyUnchanged=db('prescriptions')==before;modal.get_by_role('button',name='Cancelar').click()
   card('Programa QA editado').get_by_role('button',name='Aplicar a aluno').click();modal=q.locator('.eg-pro-drawer-backdrop');modal.locator('select').select_option('');modal.get_by_role('button',name='Confirmar aplicação individualizada').click();expect(modal.get_by_text('Selecione um aluno para aplicar o programa.')).to_be_visible();modal.locator('select').select_option(A);modal.locator('input[type=date]').first.fill('2027-01-31');modal.locator('input[type=date]').last.fill('2026-01-01');modal.get_by_role('button',name='Confirmar aplicação individualizada').click();expect(modal.get_by_text(re.compile('revisão não pode ser anterior'))).to_be_visible();modal.get_by_role('button',name='Cancelar').click()
   note('PROG-12',{'emptyBlocked':True,'emptyUnchanged':emptyUnchanged,'missingStudentBlocked':True,'invalidDateBlocked':True,'unchanged':db('prescriptions')==before})
  run('apply',apply_flow)
  def archive():
   route('/programas');expect(q.get_by_role('heading',name='Divisão ABC Clássica',exact=True)).to_be_visible();original=next(x for x in db('programs') if x['name']=='Divisão ABC Clássica');card(original['name']).get_by_role('button',name='Duplicar',exact=True).click();copyname=original['name']+' (cópia)';expect(q.get_by_role('heading',name=copyname,exact=True)).to_be_visible();cop=next(x for x in db('programs') if x['name']==copyname)
   card(copyname).get_by_role('button',name='Arquivar').click();expect(q.get_by_role('heading',name=copyname,exact=True)).to_have_count(0);q.get_by_role('button',name='Ver arquivados').click();expect(q.get_by_role('heading',name=copyname,exact=True)).to_be_visible();card(copyname).get_by_role('button',name='Restaurar').click();q.get_by_placeholder('Full Body, PPL, ABC…').fill(copyname);expect(q.get_by_role('heading',name=copyname,exact=True)).to_be_visible()
   note('PROG-07',{'copyIdDistinct':cop['id']!=original['id'],'originalIntact':next(x for x in db('programs') if x['id']==original['id'])==original,'archivedRestored':not next(x for x in db('programs') if x['id']==cop['id'])['archived'],'searchVisible':q.get_by_role('heading',name=copyname,exact=True).count()==1})
  run('archive',archive)
  def restore_template():
   route('/programas');q.get_by_placeholder('Full Body, PPL, ABC…').fill('');expect(q.get_by_role('heading',name='Divisão ABC Clássica',exact=True)).to_be_visible();orig=next(x for x in db('programs') if x['name']=='Divisão ABC Clássica');base=db('prescriptions')
   edit(orig['name']);field('Nome do programa').fill('Modelo temporariamente editado QA');save('Modelo temporariamente editado QA');edit('Modelo temporariamente editado QA');q.get_by_role('button',name='Restaurar modelo original').click();save(orig['name'])
   now=next(x for x in db('programs') if x['id']==orig['id']);note('PROG-13',{'sameId':now['id']==orig['id'],'name':now['name']==orig['name'],'days':now['days']==orig['days'],'frequency':now['frequency']==orig['frequency'],'copiesUnchanged':db('prescriptions')==base})
  run('restore_template',restore_template)
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r['issues'] or r['errors'] else 0)

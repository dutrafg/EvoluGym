"""Cadastro completo pela UI, campos vazios e limites, oráculo independente de idade/peso."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1360,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def snapshot():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 try:
  q.goto(app.as_uri()+'#/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Cadastro Campos QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();q.locator('tbody tr').get_by_role('link',name='Perfil unificado').click()
  sid=q.url.split('/')[-1];q.get_by_role('tab',name='Dados pessoais',exact=True).click()
  def form():return q.locator('form').filter(has=q.get_by_role('heading',name=re.compile('Cadastro Profissional')))
  f=form()
  def loc(label,el='input'):
   return f.locator('label').filter(has_text=re.compile('^'+re.escape(label))).locator(el)
  # Complete fields using DOM controls; values are all synthetic.
  for label,value in [('Nome completo','Cadastro Campos QA'),('Nome preferencial','Apelido QA'),('Data de nascimento','1990-12-24'),('Telefone','000000000'),('E-mail','qa@example.test'),('Início do acompanhamento','2025-01-10'),('Altura (cm)','177.5'),('Frequência semanal planejada','5'),('Tempo disponível por sessão (min)','75'),('Objetivos complementares','Complementar QA'),('Equipamentos disponíveis','Equipamento QA'),('Preferências de treinamento','Preferência QA')]:
   loc(label).fill(value)
  loc('Sexo (opcional)','select').select_option('Feminino');loc('Objetivo principal','select').select_option('Hipertrofia');loc('Nível de experiência','select').select_option('avancado');loc('Restrições e limitações','textarea').fill('Restrição sintética QA');loc('Observações profissionais','textarea').fill('Observação QA')
  f.get_by_role('button',name='Salvar cadastro profissional').click();expect(f.get_by_text('Dados profissionais salvos localmente.')).to_be_visible(timeout=20000)
  # Two dated measurements, preserve order and canonical kg.
  for date,weight in [('2026-12-01','78.5'),('2026-12-02','79.2')]:
   f.get_by_placeholder('Novo peso (kg)').fill(weight);f.locator('input[type=date]').last.fill(date);f.get_by_placeholder('Observação opcional').fill('Medida '+date);f.get_by_role('button',name='Registrar pesagem').click();expect(f.get_by_text(re.compile('Nova pesagem registrada'))).to_be_visible()
  q.reload();q.get_by_role('tab',name='Dados pessoais',exact=True).click();f=form();expect(f.get_by_text(re.compile('Histórico \(2\)'))).to_be_visible()
  snap=snapshot();m=next(x for x in snap['stores']['student_meta'] if x['studentId']==sid);n=next(x['student'] for x in snap['legacy']['rows'] if x['student']['id']==sid)
  expected={'fullName':'Cadastro Campos QA','preferredName':'Apelido QA','birthDate':'1990-12-24','sex':'Feminino','phone':'000000000','email':'qa@example.test','startDate':'2025-01-10','status':'ativo','bodyweightKg':79.2,'heightCm':177.5,'primaryGoal':'Hipertrofia','secondaryGoals':'Complementar QA','experience':'avancado','frequencyTarget':5,'sessionMinutes':75,'availableEquipment':'Equipamento QA','trainingPreferences':'Preferência QA','restrictions':'Restrição sintética QA','quickNotes':'Observação QA'}
  mismatches={k:[v,m.get(k)] for k,v in expected.items() if m.get(k)!=v};note('STU-02',{'fields':len(expected),'mismatches':mismatches,'nativeMirrored':n['name']==expected['fullName'] and n['goals']==expected['primaryGoal'] and n['notes']==expected['quickNotes'],'sameId':n['id']==sid})
  note('STU-07',{'history':m['weightHistory'],'currentKg':m['bodyweightKg'],'historyPreserved':len(m['weightHistory'])==2 and [x['weightKg'] for x in m['weightHistory']]==[78.5,79.2]})
  # Use the same public diagnostic motor to check edge dates independent of HTML date control.
  dates=[['1990-12-24','2026-12-23',35],['1990-12-24','2026-12-24',36],['2027-01-01','2026-12-24',None],['2025-02-29','2026-12-24',None],['2024-02-29','2026-12-24',2],['2026-04-31','2026-12-24',None]]
  age=q.evaluate('(xs)=>xs.map(([d,ref])=>({date:d,ref,age:__egR160Api.calcAge(d,ref),errors:__egR160Api.validateStudentMeta({birthDate:d},ref)}))',dates)
  note('STU-03',{'ages':[dict(x,expected=dates[i][2]) for i,x in enumerate(age)],'matches':all(x['age']==dates[i][2] for i,x in enumerate(age))})
  # Numeric weight validation incl. decimal comma (motor), zero, bounds; no invalid write in UI.
  weights=q.evaluate('()=>["78,5","78.5","0","-1","19.9","350.1",""].map(value=>{try{return {value,kg:__egR160Api.appendBodyweight({},value,"kg","2026-12-02").bodyweightKg}}catch(e){return {value,error:true}}})')
  old=m['weightHistory'];f.get_by_placeholder('Novo peso (kg)').fill('0');f.get_by_role('button',name='Registrar pesagem').click();expect(f.get_by_text(re.compile('peso corporal válido'))).to_be_visible();new=snapshot();newmeta=next(x for x in new['stores']['student_meta'] if x['studentId']==sid)
  heights=[]
  height=f.locator('label').filter(has_text=re.compile('^Altura')).locator('input')
  for value in ['0','-1','89','251']:
   height.fill(value);valid=height.evaluate('(x)=>x.validity.valid');f.get_by_role('button',name='Salvar cadastro profissional').click();q.wait_for_timeout(50)
   current=next(x for x in snapshot()['stores']['student_meta'] if x['studentId']==sid);heights.append({'value':value,'valid':valid,'persisted':current['heightCm']})
  height.fill('');f.get_by_role('button',name='Salvar cadastro profissional').click();expect(f.get_by_text('Dados profissionais salvos localmente.')).to_be_visible();blank=next(x for x in snapshot()['stores']['student_meta'] if x['studentId']==sid)['heightCm']
  f.get_by_placeholder('Novo peso (kg)').fill('');emptyDisabled=f.get_by_role('button',name='Registrar pesagem').is_disabled()
  note('STU-04',{'weights':weights,'historyUnchanged':newmeta['weightHistory']==old,'height':m['heightCm'],'invalidHeights':heights,'blankHeight':blank,'emptyWeightDisabled':emptyDisabled})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

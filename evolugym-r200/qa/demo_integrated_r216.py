"""R216: UI real, dados fictícios, oráculos independentes, PDFs baixados/impresso via geradores nativos."""
import json,re,hashlib,subprocess,traceback
from pathlib import Path
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
import fitz
OUT=Path('output/r216-demo-integrated');OUT.mkdir(exist_ok=True);APP=next(x for x in [Path('output/R216-FINAL-TEST.html'),Path('EvoluGym-R216-CANDIDATA.html'),Path('EvoluGym-R216.html')] if x.exists()).resolve()
result={'sha256':hashlib.sha256(APP.read_bytes()).hexdigest(),'steps':[],'errors':[]}
names=['Gabriel Martins','Mariana Oliveira','Rafael Almeida']
def note(step,obs):result['steps'].append({'step':step,'observed':obs});print(step,obs,flush=True)
def pdfcheck(path,name):
 assert path.read_bytes().startswith(b'%PDF-')
 doc=fitz.open(path);txt='\n'.join(pg.get_text() for pg in doc);assert len(doc)>=1 and all(pg.get_text().strip() for pg in doc)
 assert name in txt and '0.1-R216' in txt,(name,txt[:500]);assert all(other not in txt for other in names if other!=name)
 note(path.name,{'pages':len(doc),'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()});doc.close();return txt
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);ctx=b.new_context(accept_downloads=True,viewport={'width':390,'height':844},is_mobile=True,has_touch=True);q=ctx.new_page();q.on('pageerror',lambda e:result['errors'].append(str(e)));q.on('console',lambda m:result['errors'].append(m.text) if m.type=='error' else None)
 q.on('dialog',lambda d:d.accept());q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(r):
  q.goto(APP.as_uri()+'#'+r);expect(q.locator('.eg-pro-app')).to_be_visible()
 def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def btn(name):return q.get_by_role('button',name=name,exact=True)
 def download_pdf(name,path):
  m=q.locator('[data-eg-pdf-preview-modal=true]');expect(m).to_be_visible()
  with q.expect_download() as dl:m.get_by_role('button',name='Baixar PDF',exact=True).click()
  assert dl.value.suggested_filename.endswith('.pdf');dl.value.save_as(path);txt=pdfcheck(path,name);m.get_by_role('button',name='Fechar',exact=True).click();return txt
 def print_pdf(button,name,path):
  with q.expect_popup() as pop:button.click()
  page=pop.value;page.wait_for_load_state();expect(page.locator('body')).to_contain_text(name);page.pdf(path=str(path),format='A4',print_background=True);page.close();return pdfcheck(path,name)
 try:
  route('/personal-local');btn('+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Controle Real Sintético');btn('Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  before=snap();real=before['legacy']['rows'][0];rid=real['student']['id']
  route('/settings');ctx.set_offline(True);btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=25000)
  first=snap();assert len(first['legacy']['rows'])==4 and next(x for x in first['legacy']['rows'] if x['student']['id']==rid)==real
  btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('Alunos demonstrativos já carregados. Nenhum cadastro duplicado.')).to_be_visible(timeout=25000);second=snap();assert first['stores']==second['stores'] and first['legacy']==second['legacy'];note('carga offline idempotente',{'alunos':4,'real_intacto':True})
  with q.expect_download() as dl:btn('Baixar backup demonstrativo').click()
  demo_json=OUT/'EvoluGym-R216-Demonstrativos.json';dl.value.save_as(demo_json);demo=json.loads(demo_json.read_text());assert demo['legacy']['rowsCount']==3 and rid not in json.dumps(demo);note('backup de demonstração',demo['counts'])
  # Aplicativo reaberto com persistência no armazenamento local.
  ctx.set_offline(False);q.reload();route('/personal-local');expect(q.locator('tbody tr')).to_have_count(4);assert q.get_by_text('Demonstrativo',exact=True).count()==3
  ids={x['student']['name']:x['student']['id'] for x in first['legacy']['rows'] if x['student']['name'] in names}
  for i,name in enumerate(names):
   sid=ids[name];pres=next(x for x in first['stores']['prescriptions'] if x['studentId']==sid);sessions=[s for s in first['stores']['sessions'] if s['studentId']==sid];agenda=[a for a in first['stores']['agenda'] if a['studentId']==sid]
   assert len(pres['days'])==3+i and all(len(d['exercises'])==7 for d in pres['days']);assert len({s['id'] for s in sessions})==len(sessions);assert all(s['appointmentId'] in {a['id'] for a in agenda if a['status']=='completed'} for s in sessions)
   actual=q.evaluate('(p)=>__EG_PRO__.analyzePrescription(p)',pres);assert actual['valid'],actual
   volume=sum(sum(st['weightKg']*int(st['reps']) for e in s['exercises'] for st in e['sets'] if st['done'] and st['type'] not in ['aquecimento','preparatoria']) for s in sessions)
   assert abs(volume-sum(s['totalVolumeKg'] for s in sessions))<2
   effective=[a for a in agenda if a['status'] not in ['canceled','justified']];adh=round(len(sessions)/len(effective)*100,1);assert 0<=adh<=100
   note(name,{'divisoes':len(pres['days']),'exercicios':len(pres['days'])*7,'sessoes':len(sessions),'agendamentos':len(agenda),'aderencia':adh,'volume_independente':round(volume,1),'ficha_valida':actual['valid']})
   route('/alunos/'+sid)
   q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Treinos',exact=True).click()
   q.get_by_label('Subseções de Treinos').get_by_role('tab',name=re.compile('Fichas')).click();btn('Compartilhar ficha de treino').click()
   ctx.set_offline(True);txt=download_pdf(name,OUT/f'{i+1}-ficha.pdf')
   for d in pres['days']:assert d['name'].replace('·','·') in txt or d['name'].split(' · ')[0] in txt
   assert 'Preparatória' in txt and 'Efetiva' in txt and 'Execução:' in txt
   # Uma divisão e compartilhamento arquivo por mock de API; distribuição física permanece MANUAL.
   btn('Compartilhar ficha de treino').click();m=q.locator('[data-eg-pdf-preview-modal=true]');m.get_by_label('Divisão da ficha').select_option(pres['days'][0]['id'])
   q.evaluate("""()=>{Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:async p=>{window.__share={name:p.files[0].name,type:p.files[0].type,header:new TextDecoder().decode((await p.files[0].arrayBuffer()).slice(0,5))}}})}""")
   m.get_by_role('button',name='Compartilhar PDF').click();q.wait_for_function('window.__share?.header==="%PDF-"');assert q.evaluate('window.__share.type')=='application/pdf'
   txt=download_pdf(name,OUT/f'{i+1}-divisao.pdf');assert 'Treino A' in txt and 'Treino B' not in txt
   note('compartilhar '+name,{'api_mock':q.evaluate('window.__share'),'físico':'MANUAL'})
   ctx.set_offline(False)
   route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);q.get_by_label('Período de análise').select_option('30');btn('PDF Aderência').click();txt=download_pdf(name,OUT/f'{i+1}-aderencia.pdf');assert f'{adh:g}%' in txt,(adh,txt[:700])
   txt=print_pdf(btn('PDF Evolução'),name,OUT/f'{i+1}-evolucao.pdf');assert 'kg' in txt
   route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click()
   detail=q.locator('[data-eg-pro-history=true] [data-session-id]').first;detail.locator(':scope > summary').click();print_pdf(detail.get_by_role('button',name='PDF da sessão executada'),name,OUT/f'{i+1}-sessao.pdf')
  # Status por perfil real e preservação do histórico, três resoluções.
  sid=ids[names[0]]
  for state,label in [('inativo','Inativo'),('ativo','Ativo'),('bloqueado','Bloqueado'),('ativo','Ativo')]:
   route('/alunos/'+sid);btn('Alterar situação').click();f=q.locator('form').filter(has=q.get_by_role('heading',name=re.compile('Cadastro Profissional')));f.get_by_label('Situação',exact=True).select_option(state);f.get_by_label('Motivo da alteração (opcional)').fill('Teste '+state);f.get_by_role('button',name='Salvar cadastro profissional').click();expect(f.get_by_text('Dados profissionais salvos localmente.')).to_be_visible(timeout=25000)
   q.reload();route('/alunos/'+sid);expect(q.locator('.eg-badge').get_by_text(label,exact=True)).to_be_visible()
   s=snap();m=next(x for x in s['stores']['student_meta'] if x['id']==sid);assert m['status']==state and m['statusReason']=='Teste '+state and m['demoDataset']
   assert [x for x in s['stores']['sessions'] if x['studentId']==sid]==[x for x in first['stores']['sessions'] if x['studentId']==sid]
   assert [x for x in s['stores']['agenda'] if x['studentId']==sid]==[x for x in first['stores']['agenda'] if x['studentId']==sid]
   if state!='ativo':
    route('/aluno/'+sid);expect(q.get_by_role('heading',name='Aluno '+state)).to_be_visible()
    route('/agenda');form=q.get_by_role('heading',name='Agendar sessão').locator('..');assert sid not in form.locator('select option').evaluate_all('(o)=>o.map(x=>x.value)')
   note('status '+state,{'persistido':m['status'],'motivo':m['statusReason'],'historico_intacto':True,'agenda_intacta':True})
  # Prescrição em desktop, tablet e smartphone; filtro por situação e Modo Aluno.
  sid=ids[names[0]];pres=next(x for x in first['stores']['prescriptions'] if x['studentId']==sid)
  for width in [390,768,1366]:
   q.set_viewport_size({'width':width,'height':900});route('/prescricao?student='+sid+'&prescriptionId='+pres['id']);expect(q.locator('#eg-presc-name')).to_have_value(pres['name']);q.screenshot(path=str(OUT/f'prescricao-{width}.png'));note('prescricao '+str(width),{'ficha':pres['name']})
  # Remoção exclusiva e restauração do backup demonstrativo em contexto isolado.
  route('/settings');btn('Remover alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos removidos. Dados reais preservados.')).to_be_visible(timeout=25000);last=snap();assert last['legacy']==before['legacy'];assert last['stores']==before['stores'];note('remoção exclusiva',{'real_preservado':True,'stores_iguais_ao_snapshot_anterior':True})
  # Restaurar em contexto separado, nunca sobre o cadastro de controle.
  q2=b.new_page(accept_downloads=True);q2.on('pageerror',lambda e:result['errors'].append(str(e)));q2.goto(APP.as_uri()+'#/settings');q2.get_by_role('button',name='Gerenciar módulos e backup').click();q2.locator('input[type=file][accept*="json"]').first.set_input_files(str(demo_json));expect(q2.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q2.get_by_role('button',name='Confirmar restauração integral').click();expect(q2.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000);q2.reload();q2.goto(APP.as_uri()+'#/personal-local');expect(q2.locator('tbody tr')).to_have_count(3);restored=q2.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())');assert restored['counts']==demo['counts'];note('restauração isolada e reabertura',restored['counts']);q2.close()
 except Exception as e:
  result['failure']=str(e);traceback.print_exc();q.screenshot(path=str(OUT/'failure.png'))
 finally:b.close()
(OUT/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));raise SystemExit(2 if result.get('failure') or result['errors'] else 0)

"""AUD216: reproduções objetivas após correções, dados reais sintéticos e demo isolados."""
import json,hashlib,re,sys
from pathlib import Path
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
import fitz
app=Path(sys.argv[1]).resolve();out=Path('output/r230/aud216');out.mkdir(parents=True,exist_ok=True)
r={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'cases':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},accept_downloads=True);q=c.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda e:r['errors'].append(e.text) if e.type=='error' else None);q.on('dialog',lambda d:d.accept());q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(250)
 def btn(n):return q.get_by_role('button',name=n,exact=True)
 def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def note(id,observed):
  r['cases'].append({'id':id,'status':'PASS','observed':observed});q.screenshot(path=str(out/(id+'.png')),full_page=True);print(id,observed,flush=True)
 def scope(s):q.get_by_label('Escopo dos dados').select_option(s);q.wait_for_timeout(300)
 def printing(button,name):
  with q.expect_popup() as pop:btn(button).click()
  x=pop.value;x.wait_for_load_state();x.pdf(path=str(out/name),format='A4',print_background=True);txt=''.join(z.get_text() for z in fitz.open(out/name));x.close();return txt
 try:
  route('/home');expect(q.get_by_text('Comece em três passos')).to_be_visible();assert all(q.get_by_role('link',name=n,exact=True).count() for n in ['Cadastrar aluno','Criar ou associar ficha','Iniciar treinamento']);btn('Dispensar orientação').click();expect(q.get_by_text('Comece em três passos')).to_have_count(0);note('AUD216-15','Três links reais e dispensa funcional.')
  route('/personal-local');btn('+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Real Teste');btn('Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();rid=snap()['legacy']['rows'][0]['student']['id']
  route('/treinos?student='+rid);expect(q.get_by_text('Nenhuma ficha de treino disponível.',exact=True)).to_be_visible();link=q.get_by_role('link',name='Criar ficha',exact=True);assert rid in link.get_attribute('href');link.click();expect(q.locator('#eg-presc-stu')).to_have_value(rid);note('AUD216-01','Criar ficha mantém UUID; ferramentas avulsas identificadas.')
  route('/settings');assert q.get_by_role('heading').first.inner_text()=='Configurações';note('AUD216-03','Título Configurações precede módulos/backup/demos.')
  expect(q.get_by_text('Nenhuma cópia integral validada no histórico local.',exact=True)).to_be_visible();btn('Gerenciar módulos e backup').click()
  with q.expect_download() as dd:btn('Exportar backup completo').click()
  expect(q.get_by_text('Backup concluído e guardado no histórico.',exact=True)).to_be_visible(timeout=20000);expect(q.get_by_text(re.compile('Última cópia local validada: 24/12/2026'))).to_be_visible();expect(q.get_by_text(re.compile('Última exportação manual solicitada'))).to_be_visible();note('AUD216-16','Última cópia validada aparece somente após exportação real e registro local.')
  btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=25000)
  bk=snap();sid=next(x['student']['id'] for x in bk['legacy']['rows'] if x['student']['name']=='Gabriel Martins');pr=next(x for x in bk['stores']['prescriptions'] if x['studentId']==sid)
  route('/home');expect(q.get_by_label('Escopo dos dados')).to_have_value('real');assert q.locator('.eg-kpi-value').all_text_contents()[0]=='1';scope('all');expect(q.get_by_text('Inclui dados demonstrativos',exact=True)).to_be_visible();assert q.locator('.eg-kpi-value').all_text_contents()[0]=='4';note('AUD216-02','1 real padrão, 4 todos; aviso explícito.')
  scope('demo');expect(q.get_by_text('Modo demonstração',exact=True)).to_be_visible();assert q.get_by_role('link',name='Gerenciar exemplos').count()==1;note('AUD216-14','Escopo demo sinalizado, gerenciamento acessível.')
  route('/evolucao');scope('demo');expect(q.get_by_text('90,4%',exact=True)).to_be_visible();note('AUD216-06','90,4% na evolução, decimal PT-BR.')
  expect(q.locator('[data-eg-real-volume] .eg-kpi-value')).to_have_text('457,3 t');assert q.locator('[data-eg-real-volume] .eg-kpi-value').get_attribute('title')=='457.300,8 kg';note('AUD216-10','Volume abreviado e valor integral preservado.')
  scope('real');txt=printing('PDF Evolução','evolucao-real.pdf');assert 'Alunos reais' in txt and '1 aluno(s)' in txt and 'Iniciante' not in txt and 'Objetivo:' not in txt and 'Mariana Oliveira' not in txt,txt[:1000];note('AUD216-07','PDF real consolidado sem metadado individual e inclui quantidade/escopo.')
  scope('demo');txt=printing('PDF Muscular','muscular-demo.pdf');assert 'Alunos demonstrativos' in txt and 'Quadríceps' in txt and '3 aluno(s)' in txt
  btn('PDF Aderência').click();m=q.locator('[data-eg-pdf-preview-modal=true]');expect(m).to_be_visible()
  with q.expect_download() as dl:m.get_by_role('button',name='Baixar PDF',exact=True).click()
  f=out/'aderencia-demo.pdf';dl.value.save_as(f);txt=''.join(z.get_text() for z in fitz.open(f));assert '90,4%' in txt and '3 aluno(s)' in txt and 'Real Teste' not in txt
  m.get_by_role('button',name='Fechar',exact=True).click()
  route('/treinos?student='+sid);expect(q.get_by_text(re.compile('Método: Pirâmide crescente'))).to_be_visible();note('AUD216-04','Rótulo profissional de método.')
  history=q.locator('[data-eg-exercise-history]');expect(history).to_contain_text(re.compile(r'Última execução \(\d{2}/\d{2}/\d{4}\)'));note('AUD216-05',history.inner_text())
  assert q.get_by_label('Selecionar dia do treino').count()==1 and q.get_by_label('Dias da divisão').count()==0;note('AUD216-08','Um seletor de divisão acessível.')
  route('/personal-local');scope('demo');badge=q.locator('.eg-demo-badge').first;rect=badge.bounding_box();cell=badge.locator('..').bounding_box();assert rect['width']<cell['width']*.6;note('AUD216-11',{'selo':rect['width'],'celula':cell['width']})
  row=q.locator('tbody tr').first;links=row.locator('[data-label="Ações"] a');a,z=[links.nth(i).bounding_box() for i in [0,1]];assert abs(a['y']-z['y'])<3 and min(a['height'],z['height'])>=44;note('AUD216-13',{'perfil':a,'treinar':z})
  route('/prescricao?student='+sid+'&prescriptionId='+pr['id']);expect(q.get_by_role('button',name=re.compile('Editar dados da ficha'))).to_be_visible();assert not q.locator('#eg-presc-name').is_visible();q.get_by_role('button',name=re.compile('Editar dados da ficha')).click();expect(q.locator('#eg-presc-name')).to_have_value(pr['name']);note('AUD216-09','Metadados recolhidos em ficha salva mobile, editáveis novamente.')
  q.set_viewport_size({'width':1366,'height':900});cad=q.get_by_label('Cadência',exact=True).first;expect(cad).to_be_visible();val=cad.input_value();m=cad.evaluate('e=>{let c=document.createElement("canvas").getContext("2d");c.font=getComputedStyle(e).font;return {width:e.clientWidth,padding:parseFloat(getComputedStyle(e).paddingLeft)+parseFloat(getComputedStyle(e).paddingRight),text:c.measureText(e.value).width}}');assert m['width']-m['padding']>=m['text'],m;note('AUD216-12',{'valor':val,**m})
 except Exception as e:r['failure']=str(e);q.screenshot(path=str(out/'failure.png'),full_page=True);raise
 finally:(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));b.close()
assert not r['errors'],r['errors']

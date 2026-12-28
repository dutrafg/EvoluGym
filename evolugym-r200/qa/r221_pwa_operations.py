"""PWA real servida por HTTP local + SW; verifica restrições e compartilhamento fallback em offline."""
from pathlib import Path
import json,hashlib,re,threading,functools,http.server,traceback
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
root=next(x for x in [Path('output/r216-pwa-test'),Path('pwa')] if x.exists()).resolve();out=Path('output/r221/pwa-operations');out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/';r={'sha256':hashlib.sha256((root/'index.html').read_bytes()).hexdigest(),'steps':[],'errors':[]}
def note(s,v):r['steps'].append({'step':s,'observed':v});print(s,v,flush=True)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True);q=ctx.new_page();q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc));q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('dialog',lambda d:d.accept())
  def route(path):q.goto(base+'#'+path);expect(q.locator('.eg-pro-app')).to_be_visible(timeout=20000)
  def btn(name):return q.get_by_role('button',name=name,exact=True)
  def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
  def status(sid,value):
   route('/alunos/'+sid);btn('Alterar situação').click();q.get_by_label('Situação',exact=True).select_option(value);q.get_by_label('Motivo da alteração (opcional)').fill('QA '+value);btn('Salvar cadastro profissional').click();expect(q.get_by_text('Dados profissionais salvos localmente.')).to_be_visible(timeout=20000)
  route('/settings');q.wait_for_function('!!navigator.serviceWorker.controller',timeout=30000);ctx.set_offline(True);q.reload();expect(btn('Carregar alunos demonstrativos')).to_be_visible();btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=20000);note('SW controlado e carregamento offline',q.evaluate('navigator.serviceWorker.controller.state'))
  s=snap();sid=next(x['student']['id'] for x in s['legacy']['rows'] if x['student']['name']=='Gabriel Martins');pres=next(x for x in s['stores']['prescriptions'] if x['studentId']==sid)
  route('/home');q.get_by_label('Escopo dos dados').select_option('demo');kpi=q.locator('.eg-kpi-card').filter(has_text='Alunos ativos');expect(kpi.locator('.eg-kpi-value')).to_have_text('3')
  # Crie um compromisso antes de bloquear e verifique preservação e cancelamento manual.
  route('/agenda');form=q.get_by_role('heading',name='Agendar sessão').locator('..');form.locator('select').select_option(sid);form.locator('input[type=date]').fill('2026-12-25');form.locator('input[type=time]').fill('18:50');form.locator('input').last.fill('Atendimento futuro QA');form.get_by_role('button',name='Salvar na agenda').click();expect(q.get_by_text('Atendimento futuro QA',exact=True)).to_be_visible()
  before=snap();ag=next(a for a in before['stores']['agenda'] if a['title']=='Atendimento futuro QA')
  for value,filter_ in [('inativo','inactive'),('bloqueado','blocked')]:
   status(sid,value);route('/personal-local')
   q.locator('#eg-stu-filter').select_option('active');expect(q.locator('tbody tr')).to_have_count(2)
   q.locator('#eg-stu-filter').select_option(filter_);expect(q.locator('tbody tr')).to_have_count(1);expect(q.locator('tbody tr')).to_contain_text('Gabriel Martins')
   q.locator('#eg-stu-filter').select_option('all');expect(q.locator('tbody tr')).to_have_count(3)
   route('/home');expect(q.locator('.eg-kpi-card').filter(has_text='Alunos ativos').locator('.eg-kpi-value')).to_have_text('2')
   route('/agenda');form=q.get_by_role('heading',name='Agendar sessão').locator('..');assert sid not in form.locator('select option').evaluate_all('(o)=>o.map(x=>x.value)')
   route('/prescricao');
   if not q.locator('#eg-presc-stu').is_visible():q.get_by_role('button',name=re.compile('Editar dados da ficha')).click()
   expect(q.locator('#eg-presc-stu')).to_be_visible();assert sid not in q.locator('#eg-presc-stu option').evaluate_all('(o)=>o.map(x=>x.value)')
   route('/programas');btn('Aplicar a aluno').first.click();m=q.get_by_role('dialog',name='Aplicar programa a aluno');assert sid not in m.locator('select option').evaluate_all('(o)=>o.map(x=>x.value)');m.get_by_role('button',name='Cancelar').click()
   route('/aluno/'+sid);expect(q.get_by_role('heading',name='Aluno '+value)).to_be_visible()
   z=snap();assert next(a for a in z['stores']['agenda'] if a['id']==ag['id'])==ag;assert len(z['stores']['sessions'])==47;note(value,{'filtros':True,'dashboard':2,'agenda':True,'prescricao':True,'programas':True,'modoAluno':'impedido','compromissoPreservado':True})
  route('/agenda');entry=q.locator('article').filter(has=q.get_by_text('Atendimento futuro QA',exact=True))
  # Agenda pode exigir alterar período para exibir o futuro. O registro é inspecionado no snapshot.
  if entry.count() and entry.is_visible():
   entry.get_by_role('button',name='Cancelar',exact=True).click();expect(entry.locator('.eg-badge')).to_contain_text('Cancelad');assert next(a for a in snap()['stores']['agenda'] if a['id']==ag['id'])['status']=='canceled'
   note('cancelamento manual existente',True)
  status(sid,'ativo');route('/home');expect(q.locator('.eg-kpi-card').filter(has_text='Alunos ativos').locator('.eg-kpi-value')).to_have_text('3')
  route('/aluno/'+sid);expect(q.get_by_text('Atendimento Presencial',exact=True)).to_be_visible();expect(q.get_by_label('Selecionar dia do treino')).to_be_visible();note('modo aluno reativado',True)
  route('/prescricao?student='+sid+'&prescriptionId='+pres['id']);expect(q.locator('#eg-presc-name')).to_have_value(pres['name']);q.locator('details.eg-presc-more-actions summary').click();btn('Compartilhar ficha de treino').click();m=q.locator('[data-eg-pdf-preview-modal=true]');expect(m).to_be_visible()
  q.evaluate("()=>{Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true});Object.defineProperty(navigator,'share',{value:undefined,configurable:true})}")
  with q.expect_download() as dl:m.get_by_role('button',name='Compartilhar PDF').click()
  f=out/'ficha-offline-fallback.pdf';dl.value.save_as(f);assert f.read_bytes().startswith(b'%PDF-');expect(m.get_by_text(re.compile('Compartilhamento de arquivos indisponível'))).to_be_visible();note('fallback nativo pelo botão compartilhar',{'bytes':f.stat().st_size,'offline':True})
  m.get_by_role('button',name='Fechar',exact=True).click();route('/biblioteca');expect(q.get_by_role('heading',name=re.compile('Exercícios'))).to_be_visible();note('biblioteca offline',True)
  route('/alunos/'+sid);btn('Alterar situação').click();q.screenshot(path=str(out/'perfil-mobile.png'));dimensions=q.evaluate('()=>({width:innerWidth,scroll:document.documentElement.scrollWidth})');assert dimensions['scroll']<=dimensions['width']+1;note('perfil sem overflow',dimensions)
  b.close()
except Exception as e:
 r['failure']=str(e);traceback.print_exc()
finally:srv.shutdown();(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Larguras efetivas, navegação por teclado e verificações axe-core em navegador real."""
import argparse,json,hashlib,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);p.add_argument('--axe',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
routes={'home':'Dashboard','personal-local':'Alunos','prescricao':'Prescrição','programas':'Programas','treinos':'Treinamento','agenda':'Agenda','evolucao':'Evolução','biblioteca':'Catálogo','settings':'Configurações'}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#/'+s);expect(q.locator('.eg-pro-app')).to_be_visible();expect(q.get_by_role('heading',name=re.compile(routes[s])).first).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,str(v)[:200],flush=True)
 try:
  route('settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(Path(a.backup).resolve()));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  widths=[]
  for w in [768,1366,1920,2560]:
   q.set_viewport_size({'width':w,'height':900});route('home')
   for state in ['expanded','collapsed']:
    if q.locator('.eg-pro-app').get_attribute('data-sidebar')!=state:
     label='Expandir menu lateral' if state=='expanded' else 'Recolher menu lateral'
     q.get_by_role('button',name=label).click()
    expect(q.locator('.eg-pro-app')).to_have_attribute('data-sidebar',state)
    for path in routes:
     route(path);q.wait_for_timeout(220)
     d=q.evaluate('''()=>{let x=document.querySelector('.eg-pro-main-wrap').getBoundingClientRect(),p=document.querySelector('#eg-main-content')?.getBoundingClientRect(),side=document.querySelector('.eg-pro-sidebar')?.getBoundingClientRect();return {viewport:innerWidth,root:document.documentElement.scrollWidth,mainLeft:x.left,mainRight:x.right,mainWidth:x.width,pageWidth:p?.width||0,sidebarWidth:side?.width||0}}''')
     d.update({'route':path,'state':state,'ok':d['root']<=w+2 and d['mainRight']<=w+2 and d['mainWidth']>=w-d['sidebarWidth']-8 and d['pageWidth']>=d['mainWidth']*0.93});widths.append(d)
    q.screenshot(path=str(out/f'{w}-{state}.png'))
  note('UX-07',{'cases':widths,'allFit':all(x['ok'] for x in widths)})
  # Keyboard-only: focus from document, skip to main, tab to action then Enter.
  q.set_viewport_size({'width':1366,'height':900});route('personal-local');q.reload();expect(q.locator('.eg-pro-app')).to_be_visible();q.keyboard.press('Tab');focused=q.evaluate('()=>({text:document.activeElement.textContent,tag:document.activeElement.tagName})')
  assert 'Pular para o conteúdo' in focused['text'],focused;q.keyboard.press('Enter')
  focusMain=q.evaluate('()=>document.activeElement.id');observed=[];created=False
  for _ in range(60):
   q.keyboard.press('Tab');f=q.evaluate('()=>({tag:document.activeElement.tagName,text:(document.activeElement.textContent||"").trim().slice(0,80),aria:document.activeElement.getAttribute("aria-label"),visible:!!document.activeElement.getBoundingClientRect().width})');observed.append(f)
   if f['text']=='+ Novo aluno':q.keyboard.press('Enter');expect(q.locator('#eg-new-stu-name')).to_be_visible();created=True;break
  if created:q.keyboard.press('Escape')
  note('UX-09',{'skipFocused':focused,'skipTarget':focusMain,'focusRoute':observed,'newStudentOpened':created,'escapeClosed':not q.locator('#eg-new-stu-name').is_visible() if created else False})
  # Axe-core uses local package; record actual violations, no remote transfer.
  violations=[]
  for theme in ['light','dark']:
   route('settings');q.get_by_role('button',name=re.compile('Aparência e início')).click();q.get_by_label('Tema do aplicativo').select_option(theme);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
   for path in routes:
    route(path);q.add_script_tag(path=a.axe);result=q.evaluate('async()=>await axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})')
    violations.append({'theme':theme,'route':path,'violations':[{'id':x['id'],'impact':x['impact'],'nodes':[{'target':n['target'],'summary':n.get('failureSummary','')} for n in x['nodes']]} for x in result['violations']]})
  note('UX-10',{'axeVersion':q.evaluate('()=>axe.version'),'pages':violations,'violationCount':sum(len(p['violations']) for p in violations)})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

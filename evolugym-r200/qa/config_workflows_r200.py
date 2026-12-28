from ui_r210 import open_catalog,presc_action
"""Preferências por interface, persistência e efeito real; som/vibração instrumentados sem emissão física."""
import argparse,json,hashlib,re,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 q.add_init_script("""window.qaAlert={sound:0,vibration:0};Object.defineProperty(navigator,'vibrate',{configurable:true,value:()=>{qaAlert.vibration++;return true}});window.AudioContext=class{constructor(){this.currentTime=0;this.destination={}}createOscillator(){return {frequency:{},connect(){},start(){qaAlert.sound++},stop(){}}}createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}close(){}};""")
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def section(n):route('/settings');q.reload();q.get_by_role('button',name=re.compile(re.escape(n))).first.click();expect(q.get_by_role('heading',name=n,exact=True)).to_be_visible()
 def save():q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload()
 def conf():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup()).settings')
 def rows(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 try:
  section('Aparência e início');q.get_by_label('Tema do aplicativo').select_option('light');q.get_by_label('Densidade visual').select_option('compact');save();assert conf()['appTheme']=='light' and conf()['uiDensity']=='compact';assert q.evaluate('()=>document.documentElement.dataset.egTheme')=='light'
  section('Aparência e início');q.get_by_label('Tema do aplicativo').select_option('dark');q.get_by_label('Densidade visual').select_option('comfortable');save();assert conf()['appTheme']=='dark' and q.evaluate('()=>document.documentElement.dataset.egTheme')=='dark'
  note('CFG-03',{'themes':['light','dark'],'densities':['compact','comfortable'],'reloadApplied':True})
  section('Treino')
  for label,value in [('Séries efetivas','4'),('Repetições padrão','11'),('Descanso padrão (s)','75'),('Séries preparatórias','1')]:q.get_by_label(label,exact=True).fill(value)
  q.get_by_label(re.compile('Cadência padrão')).fill('2-1-2-0');q.get_by_role('checkbox',name=re.compile('Sugerir preenchimento')).uncheck();save()
  section('Estatísticas');q.get_by_label('Fórmula de estimativa de 1RM').select_option('lombardi');per=q.get_by_label('Período padrão de análise');per.select_option('90');save()
  c=conf();assert [c['sets'],c['reps'],c['rest'],c['warmupSets'],c['cadence'],c['statsPeriod'],c['oneRmFormula']]==[4,11,75,1,'2-1-2-0',90,'lombardi']
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Config QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();pk=open_catalog(q,"prescricao");pk.locator('select').first.select_option('Peitoral');item=pk.locator('[data-catalog-id]').first;name=item.locator('strong').inner_text();item.get_by_role('button',name='Adicionar '+name,exact=True).click();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();doc=rows('prescriptions')[0];sets=doc['days'][0]['exercises'][-1]['sets'];actual={'working':sum(x['type']=='trabalho' for x in sets),'warmup':sum(x['type'] in ['aquecimento','preparatoria'] for x in sets),'reps':sorted(set(str(x['reps']) for x in sets if x['type']=='trabalho')),'rest':sorted(set(x['rest'] for x in sets if x['type']=='trabalho')),'cadence':sorted(set(x['cadence'] for x in sets if x['type']=='trabalho'))}
  route('/evolucao');expect(q.get_by_label('Período de análise')).to_have_value('90')
  note('CFG-05',{'stored':[4,11,75,1,'2-1-2-0',90,'lombardi'],'actualNewPrescription':actual,'periodApplied':True,'formulaApplied':'lombardi' in q.locator('.eg-pro-header').inner_text()})
  section('Temporizadores e alertas');q.get_by_label('Duração padrão do descanso (s)').fill('45');q.get_by_label('Referência do cronômetro de execução (s)').fill('120');q.get_by_role('checkbox',name='Sinal sonoro ao encerrar o descanso').check();q.get_by_role('checkbox',name=re.compile('Vibração ao encerrar')).check();q.get_by_role('checkbox',name=re.compile('Exibir aviso visual')).check();save()
  section('Equipamentos');q.get_by_label('Peso padrão da barra (kg)').fill('10');q.get_by_label(re.compile('Anilhas disponíveis')).fill('5;2.5');save();assert conf()['equipment']['bar']==10
  route('/aluno/'+sid);timer=q.get_by_role('heading',name='Descanso',exact=True).locator('../..');expect(timer.get_by_text('00:45',exact=True)).to_be_visible();q.clock.install();q.clock.pause_at(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=1));timer.get_by_role('button',name='Iniciar',exact=True).evaluate('(x)=>x.click()');q.clock.fast_forward(45000);expect(timer.get_by_text('00:00',exact=True)).to_be_visible();counts=q.evaluate('()=>qaAlert');q.clock.resume();alert=q.get_by_text(re.compile('Descanso concluído|Descanso finalizado|Descanso encerrado')).count()>0
  plates=q.get_by_label(re.compile('Carga alvo em kg'));plates.fill('25');expect(q.get_by_text(re.compile('Total montado: 25 kg'))).to_be_visible()
  note('CFG-06',{'restApplied':45,'timerSoundCalled':counts['sound'],'vibrationCalled':counts['vibration'],'visualAlert':alert,'referenceConfigured':conf()['executionTimerDefault'],'referenceRendered':q.get_by_text('Referência de execução: 02:00 (não interrompe automaticamente).',exact=True).is_visible(),'platesApplied':True,'physicalAlert':'MANUAL'})
  section('Temporizadores e alertas');q.get_by_role('checkbox',name='Sinal sonoro ao encerrar o descanso').uncheck();q.get_by_role('checkbox',name=re.compile('Vibração ao encerrar')).uncheck();q.get_by_role('checkbox',name=re.compile('Exibir aviso visual')).uncheck();save()
  route('/aluno/'+sid);timer=q.get_by_role('heading',name='Descanso',exact=True).locator('../..');q.clock.pause_at(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=5));timer.get_by_role('button',name='Iniciar',exact=True).evaluate('(x)=>x.click()');q.clock.fast_forward(45000);expect(timer.get_by_text('00:00',exact=True)).to_be_visible();assert q.evaluate('()=>qaAlert')=={'sound':0,'vibration':0} and q.get_by_text('Descanso concluído.',exact=True).count()==0;q.clock.resume()
  note('CFG-06 desativado',{'audioCalls':0,'vibrationCalls':0,'visualHidden':True})
  # Reset cancellation and section restore are non-destructive to prescription.
  section('Treino');c=conf();q.get_by_role('button',name='Restaurar tudo…').click();q.get_by_role('button',name='Cancelar',exact=True).click();assert conf()==c and rows('prescriptions')[0]==doc
  q.get_by_role('button',name='Restaurar padrões desta seção').click();expect(q.get_by_label('Séries efetivas',exact=True)).not_to_have_value('4');q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload();assert rows('prescriptions')[0]==doc
  note('CFG-10',{'cancelPreserved':True,'sectionReset':True,'dataPreserved':True})
  # Settings in real emulated widths, theme changes and interaction with list, no overflow.
  cases=[]
  for width in [390,768]:
   q.set_viewport_size({'width':width,'height':844})
   for theme in ['light','dark']:
    section('Aparência e início');q.get_by_label('Tema do aplicativo').select_option(theme);save();section('Treino');obs=q.evaluate('()=>({theme:document.documentElement.dataset.egTheme,width:innerWidth,scroll:document.documentElement.scrollWidth})');assert obs['theme']==theme and obs['width']==width and obs['scroll']<=width+2
    q.screenshot(path=str(out/f'cfg-{width}-{theme}.png'));cases.append(obs)
  note('CFG-12',{'cases':cases,'interaction':True})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

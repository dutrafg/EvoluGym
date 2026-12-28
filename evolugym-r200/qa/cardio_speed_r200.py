from ui_r210 import open_catalog,presc_action
"""Cardio com distância/tempo/velocidade derivada, preenchimento e unidades sem transformar volume de musculação."""
import argparse,json,hashlib,re,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def rows(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def units(weight,dist):
  route('/settings');q.get_by_role('button',name=re.compile('Unidades e idioma')).click();q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)')).select_option(weight);q.locator('select').filter(has=q.get_by_role('option',name='Quilômetros (km)')).select_option(dist);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload()
 def pdf(button,name):
  with q.expect_popup() as pop:button.click()
  page=pop.value;page.wait_for_load_state();file=out/(name+'.pdf');page.pdf(path=str(file),format='A4',print_background=True);text=' '.join(subprocess.check_output(['pdftotext','-layout',str(file),'-'],text=True).split());page.close();return text
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Cardio velocidade QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Cardio QA');q.get_by_role('button',name='Remover',exact=True).click();pk=open_catalog(q,"prescricao");pk.locator('select').first.select_option('Cardiovascular');item=pk.locator('[data-catalog-id]').first;name=item.locator('strong').inner_text();item.get_by_role('button',name='Adicionar '+name,exact=True).click();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();doc=rows('prescriptions')[0]
  times=[(1200,2.5,7.5),(600,1.5,9)]
  for idx,(sec,km,speed) in enumerate(times):
   route('/aluno/'+sid);card=q.locator('.eg-focus-set-card').first
   if idx:
    card.get_by_role('button',name='Usar última execução').click();expect(card.get_by_label('Duração (s)')).to_have_value('1200');expect(card.get_by_label('Distância (km)')).to_have_value('2.5')
   card.get_by_label('Duração (s)').fill(str(sec));card.get_by_label('Distância (km)').fill(str(km));expect(card.locator('[data-eg-cardio-speed]')).to_have_attribute('data-eg-cardio-speed',str(speed));card.get_by_role('button',name='Concluir série').click();q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  ss=sorted(rows('sessions'),key=lambda x:x['startedAt']);actual=[{k:x['exercises'][0]['sets'][0][k] for k in ['durationSec','distanceKm','speedKmh','volumeKg']} for x in ss];assert actual==[{'durationSec':1200,'distanceKm':2.5,'speedKmh':7.5,'volumeKg':0},{'durationSec':600,'distanceKm':1.5,'speedKmh':9,'volumeKg':0}]
  assert rows('prescriptions')[0]==doc
  note('TRE-10',{'recorded':actual,'prefillCardio':True,'prescriptionPreserved':True})
  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','0');expect(q.locator('[data-eg-cardio-mean]')).to_have_attribute('data-eg-cardio-mean','8');card=q.locator('article.eg-kpi-card').filter(has=q.get_by_text('Cardio executado',exact=True));expect(card).to_contain_text('30 min');expect(card).to_contain_text('4 km');expect(card).to_contain_text('8 km/h')
  kmText=card.inner_text();text=pdf(q.get_by_role('button',name='PDF Evolução',exact=True),'cardio-evolucao');assert '30 min' in text and '4 km' in text
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Histórico',exact=True).click();detail=q.locator('[data-session-id="'+ss[1]['id']+'"]');detail.locator(':scope > summary').click();expect(detail).to_contain_text('9 km/h');native=pdf(detail.get_by_role('button',name='PDF da sessão executada'),'cardio-sessao');assert '9 km/h' in native,native
  units('lb','mi');route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);expect(q.locator('[data-eg-cardio-mean]')).to_have_attribute('data-eg-cardio-mean','8');expect(card).to_contain_text('4,97 mph');miText=card.inner_text();assert rows('sessions')==sorted(ss,key=lambda x:x['id']) or sorted(rows('sessions'),key=lambda x:x['startedAt'])==ss
  miPdf=pdf(q.get_by_role('button',name='PDF Evolução',exact=True),'cardio-evolucao-mi');assert '2,49 mi' in miPdf and 'lb / mi' in miPdf,miPdf
  note('PDF imperial cardio',{'distanceKm':4,'distanceMi':2.49,'native':True})
  note('EVO-08',{'durationMin':30,'distanceKm':4,'speedKmh':8,'forceVolume':0,'metricText':kmText,'imperialText':miText,'speedMph':4.97,'nativeSessionPdf':True,'nativeEvolutionPdf':True,'canonicalUnchanged':True})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

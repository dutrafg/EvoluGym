from ui_r210 import open_catalog,presc_action
"""10 grupos, repetições, recordes de período, unidades e secundários com oráculo do catálogo R191."""
import argparse,json,hashlib,re,collections,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def rows(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def stats():
  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(sid);q.get_by_text('Estatísticas realizadas e recordes',exact=True).click();expect(q.locator('[data-eg-record-table]')).to_be_visible()
 def units(w,d):
  route('/settings');q.get_by_role('button',name=re.compile('Unidades e idioma')).click();q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)')).select_option(w);q.locator('select').filter(has=q.get_by_role('option',name='Quilômetros (km)')).select_option(d);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload()
 try:
  base=b.new_page();base.goto(Path('EvoluGym-R191-CANDIDATA.html').resolve().as_uri()+'#/biblioteca');base.wait_for_function('typeof egProCatalogService!=="undefined"');catalog=base.evaluate('()=>egProCatalogService.getAll([])');base.close();groups=['Peitoral','Costas','Ombros','Bíceps','Tríceps','Quadríceps','Posteriores de coxa','Glúteos','Panturrilhas','Abdômen']
  chosen=[next(x for x in catalog if x['source']=='core' and x['muscle']==g and x['block']!='cardiovascular' and not any(x.get(k) for k in ['assisted','bodyweight','isometric','unilateral'])) for g in groups]
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Dez grupos QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Dez grupos QA');q.get_by_role('button',name='Remover',exact=True).click();pk=open_catalog(q,"prescricao")
  for ex in chosen:
   pk.locator('input[type=search],#eg-cat-search').first.fill(ex['name']);pk.locator('select').first.select_option(ex['muscle']);row=pk.locator('[data-catalog-id="'+ex['id']+'"]');expect(row).to_be_visible();row.get_by_role('button',name='Adicionar '+ex['name'],exact=True).click()
  for table in q.locator('table.eg-table').all():
   while table.locator('tbody tr').count()>1:table.get_by_role('button',name='Remover série').last.click()
   row=table.locator('tbody tr').first;row.get_by_label('Tipo da série').select_option('trabalho');row.locator('td').nth(2).locator('input').fill('10');row.locator('td').nth(3).locator('input').first.fill('20')
  q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();doc=rows('prescriptions')[0]
  for idx,(weight,reps) in enumerate([(20,10),(25,8)]):
   route('/aluno/'+sid)
   for i in range(10):
    expect(q.get_by_text(re.compile('Exercício '+str(i+1)+'/10:'))).to_be_visible();card=q.locator('.eg-focus-set-card').first;card.get_by_label(re.compile('Carga')).fill(str(weight));card.get_by_label('Reps').fill(str(reps));card.get_by_role('button',name='Concluir série').click()
   q.get_by_role('button',name='Concluir sessão').click();q.wait_for_function('async n=>(await __EG_PRO__.getAll("sessions")).length===n',arg=idx+1);expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  ss=rows('sessions');direct={g:2 for g in groups};secondary=collections.Counter()
  for ex in chosen:
   for group in set(ex['secondaryMuscles']):
    if group.casefold()!=ex['muscle'].casefold():secondary[group]+=2
  for s in ss:
   for ex in s['exercises']:
    ref=next(x for x in chosen if x['id']==ex['executedCatalogId']);assert ex['secondaryMuscles']==ref['secondaryMuscles']
  stats();expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume','4000')
  details=q.locator('details').filter(has=q.get_by_text('Estatísticas realizadas e recordes',exact=True))
  expected={'Sessões concluídas':'2','Séries efetivas':'20','Repetições registradas':'180','Frequência semanal real':'0,5x/sem','Melhores cargas acima da inicial':'10'}
  for label,value in expected.items():expect(details.locator('article.eg-kpi-card').filter(has=q.get_by_text(label,exact=True)).locator('.eg-kpi-value')).to_have_text(value)
  table=q.locator('[data-eg-record-table] tbody tr');expect(table).to_have_count(10);recordRows=[row.locator('td').all_text_contents() for row in table.all()];assert all(x[2]=='25 kg' and x[3]=='10 → 8' and x[5]=='2' for x in recordRows)
  note('EVO-04',{'kpis':expected,'renderedRecords':recordRows,'volumeKg':4000})
  mtable=q.locator('[data-eg-muscle-actual] tbody tr');actual={a[0]:[int(a[1]),int(a[2])] for a in [row.locator('td').all_text_contents() for row in mtable.all()]};oracle={g:[direct.get(g,0),secondary.get(g,0)] for g in set(groups)|set(secondary)}
  assert actual==oracle,(actual,oracle);assert 'não uma medida de estímulo' in details.inner_text()
  with q.expect_popup() as pop:q.get_by_role('button',name='PDF Evolução',exact=True).click()
  page=pop.value;page.wait_for_load_state();file=out/'muscles-real.pdf';page.pdf(path=str(file),format='A4',print_background=True);txt=' '.join(subprocess.check_output(['pdftotext','-layout',str(file),'-'],text=True).split());page.close()
  assert all(group in txt for group in groups) and 'Participação secundária' in txt and 'não somar às diretas' in txt,txt[-2000:]
  note('EVO-07',{'actual':actual,'oracle':oracle,'directGroups':len(direct),'directSeries':sum(direct.values()),'secondaryNotSummed':True,'snapshotMetadata':True,'catalogOracle':'R191','nativePdfTenGroups':True})
  # Formula and units change display only, never canonical snapshot or ficha.
  first_rm=recordRows[0][4];q.locator('[data-eg-record-table]').screenshot(path=str(out/'records-kg.png'))
  units('lb','mi');route('/settings');q.get_by_role('button',name=re.compile('^Estatísticas')).click();q.get_by_label('Fórmula de estimativa de 1RM').select_option('brzycki');q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload()
  stats();text=q.locator('[data-eg-record-table] tbody tr').first.locator('td').all_text_contents();assert 'lb' in text[2] and 'lb' in text[4] and 'brzycki' in q.locator('.eg-pro-header').inner_text()
  # rounded formatting tolerance; independent reference 25kg * 36/(37−8), converted to lb.
  number=lambda x:float(re.search(r'\d+(?:,\d+)?',x).group(0).replace(',','.'))
  expected_rm=25*36/(37-8)*2.20462;assert abs(number(text[4])-expected_rm)<0.4 and abs(number(text[2])-25*2.20462)<0.2,(text,expected_rm)
  assert rows('sessions')==ss and rows('prescriptions')[0]==doc
  note('EVO-15',{'formulaBefore':'epley','initial1RM':first_rm,'formulaAfter':'brzycki','actualPounds':number(text[4]),'expectedPounds':expected_rm,'weightsCanonical':True,'units':'lb/mi'})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

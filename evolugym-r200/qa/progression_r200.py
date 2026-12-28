"""Sugestões dos modelos com histórico real; recusar/aprovar explicitamente, versão e sessão preservadas."""
import argparse,json,hashlib,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def rows(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def session(reps,rir=None):
  prior=len(rows('sessions'));route('/aluno/'+sid);expect(q.locator('.eg-focus-set-card')).to_have_count(3)
  for idx,count in enumerate(reps):
   card=q.locator('.eg-focus-set-card').nth(idx);card.get_by_label(re.compile('Carga')).fill('40');card.get_by_label('Reps').fill(str(count))
   if rir is not None:card.get_by_label('RIR').fill(str(rir))
   card.get_by_role('button',name='Concluir série').click()
  q.get_by_role('button',name='Concluir sessão').click();q.wait_for_function('async n=>(await __EG_PRO__.getAll("sessions")).length===n+1',arg=prior);expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
 def review():
  expect(q.get_by_role('button',name='Revisar progressão')).to_have_count(0);route('/treinos?student='+sid)
  q.get_by_role('button',name='Revisar progressão').click();panel=q.locator('[aria-label="Revisão de progressão"]');expect(panel).to_be_visible();return panel
 def select_model(panel,model):panel.get_by_label('Modelo de progressão').select_option(model);panel.get_by_label(re.compile('Incremento')).fill('2.5')
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Progressão QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.locator('#eg-presc-name').fill('Progressão QA')
  for row in q.locator('table.eg-table tbody tr').all():
   row.locator('td').nth(2).locator('input').fill('8-12');row.locator('td').nth(3).locator('input').first.fill('40')
  q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();doc=rows('prescriptions')[0]
  session([8,8,8]);panel=review();select_model(panel,'double');expect(panel.get_by_text('Dados insuficientes ou nenhuma alteração indicada no modelo escolhido.')).to_be_visible();expect(panel.get_by_role('button',name='Aprovar e atualizar ficha')).to_be_disabled();panel.get_by_role('button',name='Recusar sugestões').click();assert rows('prescriptions')[0]==doc
  session([8,8,8],4);before=rows('sessions');panel=review()
  expected={'double':('40','9'),'linear':('42,5','8-12'),'rir':('42,5','8-12'),'greyskull':('42,5','8-12'),'training_max':('32,5','8-12'),'percent_1rm':('37,5','8-12')}
  obs={}
  for model,(kg,reps) in expected.items():
   select_model(panel,model);article=panel.locator('[data-progression-exercise]');expect(article).to_have_count(1)
   if model in ['training_max','percent_1rm']:panel.get_by_label('Percentual da referência').fill('75')
   values=article.locator('li').all_text_contents();assert len(values)==3 and all(f'→ {kg} kg × {reps}' in x for x in values),values
   obs[model]=values
   assert rows('prescriptions')[0]==doc
  panel.get_by_role('button',name='Recusar sugestões').click();assert rows('prescriptions')[0]==doc and rows('sessions')==before,{'docEqual':rows('prescriptions')[0]==doc,'before':[(x['id'],x['updatedAt']) for x in before],'after':[(x['id'],x['updatedAt']) for x in rows('sessions')]}
  # Greyskull double jump when last actual set hits at least twice lower target, not inferred.
  session([8,8,16],4);panel=review();select_model(panel,'greyskull');article=panel.locator('[data-progression-exercise]');expect(article.locator('li').first).to_contain_text('→ 45 kg × 8-12');panel.get_by_role('button',name='Recusar sugestões').click()
  # Double progression at top: return to lower target and increment, only apply selected suggestion.
  session([12,12,12],4);before=rows('sessions');panel=review();select_model(panel,'double');article=panel.locator('[data-progression-exercise]');expect(article.locator('li').first).to_contain_text('→ 42,5 kg × 8');expect(panel.get_by_role('button',name='Aprovar e atualizar ficha')).to_be_disabled()
  note('TRE-19',{'models':obs,'insufficientEffortBlocked':True,'greyskullDoubleJump':True,'doubleTopReset':True,'noAutomaticChange':rows('prescriptions')[0]==doc})
  article.get_by_role('checkbox').check();panel.get_by_role('button',name='Aprovar e atualizar ficha').click();expect(q.get_by_text(re.compile('Sugestões aprovadas: nova versão'))).to_be_visible()
  updated=rows('prescriptions')[0];assert updated['id']==doc['id'] and updated['studentId']==sid and updated['version']==doc['version']+1;assert updated['versions'][-1]['days']==doc['days'];assert all(x['weightKg']==42.5 and x['reps']=='8' and x['progressionRange']=='8-12' for x in updated['days'][0]['exercises'][0]['sets']);assert rows('sessions')==before
  q.reload();expect(q.locator('.eg-focus-set-card').first.get_by_label(re.compile('Carga'))).to_have_value('42.5');assert rows('prescriptions')[0]==updated;expect(q.get_by_role('button',name='Revisar progressão')).to_have_count(0)
  note('TRE-20',{'refusedNoChange':True,'approvalNewVersion':updated['version'],'originalVersion':doc['version'],'sameId':True,'historyPreserved':True,'sessionsUnchanged':True,'appliedLoad':42.5,'appliedReps':'8','noReplay':True})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

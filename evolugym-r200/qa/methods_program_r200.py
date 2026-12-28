"""Programa e ficha compartilham configuração de método; pirâmides e drop registram cargas reais."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1440,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def rows(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def field(scope,name,sel='input'):return scope.get_by_text(name,exact=True).locator('..').locator(sel)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Programa Métodos QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/programas');q.get_by_placeholder('Ex.: Hipertrofia 4x Intermediário').fill('Programa Métodos QA');field(q,'Divisão','select').select_option('ABC');q.get_by_role('button',name='+ Criar',exact=True).click();heading=q.get_by_role('heading',name='Programa Métodos QA',exact=True);expect(heading).to_be_visible();card=heading.locator('../..')
  card.get_by_role('button',name='Editar',exact=True).click();pk=q.locator('[data-eg-catalog-picker="programas"]');pk.locator('select').first.select_option('Peitoral');vals=pk.locator('[data-catalog-id]').evaluate_all('(els)=>els.slice(0,6).map(x=>({id:x.dataset.catalogId,name:x.querySelector("strong").textContent}))')
  assert len(vals)==6
  for ex in vals:pk.locator('[data-catalog-id="'+ex['id']+'"]').get_by_role('button',name='Adicionar '+ex['name'],exact=True).click()
  method=['biset','biset','cluster','piramide_cresc','piramide_decr','dropset']
  editor=q.get_by_role('heading',name=re.compile('Editar programa:')).locator('../..').locator('..')
  for i,m in enumerate(method):
   ex=editor.get_by_role('textbox',name=re.compile('Nome do exercício')).nth(i).locator('../..');field(ex,'Método','select').select_option(m);field(ex,'Séries').fill('2' if i<2 else '1' if i==2 else '3');field(ex,'Repetições').fill('10');field(ex,'Carga (kg)').fill('20')
   if i<2:ex.get_by_label('Grupo do método').fill('PG');ex.get_by_label('Intervalo entre exercícios (s)').fill('0')
   if i==2:ex.get_by_label('Repetições por segmento').fill('4+3+3');ex.get_by_label('Intervalo intra-série (s)').fill('12')
  q.get_by_role('button',name='Salvar programa').click();expect(heading).to_be_visible()
  pr=next(x for x in rows('programs') if x['name']=='Programa Métodos QA');original=pr['days'][0]['exercises'];assert [x['method'] for x in original]==method
  card.get_by_role('button',name='Aplicar a aluno').click();modal=q.locator('.eg-pro-drawer-backdrop');modal.locator('select').select_option(sid);modal.get_by_role('button',name='Confirmar aplicação individualizada').click();expect(modal).to_have_count(0)
  doc=rows('prescriptions')[0];copy=doc['days'][0]['exercises'];keys=['method','groupId','groupTransitionSec','segmentPlan','segmentRestSec']
  assert [[x.get(k) for k in keys] for x in copy]==[[x.get(k) for k in keys] for x in original] and set(x['id'] for x in original).isdisjoint(x['id'] for x in copy)
  # Change individual series loads/reps of pyramids and drop using real prescription UI.
  route('/prescricao?student='+sid);expect(q.locator('#eg-presc-name')).to_have_value(doc['name'])
  patterns=[([12,10,8],[20,25,30]),([8,10,12],[30,25,20]),([10,8,6],[30,20,10])]
  for i,(reps,loads) in enumerate(patterns,3):
   table=q.locator('table.eg-table').nth(i)
   for n,row in enumerate(table.locator('tbody tr').all()):
    row.locator('td').nth(2).locator('input').fill(str(reps[n]));row.locator('td').nth(3).locator('input').first.fill(str(loads[n]))
  q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  edited=rows('prescriptions')[0];assert next(x for x in rows('programs') if x['id']==pr['id'])==pr
  note('programa métodos',{'groupCopied':True,'segmentsCopied':True,'idsDistinct':True,'originalUnchanged':True,'methodPatterns':patterns,'version':edited['version']})
  route('/aluno/'+sid)
  for i,si in [(0,0),(1,0),(0,1),(1,1)]:
   expect(q.get_by_text(re.compile('Exercício '+str(i+1)+'/6:'))).to_be_visible();q.locator('.eg-focus-set-card').nth(si).get_by_role('button',name='Concluir série').click()
  expect(q.get_by_text(re.compile('Exercício 3/6:'))).to_be_visible();card=q.locator('.eg-focus-set-card').first
  for n in (4,3,3):card.get_by_label('Reps do segmento').fill(str(n));card.get_by_role('button',name='Registrar segmento').click()
  for i in range(3,6):
   expect(q.get_by_text(re.compile('Exercício '+str(i+1)+'/6:'))).to_be_visible()
   for j in range(3):q.locator('.eg-focus-set-card').nth(j).get_by_role('button',name='Concluir série').click()
  q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
  snap=rows('sessions')[0];expected=[sum(a*b for a,b in zip(reps,loads)) for reps,loads in patterns];actual=[sum(z['volumeKg'] for z in x['sets'] if z['done']) for x in snap['exercises'][3:]]
  assert actual==expected and snap['totalSetsDone']==14 and snap['totalVolumeKg']==1000+sum(expected)
  note('pirâmide e drop',{'expected':expected,'actual':actual,'volume':snap['totalVolumeKg'],'sets':snap['totalSetsDone'],'methods':[x['method'] for x in snap['exercises']],'segments':snap['exercises'][2]['sets'][0]['segmentReps']})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

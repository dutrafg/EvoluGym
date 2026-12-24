"""Demonstrações com registros reais, performance filtrada, PDFs nativos, backup e reabertura."""
import json,hashlib,math,statistics,re
from pathlib import Path
from datetime import datetime,timezone,date,timedelta
from playwright.sync_api import sync_playwright,expect
import fitz
app=Path('output/R230-CANDIDATA.html').resolve();out=Path('output/r230/performance');out.mkdir(parents=True,exist_ok=True)
r={'sha256':hashlib.sha256(app.read_bytes()).hexdigest(),'checks':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);c=b.new_context(viewport={'width':390,'height':844},accept_downloads=True);q=c.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('dialog',lambda d:d.accept());q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(x):q.goto(app.as_uri()+'#'+x);expect(q.locator('.eg-pro-app')).to_be_visible();q.wait_for_timeout(200)
 def btn(n):return q.get_by_role('button',name=n,exact=True)
 def snap():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())')
 def note(n,v):r['checks'].append({'case':n,'observed':v});print(n,v,flush=True)
 try:
  route('/settings');btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos carregados. Dados reais preservados.')).to_be_visible(timeout=25000)
  first=snap();assert len(first['legacy']['rows'])==3;assert len(first['stores']['feedbacks'])==len(first['stores']['sessions'])==47
  assert len([x for x in first['stores']['checkins'] if x['kind']=='readiness'])==90 and len(first['stores']['cycles'])==3
  btn('Carregar alunos demonstrativos').click();expect(q.get_by_text('Alunos demonstrativos já carregados. Nenhum cadastro duplicado.')).to_be_visible(timeout=25000);assert first['stores']==snap()['stores'];note('demos idempotentes',first['counts'])
  with q.expect_download() as dl:btn('Baixar backup demonstrativo').click()
  f=out/'EvoluGym-R230-Demonstrativos.json';dl.value.save_as(f);assert json.loads(f.read_text())['stores']==first['stores']
  names=[x['student']['name'] for x in first['legacy']['rows']]
  for i,row in enumerate(first['legacy']['rows']):
   stu=row['student'];sid=stu['id'];route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Evolução',exact=True).click();q.get_by_label('Subseções de Evolução').get_by_role('tab',name='Performance',exact=True).click();panel=q.get_by_label('Performance individual');expect(panel).to_be_visible(timeout=20000)
   meta=next(x for x in first['stores']['student_meta'] if x['id']==sid);date_end='2026-12-24';date_start='2026-11-25'
   # Independent reference from exported actual records; known rest explicit.
   sessions=[s for s in first['stores']['sessions'] if s['studentId']==sid];pse={x['sessionId']:x for x in first['stores']['feedbacks'] if x['studentId']==sid};daily={}
   for s in sessions:
    a=pse[s['id']];daily[s['date']]=daily.get(s['date'],0)+a['pse']*a['durationSec']/60
   vals=[daily.get(str(date.fromisoformat(date_end)-timedelta(days=27-j)),0) for j in range(28)];acute=sum(vals[-7:]);chronic=sum(vals)/4;mon=statistics.mean(vals[-7:])/statistics.pstdev(vals[-7:])
   actual=q.evaluate('(a)=>__egProQA.performanceMetrics(...a)',[sid,first['stores']['sessions'],first['stores']['feedbacks'],first['stores']['checkins'],first['stores']['agenda'],date_start,date_end])
   for key,expected in [('acute',acute),('chronic',chronic),('acwr',acute/chronic),('monotony',mon),('strain',acute*mon)]:assert math.isclose(actual['advanced'][key],expected,rel_tol=1e-8)
   assert actual['periodLoad']['knownDays']==30 and actual['periodLoad']['withPse']==len(sessions)
   note(stu['name'],{'sessions':len(sessions),'acute':acute,'chronic':chronic,'acwr':acute/chronic,'volume':actual['external']['totalStrengthVolKg'],'coverage':actual['periodLoad']})
   for tab in ['Cargas','Recuperação','Periodização']:panel.get_by_role('button',name=tab,exact=True).click();q.screenshot(path=str(out/f'{i}-{tab}.png'),full_page=True)
   panel.get_by_role('button',name='Resumo',exact=True).click();panel.get_by_label('Parecer técnico do PDF (opcional)').fill('Parecer fictício de '+stu['name'])
   c.set_offline(True);btn('PDF Performance').click();modal=q.locator('[data-eg-pdf-preview-modal=true]');expect(modal).to_be_visible();expect(modal.get_by_role('button',name='Baixar PDF',exact=True)).to_be_enabled()
   with q.expect_download() as dl:modal.get_by_role('button',name='Baixar PDF',exact=True).click()
   f=out/f'{i+1}-performance.pdf';dl.value.save_as(f);doc=fitz.open(f);txt=''.join(z.get_text() for z in doc);assert 2<=len(doc)<=4 and all(z.get_text().strip() for z in doc) and stu['name'] in txt and 'R230' in txt and 'ACWR' in txt and all(x not in txt for x in names if x!=stu['name']), (len(doc),txt[:300])
   note('PDF '+stu['name'],{'pages':len(doc),'bytes':f.stat().st_size,'sha':hashlib.sha256(f.read_bytes()).hexdigest()})
   modal.get_by_role('button',name='Fechar',exact=True).click();c.set_offline(False)
  route('/settings');btn('Remover alunos demonstrativos').click();expect(q.get_by_text('3 alunos demonstrativos removidos. Dados reais preservados.')).to_be_visible(timeout=25000);assert not snap()['legacy']['rows'];note('remoção dos registros performance',True)
  btn('Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(out/'EvoluGym-R230-Demonstrativos.json'));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();btn('Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000);q.reload();restored=snap();assert restored['stores']==first['stores'];note('backup integral restauração e reabertura',restored['counts'])
 except Exception as e:r['failure']=str(e);q.screenshot(path=str(out/'failure.png'),full_page=True);raise
 finally:(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));b.close()
assert not r['errors'],r['errors']

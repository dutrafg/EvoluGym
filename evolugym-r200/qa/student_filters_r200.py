from ui_r210 import create_student
"""Busca por acentos/homônimos, filtros e ordenação reais, inclusive arquivado com revisão."""
import argparse,json,hashlib,re
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},timezone_id='UTC');q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None);q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc))
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def ids():return q.locator('tbody tr').get_by_role('link',name='Perfil unificado').evaluate_all('(xs)=>xs.map(x=>x.getAttribute("href").split("/").pop())')
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  students=[]
  route('/personal-local')
  for name,review in [('Ágata QA','2026-12-25'),('Ágata QA','2027-01-10'),('Bruno QA','2026-12-20'),('Daniel QA','2026-12-24')]:
   expect(q.locator('tbody tr')).to_have_count(len(students));before=set(ids());q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();expect(q.locator('tbody tr')).to_have_count(len(before)+1)
   sid=(set(ids())-before).pop();students.append({'id':sid,'name':name,'review':review});route('/alunos/'+sid);q.get_by_role('tab',name='Visão geral',exact=True).click();q.get_by_text('Próxima revisão da ficha',exact=True).locator('..').locator('input').fill(review);q.get_by_role('button',name='Salvar contexto do aluno').click();expect(q.get_by_text('Metadados do perfil salvos com segurança.')).to_be_visible();route('/personal-local')
  a0,a1,bid,did=[x['id'] for x in students]
  q.locator('#eg-stu-search').fill('agata');expect(q.locator('tbody tr')).to_have_count(2);note('busca acento e homônimos',{'expected':sorted([a0,a1]),'observed':sorted(ids())})
  q.locator('#eg-stu-search').fill('inexistente');expect(q.locator('tbody tr')).to_have_count(0);q.locator('#eg-stu-search').fill('')
  q.locator('#eg-stu-sort').select_option('review');expect(q.locator('tbody tr')).to_have_count(4);note('ordem revisão',{'expected':[bid,did,a0,a1],'observed':ids()})
  route('/alunos/'+did);q.get_by_role('tab',name='Visão geral',exact=True).click();q.get_by_role('tab',name='Dados pessoais',exact=True).click();q.locator('select').filter(has=q.locator('option[value=arquivado]')).select_option('arquivado');q.once('dialog',lambda d:d.accept());q.get_by_role('button',name='Salvar cadastro profissional').click();expect(q.get_by_text('Aluno arquivado — histórico preservado')).to_be_visible()
  route('/personal-local');q.locator('#eg-stu-filter').select_option('active');q.wait_for_timeout(150);note('ativos',{'expected':sorted([a0,a1,bid]),'observed':sorted(ids())})
  q.locator('#eg-stu-filter').select_option('archived');q.wait_for_timeout(100);note('arquivados',{'expected':[did],'observed':ids()})
  q.locator('#eg-stu-filter').select_option('all');q.wait_for_timeout(100);note('todos',{'expected':sorted([a0,a1,bid,did]),'observed':sorted(ids())})
  q.locator('#eg-stu-filter').select_option('review_due');q.wait_for_timeout(100);note('revisão ativa',{'expected':sorted([a0,bid]),'observed':sorted(ids())})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

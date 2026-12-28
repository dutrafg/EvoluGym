from ui_r210 import create_student
"""Regressões dos achados de R194 por UI, em perfil descartável."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import argparse, json, hashlib, re
ap=argparse.ArgumentParser(); ap.add_argument('html'); ap.add_argument('--out',required=True); ap.add_argument('--chromium',default='/tmp/chromium'); args=ap.parse_args()
path=Path(args.html).resolve(); url=path.as_uri(); out=Path(args.out);out.mkdir(parents=True,exist_ok=True)
records=[];errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox'])
    q=b.new_page(viewport={'width':1280,'height':850})
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    def route(r):
        q.goto(url+'#'+r);q.wait_for_selector('.eg-pro-app')
    def test(name,fn):
        start=len(errors)
        try:
            observed=fn()
            assert len(errors)==start, errors[start:]
            status='PASS'
        except Exception as e:
            observed={'error':str(e),'console':errors[start:]};status='FAIL'
        screenshot=out/(name+'.png');q.screenshot(path=str(screenshot))
        records.append({'id':name,'observed':observed,'status':status,'screenshot':screenshot.name})
        print(name,status,observed,flush=True)
    route('/personal-local')
    for name,goal in [('Gabriel QA','Hipertrofia'),('Gabriel QA','Força'),('Ângela QA','Mobilidade')]:
        q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);q.locator('#eg-new-stu-goal').fill(goal);create_student(q,"click");expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
    q.reload();expect(q.locator('tbody tr')).to_have_count(3)
    ids=[row.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1] for row in q.locator('tbody tr').filter(has_text='Gabriel QA').all()]
    def accent():
        q.locator('#eg-stu-search').fill('Angela');expect(q.locator('tbody tr')).to_have_count(1)
        name=q.locator('tbody tr').inner_text();assert 'Ângela QA' in name
        return {'query':'Angela','result':name}
    test('R194-aluno-acento',accent)
    def objective():
        goals=[]
        for sid in ids:
            route('/alunos/'+sid);expect(q.get_by_role('heading',name='Gabriel QA')).to_be_visible();q.wait_for_timeout(250)
            goals.append(q.locator('p').filter(has_text='Objetivo:').first.inner_text().split(' · ')[0])
        assert set(goals)=={'Objetivo: Hipertrofia','Objetivo: Força'},goals
        return {'studentIds':ids,'goals':goals}
    test('R194-objetivo',objective)
    def isolate():
        route('/alunos/'+ids[0]);expect(q.get_by_role('heading',name='Gabriel QA')).to_be_visible()
        q.get_by_text('Frequência planejada (x/sem)',exact=True).locator('..').locator('input').fill('6')
        q.get_by_role('button',name='Salvar contexto do aluno').click();expect(q.get_by_text('Metadados do perfil salvos com segurança.')).to_be_visible()
        q.evaluate('(id)=>{location.hash="/alunos/"+id}',ids[1]);q.wait_for_timeout(500)
        freq=q.get_by_text('Frequência planejada (x/sem)',exact=True).locator('..').locator('input').input_value()
        assert freq=='3',f'Frequência do primeiro aluno vazou: {freq}'
        q.reload();expect(q.get_by_role('heading',name='Gabriel QA')).to_be_visible();freq2=q.get_by_text('Frequência planejada (x/sem)',exact=True).locator('..').locator('input').input_value();assert freq2=='3'
        route('/alunos/'+ids[0]);expect(q.get_by_role('heading',name='Gabriel QA')).to_be_visible();freq1=q.get_by_text('Frequência planejada (x/sem)',exact=True).locator('..').locator('input').input_value();assert freq1=='6'
        return {'studentA':freq1,'studentB':freq,'studentBReload':freq2}
    test('R194-isolamento-perfil',isolate)
    def no_presc():
        route('/aluno/'+ids[1]);expect(q.get_by_role('heading',name='Nenhuma ficha vigente para este aluno')).to_be_visible()
        assert q.locator('[data-student-id]').get_attribute('data-student-id')==ids[1]
        assert q.get_by_role('button',name=re.compile('Concluir sessão')).count()==0
        return {'studentId':ids[1],'message':q.get_by_role('heading',name='Nenhuma ficha vigente para este aluno').inner_text()}
    test('R194-modo-aluno-sem-ficha',no_presc)
    b.close()
(out/'results.json').write_text(json.dumps({'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'cases':records,'errors':errors},ensure_ascii=False,indent=2))
raise SystemExit(0 if all(r['status']=='PASS' for r in records) else 2)

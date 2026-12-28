import json,hashlib,datetime,argparse
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 for tz in ['America/Sao_Paulo','Pacific/Auckland']:
  q=b.new_page(timezone_id=tz);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
  q.goto(app.as_uri()+'#/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Recorrência QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
  q.goto(app.as_uri()+'#/agenda');f=q.get_by_role('heading',name='Agendar sessão').locator('..');sel=f.get_by_label('Aluno do compromisso');expect(sel).to_have_value('');sel.select_option(label='Recorrência QA');f.locator('input[type=date]').fill('2026-12-28');f.locator('input[type=time]').fill('09:30');f.locator('input[type=number]').fill('3');f.get_by_role('button',name='Salvar na agenda').click();expect(q.get_by_text('3 agendamento(s) salvo(s) na agenda.')).to_be_visible()
  items=q.evaluate('()=>__EG_PRO__.getAll("agenda")');r['steps'].append({'step':tz,'observed':{'dates':sorted(x['date'] for x in items),'times':sorted(x['time'] for x in items)}});q.close()
 b.close()
(out/'result.json').write_text(json.dumps(r,indent=2));print(r)

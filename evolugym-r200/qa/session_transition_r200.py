"""Regressão da corrida R200-E: fechar treino no último exercício e reabrir outro dia imediatamente."""
import traceback
import argparse,json,hashlib,re
from datetime import datetime,timedelta,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup).resolve();data=json.loads(fixture.read_text());sid=data['stores']['sessions'][0]['studentId'];presc=next(x for x in data['stores']['prescriptions'] if x['studentId']==sid and x['active'])
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'fixtureHash':hashlib.sha256(fixture.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1360,'height':900},timezone_id='UTC')
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(s):return q.evaluate('async s=>await __EG_PRO__.getAll(s)',s)
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  initial=len(db('sessions'));start=datetime(2026,12,24,12,tzinfo=timezone.utc);q.clock.install(time=start)
  for n in range(15):
   day=start+timedelta(days=n);di=(n+2)%3;q.clock.set_fixed_time(day)
   route('/agenda');form=q.get_by_role('heading',name='Agendar sessão').locator('..');form.locator('select').select_option(sid);form.locator('input[type=date]').fill(day.date().isoformat());form.locator('input[type=time]').fill('12:00');form.get_by_role('button',name='Salvar na agenda').click()
   q.wait_for_function('async ([sid,date])=>(await __EG_PRO__.getAll("agenda")).some(x=>x.studentId===sid&&x.date===date)',arg=[sid,day.date().isoformat()])
   event=next(x for x in db('agenda') if x['studentId']==sid and x['date']==day.date().isoformat());q.locator(f'a[href*="appt={event["id"]}"]').click();expect(q.locator('.eg-focus-set-card').first).to_be_visible()
   select=q.get_by_label('Selecionar dia do treino');select.select_option(str(di));expect(select).to_have_value(str(di))
   expect(q.get_by_text(re.compile('Exercício 1/7:'))).to_be_visible()
   assert q.get_by_role('button',name=re.compile('Concluída \(desmarcar\)')).count()==0
   for _ in range(6):q.get_by_role('button',name=re.compile('Próximo')).click()
   expect(q.get_by_text(re.compile('Exercício 7/7:'))).to_be_visible()
   for j,reps in enumerate([12,10,8]):
    card=q.locator('.eg-focus-set-card').nth(j);card.get_by_label(re.compile('Carga')).fill(str(20+n));expect(card.get_by_label('Reps')).to_have_value(str(reps));card.get_by_role('button',name='Concluir série').click()
   q.clock.set_fixed_time(day+timedelta(minutes=45));q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot imutável'))).to_be_visible()
   # Força callbacks de relógio pendentes a executar depois do commit.
   q.clock.fast_forward(1000)
   active=q.evaluate("()=>JSON.parse(localStorage.getItem('eg_pro_active_session_v2')||'null')");assert active is None,active
   expect(q.get_by_text(re.compile('Exercício 1/7:'))).to_be_visible()
   rows=db('sessions');saved=next(x for x in rows if x['appointmentId']==event['id']);assert len(rows)==initial+n+1 and saved['studentId']==sid and saved['dayIdx']==di and saved['totalSetsDone']==3 and saved['totalVolumeKg']==(20+n)*30
   r['steps'].append({'step':n+1,'day':di,'sessionId':saved['id'],'volume':saved['totalVolumeKg'],'draftCleared':True,'firstExerciseReset':True});print(n+1,di,saved['id'],flush=True)
 except Exception as e:r['failure']=repr(e);traceback.print_exc();print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'));r['body']=q.locator('body').inner_text()
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] or len(r['steps'])!=15 else 0)

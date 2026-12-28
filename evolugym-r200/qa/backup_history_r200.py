"""Cópias integrais automáticas e manuais efetivas, retenção, download e restauração da UI."""
import argparse,json,hashlib,re
from datetime import datetime,timedelta,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup).resolve();base=json.loads(fixture.read_text())
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900},accept_downloads=True,timezone_id='UTC');q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def all_history():return q.evaluate('async()=>{const x=await __EG_PRO__.getAll("backup_history",__EG_PRO__.dbName,true);return x.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));}')
 def panel():
  route('/settings');ctl=q.get_by_role('button',name='Gerenciar módulos e backup')
  if ctl.count():ctl.click()
  expect(q.get_by_role('heading',name='Histórico de backups integrais')).to_be_visible()
 def create(name):
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill(name);q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible()
 try:
  q.clock.set_fixed_time(datetime(2026,12,24,12,tzinfo=timezone.utc));panel();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000)
  # Manual export creates a real file and an actual stored history entry.
  with q.expect_download() as d:q.get_by_role('button',name='Exportar backup completo').click()
  manual=out/'manual.json';d.value.save_as(manual);expect(q.get_by_text(re.compile('guardado no histórico'))).to_be_visible()
  rows=all_history();saved=next(x for x in rows if x['kind']=='manual');assert json.loads(saved['text'])==json.loads(manual.read_text()) and json.loads(saved['text'])['stores']['sessions']==base['stores']['sessions']
  note('manual real',{'id':saved['id'],'checksum':saved['checksum'],'records':saved['records'],'sameFile':True,'sha':hashlib.sha256(manual.read_bytes()).hexdigest(),'revision':json.loads(saved['text'])['revision']})
  # Enable daily auto backup in native settings UI.
  q.get_by_role('button',name=re.compile('Dados e backup')).last.click();check=q.get_by_role('checkbox',name=re.compile('Criar cópia local automática diária'));check.check()
  # Advance four civil dates, with modified data each day. Reload invokes the daily routine.
  proofs=[]
  for i in range(4):
   day=datetime(2026,12,25+i,12,tzinfo=timezone.utc);q.clock.set_fixed_time(day)
   create(f'Histórico dia {i} QA');q.reload();q.wait_for_function('(day)=>localStorage.getItem("eg_pro_auto_backup_day")===day',arg=day.date().isoformat(),timeout=20000)
   rows=all_history();today=next(x for x in rows if x['kind']=='automatico' and x['localDate']==day.date().isoformat());payload=json.loads(today['text']);assert payload['stores']['sessions']==base['stores']['sessions'] and any(x['student']['name']==f'Histórico dia {i} QA' for x in payload['legacy']['rows'])
   assert len(rows)<=3
   proofs.append({'day':today['localDate'],'id':today['id'],'students':payload['legacy']['rowsCount'],'records':len(payload['stores']['sessions']),'retained':len(rows)})
  # No second automatic copy on reload in same day; list from actual UI.
  before=all_history();q.reload();q.wait_for_timeout(3300);after=all_history();assert [x['id'] for x in before]==[x['id'] for x in after];panel();expect(q.locator('[data-backup-id]')).to_have_count(3)
  assert [x['localDate'] for x in after]==['2026-12-28','2026-12-27','2026-12-26'],after
  note('automático e retenção',{'runs':proofs,'retainedDates':[x['localDate'] for x in after],'duplicatesSameDay':0})
  oldest=after[-1];row=q.locator(f'[data-backup-id="{oldest["id"]}"]')
  with q.expect_download() as d:row.get_by_role('button',name='Baixar cópia').click()
  recovered=out/'recovered.json';d.value.save_as(recovered);assert json.loads(recovered.read_text())==json.loads(oldest['text'])
  row.get_by_role('button',name='Restaurar cópia').click();expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000)
  restore=q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup())');expected=json.loads(oldest['text']);assert restore['legacy']['rows']==expected['legacy']['rows'] and restore['stores']==expected['stores']
  note('recuperar cópia',{'downloadMatches':True,'restoredMatches':True,'students':restore['legacy']['rowsCount'],'sessions':restore['counts']['sessions'],'retentionAfterRestore':len(all_history())})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Calendário civil, limite de 30 datas, horário UTC vs local, persistência via UI."""
import argparse,json,hashlib,re
from datetime import datetime,timedelta, timezone
from zoneinfo import ZoneInfo
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args()
app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);backup=Path(a.backup).resolve();fixture=json.loads(backup.read_text());sessions=fixture['stores']['sessions'];sid=sessions[0]['studentId']
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[],'fixtureSha256':hashlib.sha256(backup.read_bytes()).hexdigest()}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 for zone,stamp in [('America/Sao_Paulo','2026-12-24T01:00:00+00:00'),('America/Sao_Paulo','2026-12-24T04:00:00+00:00'),('Asia/Tokyo','2026-12-23T16:00:00+00:00')]:
  ctx=b.new_context(timezone_id=zone,viewport={'width':1360,'height':900},accept_downloads=True);q=ctx.new_page();now=datetime.fromisoformat(stamp);q.clock.set_fixed_time(now)
  q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
  def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
  def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
  try:
   today=now.astimezone(ZoneInfo(zone)).date();start=today-timedelta(days=29);expected=[s for s in sessions if start.isoformat()<=s['date']<=today.isoformat()];vol=sum(s['totalVolumeKg'] for s in expected)
   route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(backup));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
   route('/home');kpi=q.get_by_text('Sessões (30 dias)',exact=True).locator('..').locator('strong');expect(kpi).to_have_text(str(len(expected)))
   route('/evolucao');expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(vol)));expect(q.locator('[data-eg-real-volume]')).to_contain_text(str(len(expected))+' sessões')
   route('/agenda');form=q.get_by_role('heading',name='Agendar sessão').locator('..');expect(form.locator('input[type=date]')).to_have_value(today.isoformat())
   route('/aluno/'+sid);card=q.locator('.eg-focus-set-card').first;expect(card).to_be_visible()
   # Conclusão real na fronteira UTC/local, data civil preservada sem retroagir registros.
   card.get_by_label(re.compile('Carga')).fill('10');card.get_by_label('Reps').fill('12');card.get_by_role('button',name='Concluir série').click();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible()
   q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible()
   restored=q.evaluate('async()=>await __EG_PRO__.getAll("sessions")');new=next(s for s in restored if s['id'] not in {x['id'] for x in sessions});assert new['date']==today.isoformat() and new['finishedAt']==now.isoformat(timespec='milliseconds').replace('+00:00','Z')
   assert all(next(x for x in restored if x['id']==s['id'])==s for s in sessions)
   route('/home');expect(q.get_by_text('Sessões (30 dias)',exact=True).locator('..').locator('strong')).to_have_text(str(len(expected)+1))
   route('/evolucao');expect(q.locator('[data-eg-real-volume]')).to_have_attribute('data-eg-real-volume',str(int(vol+120)))
   note(zone+' '+stamp,{'localDate':today.isoformat(),'start':start.isoformat(),'oldSessions':len(expected),'oldVolume':vol,'newSessions':len(expected)+1,'newVolume':vol+120,'storedDate':new['date'],'originalsIdentical':True,'utcTimestamp':new['finishedAt']})
  except Exception as e:r['failure']=(str(e) or repr(e));q.screenshot(path=str(out/'failure.png'));break
  finally:ctx.close()
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

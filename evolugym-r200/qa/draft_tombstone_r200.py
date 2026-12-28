"""Controle negativo para diário ativo: cancelamento e conclusão não ressuscitam rascunho obsoleto."""
import argparse,json,hashlib,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 key='eg_pro_active_session_v2'
 def raw():return q.evaluate('(k)=>localStorage.getItem(k)',key)
 def journal():return q.evaluate('async()=>await new Promise((ok,no)=>{const r=indexedDB.open("EvoluGymProV2");r.onsuccess=()=>{const db=r.result,x=db.transaction("active_draft").objectStore("active_draft").get("active");x.onsuccess=()=>{db.close();ok(x.result)};x.onerror=no};r.onerror=no})')
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def complete_set():
  c=q.locator('.eg-focus-set-card').first;c.get_by_label(re.compile('Carga')).fill('45');c.get_by_label('Reps').fill('12');c.get_by_role('button',name='Concluir série').click();expect(c.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();assert journal()['draft']['writeToken']==json.loads(raw())['writeToken'];return raw()
 def reload_stale(stale):
  q.evaluate('([k,v])=>localStorage.setItem(k,v)',[key,stale]);q.reload();expect(q.locator('.eg-focus-set-card').first.get_by_role('button',name='Concluir série')).to_be_visible();assert raw() is None
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Diário QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible();route('/aluno/'+sid)
  stale=complete_set();firstStale=stale;first=json.loads(stale)['sessionId'];q.get_by_role('button',name='Cancelar sessão',exact=True).click();q.get_by_role('button',name='Confirmar cancelamento').click();expect(q.get_by_text('Rascunho de sessão descartado.')).to_be_visible();assert journal()['draft'] is None and journal()['closedSessionId']==first;reload_stale(stale);assert q.evaluate('async()=> (await __EG_PRO__.getAll("sessions")).length')==0
  note('cancelamento',{'discardedId':first,'tombstone':True,'staleRejected':True,'sessions':0})
  stale=complete_set();second=json.loads(stale)['sessionId'];assert second!=first;q.get_by_role('button',name='Concluir sessão').click();expect(q.get_by_text(re.compile('concluída e salva como snapshot'))).to_be_visible();assert journal()['draft'] is None and journal()['closedSessionId']==second;reload_stale(stale)
  reload_stale(firstStale) # cancelamento anterior continua tombstonado mesmo depois de concluir outra sessão
  sessions=q.evaluate('async()=>await __EG_PRO__.getAll("sessions")');assert len(sessions)==1 and sessions[0]['id']==second
  note('conclusão',{'closedId':second,'tombstone':True,'staleRejected':True,'sessions':1,'volume':sessions[0]['totalVolumeKg']})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

"""Inventário físico completo, chaves e referências; armazenamento corrompido controlado."""
import argparse,json,hashlib,re,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,str(v)[:250],flush=True)
 def db():
  return q.evaluate('''async()=>{let all={};for(const d of await indexedDB.databases()){all[d.name]=await new Promise((ok,no)=>{const r=indexedDB.open(d.name);r.onerror=no;r.onsuccess=()=>{const db=r.result,names=[...db.objectStoreNames],tx=db.transaction(names),stores={};for(const n of names){const s=tx.objectStore(n),a=s.getAllKeys(),v=s.getAll(),o={keyPath:s.keyPath,indexes:[...s.indexNames].map(i=>({name:i,keyPath:s.index(i).keyPath,unique:s.index(i).unique}))};a.onsuccess=()=>o.keys=a.result;v.onsuccess=()=>o.rows=v.result.map(x=>({id:x.id,studentId:x.studentId,programId:x.programId,prescriptionId:x.prescriptionId,appointmentId:x.appointmentId,sessionId:x.sessionId,statePresent:x.state!=null,stateStudentId:x.state?.studentId,archivedAt:x.archivedAt}));stores[n]=o;}tx.oncomplete=()=>{const version=db.version;db.close();ok({version,stores})};tx.onerror=no}})}return all}''')
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(Path(a.backup).resolve()));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
  physical=db();pstore=physical['EvoluGymProV2']['stores'];native=physical['evolugym-personal-v1']['stores'];students=set(native['students']['keys']);prs=set(pstore['prescriptions']['keys']);programs=set(pstore['programs']['keys']);agenda=set(pstore['agenda']['keys']);sessions=set(pstore['sessions']['keys'])
  assert set(pstore)=={'active_draft','agenda','backup_history','checkins','custom_exercises','cycles','feedbacks','prescriptions','programs','restore_journal','sessions','student_meta'};assert set(native)=={'media','meta','students','training'}
  assert set(native['training']['keys'])==students and all(not x.get('statePresent') or x.get('stateStudentId')==x['id'] for x in native['training']['rows'])
  # Validates all non-null foreign keys and ID uniqueness; no guessed duplicate records.
  for store in list(pstore.values())+list(native.values()):assert len(store['keys'])==len(set(store['keys']))==len(store['rows'])
  for table in ['prescriptions','cycles','feedbacks','checkins','sessions','agenda','student_meta']:
   for row in pstore[table]['rows']:
    assert row.get('studentId') in students or row.get('studentId') in ('local','sem_aluno',None),(table,row)
    if row.get('prescriptionId'):assert row['prescriptionId'] in prs,(table,row)
    if row.get('programId'):assert row['programId'] in programs,(table,row)
    if row.get('appointmentId'):assert row['appointmentId'] in agenda,(table,row)
    if row.get('sessionId'):assert row['sessionId'] in sessions,(table,row)
  assert physical['EvoluGymProV2']['version']==5 and physical['evolugym-personal-v1']['version']==2
  (out/'stores.json').write_text(json.dumps(physical,ensure_ascii=False,indent=2))
  note('DB-01',{'nativeStores':sorted(native),'proStores':sorted(pstore),'studentCount':len(students),'prescriptionCount':len(prs),'sessionCount':len(sessions),'uniqueKeysAll':True,'foreignKeysValid':True,'sameOwnerTraining':True,'versions':[2,5],'sessionIndexes':pstore['sessions']['indexes']})
  # Corrupt only synthetic prescription in isolated browser through raw IDB (bypassing normalization).
  record=q.evaluate('async()=> (await __EG_PRO__.getAll("prescriptions"))[0]');sid=record['studentId'];rid=record['id'];bad={**record,'days':'LEGADO INCOMPATÍVEL QA'}
  q.evaluate('''async v=>await new Promise((ok,no)=>{const r=indexedDB.open('EvoluGymProV2');r.onsuccess=()=>{const db=r.result,t=db.transaction('prescriptions','readwrite');t.objectStore('prescriptions').put(v);t.oncomplete=()=>{db.close();ok()};t.onerror=no};r.onerror=no})''',bad)
  route('/prescricao?student='+sid+'&prescriptionId='+rid);expect(q.get_by_text(re.compile('Ficha com estrutura incompatível'))).to_be_visible();save=q.get_by_role('button',name='Salvar ficha',exact=True)
  if save.is_enabled():
   save.click();expect(q.get_by_text(re.compile('Corrija os erros antes de salvar|Ficha não salva'))).to_be_visible()
  q.reload();expect(q.get_by_text(re.compile('Ficha com estrutura incompatível'))).to_be_visible()
  stored=q.evaluate('''async id=>await new Promise((ok,no)=>{const r=indexedDB.open('EvoluGymProV2');r.onsuccess=()=>{const db=r.result,x=db.transaction('prescriptions').objectStore('prescriptions').get(id);x.onsuccess=()=>{db.close();ok(x.result)};x.onerror=no};r.onerror=no})''',rid)
  assert stored==bad
  note('DB-06',{'corruptIsolated':True,'warningAfterReload':True,'saveBlocked':True,'originalPreserved':True})
 except Exception as e:r['failure']=repr(e);traceback.print_exc();q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

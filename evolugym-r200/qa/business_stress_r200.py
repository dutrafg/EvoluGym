"""Escala de negócio em DB Pro descartável; sessões reais no IndexedDB, oráculos independentes, roundtrip."""
import argparse,json,hashlib,re,time
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.goto(app.as_uri()+'#/home');q.wait_for_selector('.eg-pro-app')
 before=q.evaluate('async()=>{let x=JSON.parse(await __EG_PRO__.exportBackup());delete x.exportedAt;delete x.checksum;return x}')
 try:
  for n in [100,1000,10000,50000]:
   start=time.monotonic()
   # One record/student, independent kg/reps sequence. Real writes and readback; no user DB.
   obs=q.evaluate('''async n=>{
    const name="qa-business-"+crypto.randomUUID(), dest=name+"-restored",api=__EG_PRO__, db=await api.openDB(name),t0=performance.now();
    let writeMs=0,readMs=0,exportMs=0,restoreMs=0;
    try {
     const tx=db.transaction(["student_meta","sessions"],"readwrite");
     for(let i=0;i<n;i++){const studentId="qa-student-"+i,w=10+i%7,r=6+i%5;tx.objectStore("student_meta").put({id:studentId,studentId,experience:"iniciante"});tx.objectStore("sessions").put({id:"qa-session-"+i,studentId,status:"completed",date:"2026-12-23",dayLabel:"A",totalSetsDone:1,totalWorkingSets:1,totalVolumeKg:w*r,exercises:[{catalogId:"0025",executedCatalogId:"0025",executedName:"Supino",muscle:"Peitoral",block:"principal",sets:[{type:"trabalho",done:true,weightKg:w,reps:String(r),volumeKg:w*r}]}]});}
     await new Promise((ok,no)=>{tx.oncomplete=ok;tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error);});writeMs=performance.now()-t0;db.close();
     const r0=performance.now(),meta=await api.getAll("student_meta",name,true),rows=await api.getAll("sessions",name,true);readMs=performance.now()-r0;
     const keyIndexes=[0,Math.floor(n/2),n-1],indexed=[];for(const i of keyIndexes){const rs=await api.getByStudent("sessions","qa-student-"+i,name);indexed.push({student:i,ids:rs.map(x=>x.id)});}
     const result={n,students:meta.length,sessions:rows.length,distinctStudents:new Set(meta.map(x=>x.id)).size,distinctSessions:new Set(rows.map(x=>x.id)).size,volume:rows.reduce((s,x)=>s+x.totalVolumeKg,0),indexed,writeMs,readMs};
     if(n<=10000){
      const t=performance.now(),j=await api.exportBackup(name,{includeLegacy:false});result.exportMs=performance.now()-t;const parsed=JSON.parse(j);
      const t1=performance.now();await api.importBackup(j,dest);result.restoreMs=performance.now()-t1;
      const restored=JSON.parse(await api.exportBackup(dest,{includeLegacy:false}));result.restoredCounts=restored.counts;result.storesEqual=JSON.stringify(parsed.stores)===JSON.stringify(restored.stores);result.hashOriginal=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(parsed.stores))).then(x=>Array.from(new Uint8Array(x)).map(v=>v.toString(16).padStart(2,"0")).join(""));result.hashRestored=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(restored.stores))).then(x=>Array.from(new Uint8Array(x)).map(v=>v.toString(16).padStart(2,"0")).join(""));
     }
     // Current engine aggregate, compare to independent Python sums. Use 50k only for actual storage due browser time/memory.
     if(n<=10000){const t=performance.now(),metric=__egR160Api.computeEvolutionMetrics(rows,{fromDate:"2026-12-23",toDate:"2026-12-23"});result.engineVolume=metric.totalStrengthVolKg;result.engineSessions=metric.sessionsCount;result.metricMs=performance.now()-t;}
     result.memoryAvailable=Boolean(performance.memory);result.heapMiB=performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576*10)/10:null;
     return result;
    }finally {try{db.close()}catch{};for(const key of [name,dest]) await new Promise((ok,no)=>{const d=indexedDB.deleteDatabase(key);d.onsuccess=ok;d.onerror=()=>no(d.error);const timer=setTimeout(()=>no(new Error("limpeza bloqueada por 10 s")),10000);d.onsuccess=()=>{clearTimeout(timer);ok()};d.onerror=()=>{clearTimeout(timer);no(d.error)};d.onblocked=()=>{};});}
   }''',n)
   vol=sum((10+i%7)*(6+i%5) for i in range(n))
   assert all(obs[k]==n for k in ['students','sessions','distinctStudents','distinctSessions']) and obs['volume']==vol
   assert all(x['ids']==['qa-session-'+str(x['student'])] for x in obs['indexed'])
   if n<=10000:assert obs['storesEqual'] and obs['hashOriginal']==obs['hashRestored'] and obs['restoredCounts']['sessions']==n and obs['engineVolume']==vol and obs['engineSessions']==n
   obs['wallMs']=round((time.monotonic()-start)*1000);r['steps'].append({'step':str(n),'observed':obs});print(n,{k:v for k,v in obs.items() if k not in ['indexed','restoredCounts']},flush=True)
  after=q.evaluate('async()=>{let x=JSON.parse(await __EG_PRO__.exportBackup());delete x.exportedAt;delete x.checksum;return x}');assert before==after
  dbs=q.evaluate('async()=>await indexedDB.databases()');assert not any(x['name'].startswith('qa-business-') for x in dbs);r['isolation']=True
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True)
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

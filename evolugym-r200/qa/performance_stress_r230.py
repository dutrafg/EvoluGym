"""Registros do novo motor: gravação e restauração em DB descartável, oráculos independentes."""
import json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
app=Path('output/R230-CANDIDATA.html').resolve();out=Path('output/r230/stress-performance');out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.goto(app.as_uri()+'#/diagnostic');expect(q.get_by_role('heading',name='Central de Diagnóstico')).to_be_visible()
 for n in [100,1000,10000,50000]:
  data=q.evaluate('''async n=>{
    const api=__EG_PRO__, qa=__egProQA, name="R230PerfStress_"+crypto.randomUUID(), copy=name+"_restore";
    const t0=performance.now(), before=(await api.getAll("sessions")).length;
    const rows=[[],[],[]], studentCount=50, date="2026-12-24", db=await api.openDB(name);
    const sessions=Math.floor(n/2);
    try {
      for(let i=0;i<sessions;i++){
        const id="session_"+i,studentId="student_"+(i%studentCount),pse=i%11,durationSec=(30+i%41)*60,
        weight=20+i%21,reps=6+i%7;
        rows[0].push({id,studentId,date,status:"completed",durationSec,totalSetsDone:1,totalWorkingSets:1,totalVolumeKg:weight*reps,exercises:[{name:"Supino",muscle:"Peitoral",sets:[{done:true,type:"trabalho",weightKg:weight,reps:String(reps),volumeKg:weight*reps}]}]});
        rows[1].push({id:"pse:"+id,kind:"session-pse",studentId,sessionId:id,date,pse,durationSec});
      }
      if(n%2)rows[2].push({id:"rest-confirmed:student_0:2026-12-23",kind:"rest-confirmed",studentId:"student_0",date:"2026-12-23"});
      const t=performance.now();
      await new Promise((ok,fail)=>{const tx=db.transaction(["sessions","feedbacks","checkins"],"readwrite");["sessions","feedbacks","checkins"].forEach((k,i)=>{const st=tx.objectStore(k);rows[i].forEach(x=>st.put(x))});tx.oncomplete=ok;tx.onabort=()=>fail(tx.error);});
      const writeMs=performance.now()-t;db.close();
      const t1=performance.now(),[s,f,c]=await Promise.all(["sessions","feedbacks","checkins"].map(k=>api.getAll(k,name,true))),readMs=performance.now()-t1;
      const t2=performance.now(), daily=qa.performanceDaily("student_0",s,f,c,date,date),metric=qa.performanceMetrics("student_0",s,f,c,[],date,date),metricMs=performance.now()-t2;
      const t3=performance.now(),backup=await api.exportBackup(name,{includeLegacy:false}),exportMs=performance.now()-t3;
      const t4=performance.now(); await api.importBackup(backup,copy);const restored=await Promise.all(["sessions","feedbacks","checkins"].map(k=>api.getAll(k,copy,true))),restoreMs=performance.now()-t4;
      const restoredMetric=qa.performanceDaily("student_0",...restored,date,date);
      return {count:s.length+f.length+c.length,restored:restored.reduce((a,x)=>a+x.length,0),identical:JSON.stringify([s,f,c])===JSON.stringify(restored),daily:daily[0].load,restoreLoad:restoredMetric[0].load,external:metric.external.totalStrengthVolKg,writeMs,readMs,metricMs,exportMs,restoreMs,bytes:new Blob([backup]).size,totalMs:performance.now()-t0,isolated:(await api.getAll("sessions")).length===before};
    }finally{db.close();await Promise.all([name,copy].map(x=>new Promise((ok,fail)=>{const req=indexedDB.deleteDatabase(x);req.onsuccess=ok;req.onerror=()=>fail(req.error);req.onblocked=()=>fail(Error("cleanup blocked"));})));}
  }''',n)
  expect_load=sum((i%11)*(30+i%41) for i in range(n//2) if i%50==0)
  expect_volume=sum((20+i%21)*(6+i%7) for i in range(n//2) if i%50==0)
  assert data['count']==data['restored']==n and data['identical'] and data['isolated'] and data['daily']==data['restoreLoad']==expect_load and data['external']==expect_volume,(n,data,expect_load,expect_volume)
  r['steps'].append({'step':str(n),'observed':data});print(n,data,flush=True)
 r['cleanup']=not q.evaluate('async()=> (await indexedDB.databases()).some(x=>x.name.startsWith("R230PerfStress_"))')
 assert r['cleanup'] and not r['errors'];b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))

"""Oráculos independentes de cálculo na implementação efetiva da build; não são E2E."""
from pathlib import Path
import argparse,hashlib,json,math
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'cases':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page();q.on('pageerror',lambda e:r['errors'].append(str(e)));q.goto(app.as_uri()+'#/home');q.wait_for_function('typeof __egProQA !== "undefined"')
 def case(cid,expected,observed):
  ok=expected==observed;r['cases'].append({'id':cid,'expected':expected,'observed':observed,'passed':ok});print(cid,ok,expected,observed,flush=True)
 calc=q.evaluate('()=>["epley","brzycki","lombardi"].map(formula=>__egProQA.calc1RM(60,10,formula))')
 case('EVO-05',[round(60*(1+10/30),2),round(60*36/(37-10),2),round(60*10**.1,2)],calc)
 case('EVO-06',[50,None,None],q.evaluate('()=>[__egProQA.calcTUT("3-1-1-0",10),__egProQA.calcTUT("a-b",10),__egProQA.calcTUT("3-1-1-0",0)]'))
 statuses=['completed']*6+['missed']*2+['justified','canceled']
 agenda=[{'id':'ag'+str(i),'studentId':'A','date':'2026-12-'+str(10+i),'time':'09:00','status':st} for i,st in enumerate(statuses)]
 x=q.evaluate('(a)=>__egProQA.calcAdherence(a,30,"2026-12-23")',agenda)
 case('AGE-07',{'planned':10,'completed':6,'effectiveDenominator':8,'adherencePct':75,'weeklyFreq':1.4},{k:x[k] for k in ['planned','completed','effectiveDenominator','adherencePct','weeklyFreq']})
 x2=q.evaluate('(a)=>__egProQA.calcAdherence(a,30,"2026-12-23")',agenda+[agenda[0],{'id':'future','date':'2026-12-24','status':'scheduled'},{'id':'old','date':'2026-11-23','status':'completed'},{'id':'invalid','date':'foo','status':'completed'}])
 case('AGE-08',{'planned':10,'adherencePct':75},{k:x2[k] for k in ['planned','adherencePct']})
 empty=q.evaluate('()=>__egProQA.calcAdherence([],30,"2026-12-23")')
 case('AGE-09',{'denom':0,'pct':None},{'denom':empty['effectiveDenominator'],'pct':empty['adherencePct']})
 sets=[{'weightKg':40,'reps':'12','type':'trabalho','done':True},{'weightKg':42.5,'reps':'10','type':'trabalho','done':True},{'weightKg':45,'reps':'8','type':'trabalho','done':True},{'weightKg':20,'reps':'10','type':'aquecimento','done':True}]
 ex={'id':'e1','catalogId':'ex1','name':'Exercício QA','muscle':'Peitoral','block':'principal','sets':sets}
 pres={'id':'p1','studentId':'A','name':'Ficha QA','days':[{'id':'d1','name':'A','exercises':[ex]}]}
 sess={'id':'s1','studentId':'A','date':'2026-12-20','status':'completed','exercises':[ex]}
 other={**sess,'id':'s2','date':'2026-12-01','status':'completed'}
 canceled={**sess,'id':'s3','date':'2026-12-21','status':'canceled'}
 actual=q.evaluate('([p,s])=>({prescribed:__egProQA.analyzePrescription(p).strengthVolumeKg,actual:__egProQA.computeEvolution(s,{fromDate:"2026-12-17",toDate:"2026-12-23"}).totalStrengthVolKg,sessions:__egProQA.computeEvolution(s,{fromDate:"2026-12-17",toDate:"2026-12-23"}).sessionsCount})',[pres,[sess,other,canceled]])
 case('EVO-02',{'prescribed':1265,'actual':1265,'sessions':1},actual)
 cardio={'id':'c1','name':'Bike QA','block':'cardiovascular','sets':[{'done':True,'durationSec':1200,'distanceKm':2.5,'type':'trabalho','weightKg':0,'reps':''}]}
 x=q.evaluate('(s)=>__egProQA.computeEvolution(s)',[{**sess,'exercises':[ex,cardio]}])
 case('EVO-08',{'volume':1265,'cardio':{'sessions':1,'minutes':20,'distanceKm':2.5}},{'volume':x['totalStrengthVolKg'],'cardio':x['cardio']})
 # Calcular anilhas em libras com configuração equivalente; valores comparáveis sem confundir unidade.
 plate=q.evaluate('()=>__egProQA.calcPlates(60,{weightUnit:"kg",equipment:{bar:20,plates:[20,15,10,5,2.5,1.25]}})')
 case('MA015-kg',{'achieved':60,'perSide':[{'plate':20,'count':1}]},{k:plate[k] for k in ['achieved','perSide']})
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r['errors'] or any(not x['passed'] for x in r['cases']) else 0)

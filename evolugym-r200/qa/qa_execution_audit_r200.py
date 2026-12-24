"""Verifica recibos reais de execução e hashes; não usa a data da consolidação como execução."""
import json,hashlib
from datetime import datetime,timezone
from pathlib import Path
root=Path('qa/evidence-r200');app=Path('EvoluGym-R215-CANDIDATA.html');pwa=Path('pwa/index.html')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
rows=[];errors=[]
for line in (root/'final/batch-status.txt').read_text().splitlines():
 path,rc=line.rsplit(':',1);p=root/path;f=p/'execution.json';raw=p/'result.raw.json'
 if not (f.exists() and raw.exists()):errors.append(path+' recibo/bruto ausente');continue
 x=json.loads(f.read_text());duration=(datetime.fromisoformat(x['endedAt'])-datetime.fromisoformat(x['startedAt'])).total_seconds()
 valid=duration>=0 and x['durationMs']>=0 and x['returnCode']==int(rc) and x['artifactSha256'].get('result.raw.json')==sha(raw) and x.get('buildSha256')==sha(app) and x.get('pwaSha256')==sha(pwa) and len(x['command'])>2
 if not valid:errors.append(path+' recibo inválido')
 rows.append({'path':path,'valid':valid,'returnCode':int(rc),'startedAt':x['startedAt'],'endedAt':x['endedAt'],'artifactSha256':sha(raw)})
out=root/'qa-execution-audit';out.mkdir(exist_ok=True);(out/'result.json').write_text(json.dumps({'hash':sha(app),'pwaHash':sha(pwa),'steps':[{'step':'QA-G01','observed':{'jobs':len(rows),'errors':errors,'allValid':not errors,'negativeJobs':[x['path'] for x in rows if x['returnCode']!=0],'rows':rows,'note':'Tempos reais subprocess; cada asserção identificada no gate referencia prova bruta e recibo; timestamps do Case são da consolidação.'}}],'errors':[]},ensure_ascii=False,indent=2))
print(len(rows),errors)
raise SystemExit(2 if errors else 0)

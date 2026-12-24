"""Consolida IDs e status dos diagnósticos realmente executados (sem fabricar resultados)."""
import json,hashlib,collections
from pathlib import Path
root=Path('qa/evidence-r200');p=root/'diagnostic-parity'
r=json.load(open(p/'result.json'));assert r['hash']==hashlib.sha256(Path('output/R230-CANDIDATA.html').read_bytes()).hexdigest()
A,B,P,C=[json.load(open(p/(v+'.json'))) for v in ['R165','R175','R175-pro','R200']]
a={x['id'] for x in A['checks']};b={x['id'] for x in B['checks']};pro={x['id'] for x in P};c={x['id'] for x in C['checks']}
rows=[{'id':x['id'],'status':x['status'],'assertions':len(x.get('assertions',[])),'actualPositiveAssertions':sum(z.get('tipo')=='asserção' and z.get('resultado') is True for z in x.get('assertions',[])),'oldLegacy':x['id'] in a|b,'oldPro':x['id'] in pro} for x in C['checks']]
old=a|b|pro
valid=all(x['status'] in ('PASS','MANUAL') for x in rows if x['id'] in old) and old<=c
noauto=all(x['assertions']>0 and x['actualPositiveAssertions']>0 for x in rows if x['status']=='PASS')
obs={'legacy165':len(A['checks']),'legacy175':len(B['checks']),'pro175':len(P),'common':len(b&pro),'union':len(old),'candidate':len(c),'candidateRaw':len(C['checks']),'new':sorted(c-old),'missingLegacy':sorted((a|b)-c),'missingPro':sorted(pro-c),'allOldExecutedOrHonestManual':valid,'noAutomaticPass':noauto,'newReason':'Controles adicionais identificados na lista new: PDFs, paridade de catálogo, cancelamento, atomicidade, modo aluno, sanitização e isolamento, situações de alunos, PDF binário, escopo de exemplos, PSE, indicadores avançados, prontidão e relatório performance.','candidateCounts':dict(collections.Counter(x['status'] for x in rows)),'actualRevision':C['revision'],'alias':'R200.json é nome histórico do executor, conteúdo comprovado R230','rows':rows}
(p/'coverage.json').write_text(json.dumps(obs,ensure_ascii=False,indent=2));r['steps']=[x for x in r['steps'] if x['step']!='parity']+[{'step':'parity','observed':obs}];(p/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print({k:v for k,v in obs.items() if k!='rows'})

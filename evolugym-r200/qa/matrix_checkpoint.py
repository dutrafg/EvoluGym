"""Matriz inicial: somente requisitos completos com evidência da build atual são registrados."""
import json,hashlib,re,subprocess,shutil
from pathlib import Path
from runner_r193 import Case,gate,load_manifest,sha
root=Path(__file__).resolve().parents[1]
app=root/'EvoluGym-R198-CANDIDATA.html'
manifest=load_manifest(root/'qa/EVOLUGYM-MANIFESTO-309.json')
ev=root/'qa/evidence-r198/current';dest=ev/'canonical';dest.mkdir(exist_ok=True)
build=sha(app);records=[]
def load(rel,hashkey):
 p=ev/rel;d=json.loads(p.read_text());assert d[hashkey]==build,(rel,d[hashkey],build);return d
def case(cid,procedure,fn):
 c=Case(cid,manifest,app,dest,'R198');c.step(procedure)
 try:fn(c);record=c.finish()
 except Exception as e:record=c.finish(str(e))
 support={'CAT-02':['catalog/result.json','catalog/baseline.json'],'CAT-03':['catalog/result.json','catalog/baseline.json'],'CAT-04':['catalog/result.json','catalog/baseline.json'],'CAT-05':['catalog/result.json'],'MA008':['students/results.json'],'MA026':['backup/result.json','backup/aderencia.pdf'],'PDF-01':['backup/result.json','backup/aderencia.pdf'],'LOAD-04':['diagnostic/result.json','diagnostic/audit.json'],'BASE-06':['rebuild.log']}[cid]
 for rel in support:
  # Evidence stays portable; no absolute filesystem paths.
  target=dest/'support'/rel;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ev/rel,target)
  key=target.relative_to(dest).as_posix()
  record['evidencePaths'].append(key);record['evidenceHashes'][key]=sha(target)
 records.append(record)
# Arquivos brutos completos são preservados na mesma árvore de evidência.
catalog=load('catalog/result.json','revisionHash')
base=json.loads((ev/'catalog/baseline.json').read_text());canonical=sorted(x['id'] for x in base)
byid={x['caseId']:x for x in catalog['cases']}
for cid in ['CAT-02','CAT-03','CAT-04']:
 def verify(c,cid=cid):
  v=byid[cid];c.equal('IDs canônicos no DOM de '+cid,canonical,sorted(v.get('ids',[])))
  c.equal('sem duplicatas neste consumidor',532,len(set(v.get('ids',[]))))
  if cid in ['CAT-03','CAT-04']:c.equal('último ID selecionado pelo botão público',True,v.get('lastSelectable'))
 case(cid,'qa/catalog_r195.py: '+cid+'; carregar Mostrar todos, coletar data-catalog-id e selecionar último quando aplicável',verify)
def compare_queries(c):
 for ctx in ['biblioteca','prescricao','programas']:
  v=byid['CAT-05-'+ctx]['queryIds'];c.equal(ctx+': conjuntos com e sem acento',sorted(v['tríceps']),sorted(v['triceps']));c.equal(ctx+': contagem textual',92,len(v['tríceps']))
 sets=[sorted(byid['CAT-05-'+ctx]['queryIds']['tríceps']) for ctx in ['biblioteca','prescricao','programas']]
 c.equal('igualdade de resultados entre os três consumidores',sets[0],sets[1]);c.equal('igualdade biblioteca/programas',sets[0],sets[2])
case('CAT-05','qa/catalog_r195.py: pesquisar tríceps e triceps por UI nas três interfaces',compare_queries)
stu=load('students/results.json','sha256');v=next(x for x in stu['cases'] if x['id']=='R194-modo-aluno-sem-ficha')
case('MA008','qa/student_regression_r194.py: abrir aluno sem ficha por /aluno/:id, confirmar ID e bloqueio',lambda c:(c.equal('resultado do cenário sem ficha','PASS',v['status']),c.equal('mensagem de bloqueio','Nenhuma ficha vigente para este aluno',v['observed'].get('message'))))
backup=load('backup/result.json','sha256');flow={s['step']:s['observed'] for s in backup['steps']}
r=flow['execução e agenda reconciliadas']
case('MA026','qa/backup_flow_r198.py: agendar dois homônimos e iniciar pelo vínculo exato; concluir, ler IndexedDB e PDF de aderência',lambda c:(c.equal('outro compromisso permanece agendado','scheduled',r['otherAppointmentStatus']),c.equal('três séries vinculadas, volume','1350',str(r['volumeKg'])),c.equal('aderência 100% do aluno correto',True,'100%' in flow['PDF nativo aderencia'])))
def pdf(c):
 path=ev/'backup/aderencia.pdf'; txt=subprocess.check_output(['pdftotext',str(path),'-'],text=True)
 c.equal('assinatura arquivo real',b'%PDF-'.hex(),path.read_bytes()[:5].hex());c.equal('aluno presente',True,'Gabriel QA' in txt);c.equal('classificação percentual coerente',True,'100%' in txt)
case('PDF-01','qa/backup_flow_r198.py: clique no botão PDF Aderência do módulo Evolução; imprimir a aba nativa para PDF com Chromium e reabrir texto',pdf)
stress=load('diagnostic/result.json','hash')
def load50(c):
 x=next(x for x in stress['stress'] if x['records']==50000);c.equal('gravação e leitura nativas de 50.000',True,'Gravados: 50000' in x['observed'] and 'Lidos: 50000' in x['observed']);c.equal('medição temporal disponível',True,x['elapsedMs']>0)
case('LOAD-04','qa/diagnostic_r198.py: executar estresse nativo de 50.000 no modo Auditoria; banco temporário',load50)
case('BASE-06','source/build_r198.py: recompilar HTML e PWA separadamente com Python; comparar bytes',lambda c:(c.equal('hash HTML reconstruído',build,sha('/tmp/eg-r198-rebuild.html')),c.equal('hash PWA reconstruída',sha(root/'pwa/index.html'),sha('/tmp/eg-r198-pwa.html'))))
gate_result=gate(manifest,records,app,dest)
(dest/'executed.json').write_text(json.dumps({'revision':'R198','buildSha256':build,'results':records,'gate':gate_result},ensure_ascii=False,indent=2))
statuses={x['caseId']:x['status'] for x in records}
lines=['# EvoluGym R198 — matriz de continuidade (NÃO HOMOLOGADA)','',f'Hash: {build}',f'Executados por asserções específicas nesta matriz: {len(records)}/309. Não inclui contagem de smoke, de controles unitários ou diagnóstico interno.','', '| ID | Prioridade | Estado | Requisito | Evidência |','|---|---|---|---|---|']
for cid,spec in manifest.items():
 state=statuses.get(cid,'SKIPPED')
 if cid not in statuses and spec.get('environmentRequired') in ('android_physical','physical_device'):state='MANUAL'
 lines.append(f"| {cid} | {spec['priority']} | {state} | {spec['description'].replace('|','/')} | "+(f"canonical/cases/{cid}.json" if cid in statuses else "Caso integral não executado; não aprovado.")+" |")
(dest/'EVOLUGYM-R198-MATRIZ-309-PARCIAL.md').write_text('\n'.join(lines)+'\n')
print('DECISÃO',gate_result['decision'],'EXECUTADOS',len(records),'PASS',sum(x['status']=='PASS' for x in records))

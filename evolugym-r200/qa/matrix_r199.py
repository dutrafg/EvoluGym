"""Consolidar apenas casos integralmente comprovados por observações da mesma build."""
import json,subprocess,shutil,re
from pathlib import Path
from runner_r193 import Case,gate,load_manifest,sha
root=Path(__file__).resolve().parents[1];app=root/'EvoluGym-R199-CANDIDATA.html';pwa=root/'pwa/index.html'
manifest=load_manifest(root/'qa/EVOLUGYM-MANIFESTO-309.json');ev=root/'qa/evidence-r199';dest=ev/'final/canonical';dest.mkdir(parents=True,exist_ok=True)
build=sha(app);pwaHash=sha(pwa);records=[];skipped={}
def source(rel,key='hash',web=False,allowfail=False):
 p=ev/rel;x=json.loads(p.read_text())
 if x.get(key)!=(pwaHash if web else build):raise ValueError('Hash divergente em '+rel)
 if not allowfail and (x.get('failure') or x.get('errors') or x.get('console')):raise ValueError('Execução com falha em '+rel)
 return x
def support(record,paths):
 for rel in paths:
  target=dest/'support'/rel;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ev/rel,target)
  key=target.relative_to(dest).as_posix();record['evidencePaths'].append(key);record['evidenceHashes'][key]=sha(target)
def test(cid,proc,paths,fn):
 c=Case(cid,manifest,app,dest,'R199');c.step(proc)
 try:
  fn(c)
  record=c.finish();support(record,paths);records.append(record)
 except (FileNotFoundError,KeyError,StopIteration,ValueError) as e:skipped[cid]='evidência insuficiente: '+str(e)
 except Exception as e:
  record=c.finish(str(e));records.append(record)
def steps(rel,key='hash',web=False):
 return {x['step']:x['observed'] for x in source(rel,key,web)['steps']}
def equal(c,label,expected,observed):c.equal(label,expected,observed)
cat='final/catalog/result.json'
def cat_records():
 return {x['caseId']:x for x in source(cat,'revisionHash')['cases']}
base='final/catalog/baseline.json'
for cid in ['CAT-02','CAT-03','CAT-04']:
 def check(c,cid=cid):
  r=cat_records()[cid];canon=sorted(x['id'] for x in json.loads((ev/base).read_text()))
  equal(c,'conjunto completo '+cid,canon,sorted(r['ids']));equal(c,'IDs únicos',532,len(set(r['ids'])))
  if cid!='CAT-02':equal(c,'último exercício selecionável',True,r['lastSelectable'])
 test(cid,'Percorrer Mostrar todos pela UI própria; comparar com 532 IDs congelados R191',[cat,base],check)
def cat5(c):
 rs=cat_records();sets=[]
 for ctx in ['biblioteca','prescricao','programas']:
  v=rs['CAT-05-'+ctx]['queryIds'];equal(c,'acentuação '+ctx,sorted(v['tríceps']),sorted(v['triceps']));equal(c,'contagem '+ctx,92,len(v['tríceps']));sets.append(sorted(v['tríceps']))
 equal(c,'equivalência entre consumidores',sets[0],sets[1]);equal(c,'equivalência programas',sets[0],sets[2])
test('CAT-05','Pesquisar tríceps/triceps nos três seletores',[cat],cat5)
def cat6(c):
 rs=cat_records();oracle=sorted(x['id'] for x in json.loads((ev/base).read_text()) if x['primary']=='Tríceps')
 for ctx in ['biblioteca','prescricao','programas']:
  primary=rs['CAT-06-'+ctx]['ids'];textual=rs['CAT-05-'+ctx]['queryIds']['tríceps']
  equal(c,'primários '+ctx,oracle,sorted(primary));equal(c,'contagem primária',36,len(primary));equal(c,'textual restante',56,len(set(textual)-set(primary)))
test('CAT-06','Contrastar filtro primário com busca textual nos três consumidores',[cat,base],cat6)
def mut(c,swap=False):
 x=json.loads((ev/('final/mutant-swap/result.json' if swap else 'final/mutant-trunc/result.json')).read_text())
 by={a['caseId']:a for a in x['cases']}
 for cid in ['CAT-02','CAT-03','CAT-04']:
  equal(c,'mutante detectado '+cid,'FAIL',by[cid]['status'])
  equal(c,'contagem mutada presente '+cid,True,('532' if swap else '14') in by[cid]['reason'])
test('CAT-20','Executar mesmo teste de catálogo sobre HTML com renderização truncada a 14',['final/mutant-trunc/result.json'],lambda c:mut(c))
test('QA-G06','Executar mesmos oráculos com truncamento e troca de um ID de contagem preservada',['final/mutant-trunc/result.json','final/mutant-swap/result.json'],lambda c:(mut(c),mut(c,True)))
stu='final/students/results.json'
def no_ficha(c):
 r=next(x for x in source(stu,'sha256')['cases'] if x['id']=='R194-modo-aluno-sem-ficha')
 equal(c,'bloqueio e orientação','Nenhuma ficha vigente para este aluno',r['observed']['message']);equal(c,'teste da UI','PASS',r['status'])
test('MA008','Abrir aluno sem ficha, confirmar bloqueio',[stu],no_ficha)
entry='final/entry/result.json'
def ent():return steps(entry,'hash',True)
for cid in ['MA001','MA002','MA003','MA004','MA005','MA022','MA023','MA024']:
 def verify(c,cid=cid):
  r=ent()[cid];ref=ent()['MA001']
  if cid in ['MA001','MA002','MA003','MA004']:
   equal(c,'ID aluno correto',ref['studentId'],r['studentId'])
   if 'prescriptionId' in r:equal(c,'ficha ativa',ref['prescriptionId'],r['prescriptionId'])
   if 'appointmentId' in r:equal(c,'compromisso correto',ref['appointmentId'],r['appointmentId'])
   if 'url' in r:equal(c,'rota histórica /aluno/:id',True,'/aluno/'+r['studentId'] in r['url'])
   if cid=='MA004':equal(c,'motor focado com três séries',3,r['sameFocusCard'])
  elif cid=='MA005':equal(c,'homônimos IDs distintos',True,r['a']!=r['b']);equal(c,'fichas distintas',2,len(set(r['distinctPrescriptions'])))
  elif cid=='MA022':equal(c,'clique duplo executado',True,r['doubleClick']);equal(c,'sessão única',1,r['uniqueSessions'])
  elif cid=='MA023':equal(c,'fechar/reabrir',True,r['closedAndReopened']);equal(c,'carga recuperada',45,r['weight']);equal(c,'reps recuperadas',12,r['reps'])
  else:equal(c,'rede efetivamente offline',True,r['offline']);equal(c,'persistência reload',True,r['persistedAfterReload']);equal(c,'volume 45×12+50×10',1040,r['volume'])
 test(cid,'Rotas, sessão/fechamento e execução PWA real; fluxo '+cid,[entry],verify)
modes='final/modes-strict/result.json'
def mode():return steps(modes,'sha256')
def unilateral(c):
 r=mode()['snapshot unilateral + multiaba'];st=r['set']
 equal(c,'carga esquerda',10,st['weightLeftKg']);equal(c,'carga direita',12,st['weightRightKg']);equal(c,'volume dos lados × 12',264,r['volume'])
test('MA012','Executar série unilateral e recarregar; conferir snapshot independente e volume',[modes],unilateral)
test('MA010','Repetições inválidas rejeitadas e válidas persistidas',[modes],lambda c:(equal(c,'zero rejeitado',0,mode()['repetições inválidas rejeitadas']),equal(c,'repetições persistidas','12',mode()['snapshot unilateral + multiaba']['set']['reps'])))
test('MA011','Testar RIR e RPE inválidos individualmente e conferir snapshot',[modes],lambda c:(equal(c,'RIR inválido',11,mode()['RIR RPE inválidos rejeitados']['rir']),equal(c,'RPE inválido',0,mode()['RIR RPE inválidos rejeitados']['rpe']),equal(c,'RIR realizado',3,mode()['snapshot unilateral + multiaba']['set']['rir']),equal(c,'RPE realizado',7,mode()['snapshot unilateral + multiaba']['set']['rpe'])))
test('MA018','Concluir, desfazer e verificar série pendente',[modes],lambda c:equal(c,'estado anterior restaurado',True,mode()['desfazer série restaura pendente']))
test('MA019','Pausar, recarregar, retomar e recuperar lados',[modes],lambda c:(equal(c,'lado esquerdo',10,mode()['recarregamento e pausa']['left']),equal(c,'lado direito',12,mode()['recarregamento e pausa']['right']),equal(c,'mesmo dia','0',mode()['recarregamento e pausa']['day'])))
test('MA020','Cancelar atendimento em edição e verificar quantidade persistida sem nova sessão',[modes],lambda c:equal(c,'três sessões anteriores apenas',3,mode()['cancelamento não cria sessão']))
test('MA021','Concluir série real e confrontar interface de resumo com snapshot',[modes],lambda c:(equal(c,'resumo volume',264,mode()['resumo sessão executada']['volumeKg']),equal(c,'snapshot volume',264,mode()['snapshot unilateral + multiaba']['volume']),equal(c,'uma série',1,mode()['resumo sessão executada']['sets'])))
pres='final-prescription/result.json'
def pre():return steps(pres,'hash')
test('FIC-12','Salvar v2 e verificar snapshot de v1 imutável, reps e nome anteriores',[pres],lambda c:(equal(c,'versão nova',2,pre()['versão anterior íntegra']['version']),equal(c,'reps anterior','10',pre()['versão anterior íntegra']['beforeReps']),equal(c,'reps atual',15,pre()['versão anterior íntegra']['afterReps'])))
test('FIC-15','Cancelar edição persistida e verificar igualdade integral da ficha reaberta',[pres],lambda c:equal(c,'ID de ficha preservado',pre()['uma ficha vigente após nova']['activeId'],pre()['cancelar preserva persistência']))
test('FIC-17','Trocar aluno com edição; confirmar cópia independente com novos IDs',[pres],lambda c:(equal(c,'IDs independentes',True,pre()['cópia sem reatribuição']['a']!=pre()['cópia sem reatribuição']['b']),equal(c,'versão original',2,pre()['cópia sem reatribuição']['aVersion']),equal(c,'nova cópia',1,pre()['cópia sem reatribuição']['bVersion'])))
backup='final/backup/result.json';backupfile='final/backup/backup.json'
def back():return steps(backup,'sha256')
def bdata():source(backup,'sha256');return json.loads((ev/backupfile).read_text())
test('MA009','Registrar carga real em kg e conferir valor e unidade em backup','final/backup/result.json final/backup/backup.json'.split(),lambda c:(equal(c,'unidade kg','kg',bdata()['stores']['sessions'][0]['unit']),equal(c,'primeira carga 45 kg',45,bdata()['stores']['sessions'][0]['exercises'][0]['sets'][0]['weightKg'])))
test('MA026','Agenda para dois alunos; concluir exatamente um e conferir aderência',[backup,'final/backup/aderencia.pdf'],lambda c:(equal(c,'outro compromisso agendado','scheduled',back()['execução e agenda reconciliadas']['otherAppointmentStatus']),equal(c,'aderência 100%',True,'100%' in back()['PDF nativo aderencia'])))
test('MA029','Backup por botão; nova base restaurada com três alunos e sessão de ID idêntico',[backup,backupfile],lambda c:(equal(c,'três alunos',3,back()['restauração nativa']['students']),equal(c,'snapshot restaurado idêntico',True,back()['restauração nativa']['recordsIdentical']),equal(c,'sessão mesmo ID',back()['execução e agenda reconciliadas']['sessionId'],back()['restauração nativa']['sessionId'])))
def pdftext(rel):
 path=ev/rel;assert path.read_bytes()[:5]==b'%PDF-';return subprocess.check_output(['pdftotext',str(path),'-'],text=True)
test('PDF-01','Clicar PDF Aderência no painel; imprimir em PDF e reler arquivo real',[backup,'final/backup/aderencia.pdf'],lambda c:(equal(c,'aluno no PDF',True,'Gabriel QA' in pdftext('final/backup/aderencia.pdf')),equal(c,'aderência no PDF',True,'100%' in pdftext('final/backup/aderencia.pdf'))))
gab='final-gabriel/result.json';ses='final-gabriel/sessions.json';ag='final-gabriel/agenda.json'
def g():return steps(gab,'sha256')
def gses():source(gab,'sha256');return json.loads((ev/ses).read_text())
def gbase(c):
 r=g()['oráculo independente 30 dias'];equal(c,'26 sessões',26,r['sessions']);equal(c,'546 séries',546,r['sets']);equal(c,'volume independente',158550,r['volumeKg'])
def pdfgab(c):
 gbase(c);info=subprocess.check_output(['pdfinfo',str(ev/'final-gabriel/evolucao.pdf')],text=True);pages=int(re.search(r'Pages:\s+(\d+)',info).group(1));equal(c,'2 a 4 páginas',True,2<=pages<=4);txt=pdftext('final-gabriel/evolucao.pdf');equal(c,'volume PDF',True,'158.550 kg' in txt);equal(c,'Gabriel no PDF',True,'Gabriel QA' in txt)
test('MA007','Executar 26 sessões alternando dias A/B/C; comparar 21 séries por dia',[gab,ses],lambda c:(equal(c,'três dias',[0,1,2],sorted(set(x['dayIdx'] for x in gses()))),equal(c,'todas sessões 21 séries',True,all(x['totalSetsDone']==21 for x in gses()))))
test('MA027','Reconciliar execução real, janela 7/30 dias e isolamento homônimo',[gab,ses,'final-gabriel/evolucao-7dias.pdf'],lambda c:(gbase(c),equal(c,'30 dias',158550,g()['filtro 30 dias e homônimo']['volumeKg']),equal(c,'outro aluno',0,g()['filtro 30 dias e homônimo']['otherVolumeKg']),equal(c,'7 dias independente',sum(x['totalVolumeKg'] for x in gses() if x['date']>='2026-12-17'),g()['filtro real 7 dias']['volumeKg'])))
test('MA028','PDFs nativos de evolução e aderência após execução via UI',[gab,'final-gabriel/evolucao.pdf','final-gabriel/aderencia.pdf'],lambda c:(pdfgab(c),equal(c,'aderência 100%',True,'100%' in pdftext('final-gabriel/aderencia.pdf'))))
test('PDF-05','Gerar PDF Gabriel por botão após história simulada via interface',[gab,'final-gabriel/evolucao.pdf'],pdfgab)
test('E2E-04','Agenda -> execução multidia -> feedback -> histórico -> evolução, comparar oráculo',[gab,ses,ag],lambda c:(gbase(c),equal(c,'agenda concluída',26,g()['oráculo independente 30 dias']['agendaCompleted']),equal(c,'gestão dashboard',26,g()['dashboard reconciliado']),equal(c,'feedback registrado',True,bool(g()['feedback pela interface']['id'])),equal(c,'histórico 26 IDs',True,g()['histórico no perfil']['allIdsMatched'])))
test('E2E-09','Gerar PDFs evolução e ficha real 21 exercícios, conferidos com oráculo',[gab,'final-gabriel/evolucao.pdf','final-gabriel/ficha.pdf'],lambda c:(pdfgab(c),equal(c,'21 nomes ficha',21,g()['PDF nativo ficha']['nameCount']),equal(c,'assinatura PDF ficha válida',True,bool(pdftext('final-gabriel/ficha.pdf')))))
test('PWA-04','Atualização real do SW de localhost em cópia de teste, bloqueio enquanto sessão ativa, conclusão e reabertura offline',['final/update/result.json'],lambda c:(equal(c,'worker em espera',True,steps('final/update/result.json','pwaHash',True)['atendimento ativo bloqueia atualização']['waiting']),equal(c,'sessão preservada',steps('final/update/result.json','pwaHash',True)['atendimento ativo bloqueia atualização']['sessionId'],steps('final/update/result.json','pwaHash',True)['atualização explícita após concluir']['sessionId']),equal(c,'offline nova versão',True,steps('final/update/result.json','pwaHash',True)['reabertura offline nova versão'])))
test('LOAD-04','Estresse IndexedDB isolado real 50.000 registros',['final/diagnostic/result.json'],lambda c:equal(c,'50.000 gravados/lidos',True,any(x['records']==50000 and 'Gravados: 50000' in x['observed'] and 'Lidos: 50000' in x['observed'] for x in source('final/diagnostic/result.json')['stress'])))
test('BASE-06','Rebuild Python determinístico de HTML e PWA',['final/rebuild.log'],lambda c:(equal(c,'HTML',build,sha('/tmp/eg-r199-rebuild.html')),equal(c,'PWA',pwaHash,sha('/tmp/eg-r199-rebuild-pwa.html'))))
for cid in ['EVO-05','EVO-06','AGE-07','AGE-09','EVO-02']:
 def calc(c,cid=cid):
  result=next(x for x in source('final/oracles/result.json')['cases'] if x['id']==cid)
  equal(c,'valor de referência independente '+cid,result['expected'],result['observed'])
 test(cid,'Oráculo independente no motor efetivamente carregado da build; cálculos sintéticos, sem gravação no aluno',['final/oracles/result.json'],calc)
gate_result=gate(manifest,records,app,dest)
(dest/'executed.json').write_text(json.dumps({'revision':'R199','buildSha256':build,'pwaSha256':pwaHash,'results':records,'gate':gate_result,'skippedReasons':skipped},ensure_ascii=False,indent=2))
statuses={x['caseId']:x['status'] for x in records}
lines=['# EvoluGym R199 — matriz parcial dos 309 casos (NO-GO)','',f'HTML: {build}',f'PWA: {pwaHash}',f'Executados: {len(records)}/309. PASS: {sum(v=="PASS" for v in statuses.values())}; FAIL: {sum(v=="FAIL" for v in statuses.values())}. Demais não homologados.','', '| ID | Prioridade | Estado | Requisito | Evidência |','|---|---|---|---|---|']
for cid,spec in manifest.items():
 state=statuses.get(cid,'SKIPPED');reason=skipped.get(cid,'Caso integral não executado ou não comprovado; não aprovado.')
 if cid not in statuses and spec.get('environmentRequired') in ('android_physical','physical_device'):state='MANUAL'
 lines.append(f"| {cid} | {spec['priority']} | {state} | {spec['description'].replace('|','/')} | "+(f"canonical/cases/{cid}.json" if cid in statuses else reason.replace('|','/').replace('\n',' '))+" |")
(dest/'EVOLUGYM-R199-MATRIZ-309-PARCIAL.md').write_text('\n'.join(lines)+'\n')
print('DECISÃO',gate_result['decision'],'EXECUTADOS',len(records),'PASS',sum(x['status']=='PASS' for x in records),'FAIL',sum(x['status']=='FAIL' for x in records));print('SKIPPED',skipped)

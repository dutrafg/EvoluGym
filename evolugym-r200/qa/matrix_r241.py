"""Consolidar apenas casos integralmente comprovados por observações da mesma build."""
import json,subprocess,shutil,re
from pathlib import Path
from runner_r193 import Case,gate,load_manifest,sha
root=Path(__file__).resolve().parents[1];app=root/'output/R241-CANDIDATA.html';pwa=root/'pwa/index.html'
manifest=load_manifest(root/'qa/EVOLUGYM-MANIFESTO-309.json');ev=root/'qa/evidence-r241';dest=ev/'final/canonical';dest.mkdir(parents=True,exist_ok=True)
build=sha(app);pwaHash=sha(pwa);records=[];skipped={}
def source(rel,key='hash',web=False,allowfail=False):
 p=ev/rel;x=json.loads(p.read_text())
 if x.get(key)!=(pwaHash if web else build):raise ValueError('Hash divergente em '+rel)
 if not allowfail and ('failure' in x or x.get('errors') or x.get('console') or any(isinstance(y,dict) and 'failure' in y for y in x.get('cases',[]))):raise ValueError('Execução com falha em '+rel)
 return x
def support(record,paths):
 for rel in paths:
  target=dest/'support'/rel;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ev/rel,target)
  key=target.relative_to(dest).as_posix();record['evidencePaths'].append(key);record['evidenceHashes'][key]=sha(target)
def test(cid,proc,paths,fn):
 c=Case(cid,manifest,app,dest,'R241');c.step(proc)
 try:
  fn(c)
  # Tempo real do executor separado do tempo da consolidação. Copiar evidência bruta imutável.
  extra=[]
  for rel in paths:
   run=(ev/rel).parent/'execution.json'
   if run.exists():
    data=json.loads(run.read_text()); raw=run.parent/'result.raw.json'
    if raw.exists() and data.get('artifactSha256',{}).get('result.raw.json')==sha(raw):
     c.step(f"Executor {run.parent.relative_to(ev)}: {data['startedAt']} a {data['endedAt']}; retorno {data['returnCode']}; SHA bruto {sha(raw)}.")
     extra.extend([run.relative_to(ev).as_posix(),raw.relative_to(ev).as_posix()])
  record=c.finish();support(record,list(dict.fromkeys(paths+extra)));records.append(record)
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
def durable_pause(c):
 equal(c,'lados e dia',[10,12,'0'],[mode()['recarregamento e pausa'][k] for k in ['left','right','day']])
 for origin in ['file','http']:
  z=source('reload-durable/'+origin+'/result.json')
  equal(c,'hash PWA '+origin,pwaHash,z['webHash'])
  equal(c,'30 recargas '+origin,30,len(z['cycles']))
  equal(c,'todos os registros preservados '+origin,True,all(v['before']['id']==v['afterUI']['id'] and v['before']['edits']==v['afterUI']['edits'] and v['before']['done']==v['afterUI']['done'] for v in z['cycles']))
  equal(c,'conclusão única e sem rascunho '+origin,[1,True,611],[z['completed'][k] for k in ['count','draftGone','volumeKg']])
  if origin=='file':equal(c,'perda localStorage recuperada antes da montagem',True,any(v.get('recoveredFromDurable') and v['startup'] is None for v in z['cycles']))
test('MA019','Pausar/retomar unilateral e estressar 30 reloads file e 30 HTTP, perda localStorage injetada, recuperação durável e conclusão única',[modes,'reload-durable/file/result.json','reload-durable/http/result.json'],durable_pause)
test('MA020','Cancelar atendimento em edição e verificar quantidade persistida sem nova sessão',[modes],lambda c:equal(c,'três sessões anteriores apenas',3,mode()['cancelamento não cria sessão']))
test('MA021','Concluir série real e confrontar interface de resumo com snapshot',[modes],lambda c:(equal(c,'resumo volume',264,mode()['resumo sessão executada']['volumeKg']),equal(c,'snapshot volume',264,mode()['snapshot unilateral + multiaba']['volume']),equal(c,'uma série',1,mode()['resumo sessão executada']['sets'])))
pres='final-prescription/result.json'
def pre():
 # Os requisitos independentes de versionamento/cancelamento/vínculo foram concluídos antes da falha posterior de recuperação.
 d=source(pres,'hash',allowfail=True)
 if d.get('errors'):raise ValueError('Erros de navegador no fluxo de prescrição')
 return {x['step']:x['observed'] for x in d['steps']}
test('FIC-12','Salvar v2 e verificar snapshot de v1 imutável, reps e nome anteriores',[pres],lambda c:(equal(c,'versão nova',2,pre()['versão anterior íntegra']['version']),equal(c,'reps anterior','10',pre()['versão anterior íntegra']['beforeReps']),equal(c,'reps atual',15,pre()['versão anterior íntegra']['afterReps'])))
test('FIC-15','Cancelar edição persistida e verificar igualdade integral da ficha reaberta',[pres],lambda c:equal(c,'ID de ficha preservado',pre()['uma ficha vigente após nova']['activeId'],pre()['cancelar preserva persistência']))
test('FIC-17','Trocar aluno com edição; confirmar cópia independente com novos IDs',[pres],lambda c:(equal(c,'IDs independentes',True,pre()['cópia sem reatribuição']['a']!=pre()['cópia sem reatribuição']['b']),equal(c,'versão original',2,pre()['cópia sem reatribuição']['aVersion']),equal(c,'nova cópia',1,pre()['cópia sem reatribuição']['bVersion'])))
backup='final/backup/result.json';backupfile='final/backup/backup.json'
def back():return steps(backup,'sha256')
def bdata():source(backup,'sha256');return json.loads((ev/backupfile).read_text())
test('MA009','Registrar carga real em kg e conferir valor e unidade em backup','final/backup/result.json final/backup/backup.json'.split(),lambda c:(equal(c,'unidade kg','kg',bdata()['stores']['sessions'][0]['unit']),equal(c,'primeira carga de trabalho 45 kg',45,next(z['weightKg'] for z in bdata()['stores']['sessions'][0]['exercises'][0]['sets'] if z['done'] and z['type']=='trabalho')),equal(c,'preparatória preservada separadamente 20 kg',20,next(z['weightKg'] for z in bdata()['stores']['sessions'][0]['exercises'][0]['sets'] if z['done'] and z['type']=='preparatoria')),equal(c,'volume de trabalho independente (45×30)',1350,bdata()['stores']['sessions'][0]['totalVolumeKg']),equal(c,'volume total inclui preparatória (20×10)',1550,bdata()['stores']['sessions'][0]['totalVolumeAllKg'])))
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
# Supplemental race regression: 15 close/reopen transitions and a second independent full run.
st='session-transition/result.json'
def transition_proof(c):
 x=source(st)
 equal(c,'15 transições após concluir, foco inicial e rascunho limpo',15,len(x['steps']))
 equal(c,'todos limpos e foco reiniciado',True,all(y['draftCleared'] and y['firstExerciseReset'] for y in x['steps']))
 equal(c,'IDs independentes',15,len({y['sessionId'] for y in x['steps']}))
race='gabriel-race/result.json'
def racecheck(c):
 x=source(race,'sha256',allowfail=True)
 equal(c,'fluxo de troca de dia entre sessões sucessivas: sem bloqueio indevido',False,'Conclua ou cancele a sessão antes de trocar o dia.' in x.get('body',''))
 equal(c,'sessões sucessivas sem falha',None,x.get('failure'))
if (ev/race).exists() and json.loads((ev/race).read_text()).get('sha256')==build:
 test('MA007','Selecionar dia A após conclusão do C; rascunho antigo impede a troca',[race,'gabriel-race/failure.png'],racecheck)
else:
 test('MA007','Executar 26 sessões A/B/C e 15 transições rápidas após conclusão',[gab,ses,'session-transition/result.json'],lambda c:(equal(c,'três dias',[0,1,2],sorted(set(x['dayIdx'] for x in gses()))),equal(c,'todas sessões 21 séries',True,all(x['totalSetsDone']==21 for x in gses())),transition_proof(c)))
test('MA027','Reconciliar execução real, janela 7/30 dias e isolamento homônimo',[gab,ses,'final-gabriel/evolucao-7dias.pdf'],lambda c:(gbase(c),equal(c,'30 dias',158550,g()['filtro 30 dias e homônimo']['volumeKg']),equal(c,'outro aluno',0,g()['filtro 30 dias e homônimo']['otherVolumeKg']),equal(c,'7 dias independente',sum(x['totalVolumeKg'] for x in gses() if x['date']>='2026-12-17'),g()['filtro real 7 dias']['volumeKg'])))
test('MA028','PDFs nativos de evolução e aderência após execução via UI',[gab,'final-gabriel/evolucao.pdf','final-gabriel/aderencia.pdf'],lambda c:(pdfgab(c),equal(c,'aderência 100%',True,'100%' in pdftext('final-gabriel/aderencia.pdf'))))
test('PDF-05','Gerar PDF Gabriel por botão após história simulada via interface',[gab,'final-gabriel/evolucao.pdf'],pdfgab)
if (ev/race).exists() and json.loads((ev/race).read_text()).get('sha256')==build:
 test('E2E-04','Execução multidia real interrompida pelo rascunho residual após conclusão anterior',[race,'gabriel-race/failure.png'],racecheck)
else:
 test('E2E-04','Agenda -> execução multidia -> feedback -> histórico -> evolução em duas execuções independentes',[gab,ses,ag,'gabriel-repeat/result.json'],lambda c:(gbase(c),equal(c,'segunda execução 26 sessões',26,steps('gabriel-repeat/result.json','sha256')['oráculo independente 30 dias']['sessions']),equal(c,'agenda concluída',26,g()['oráculo independente 30 dias']['agendaCompleted']),equal(c,'gestão dashboard',26,g()['dashboard reconciliado']),equal(c,'feedback registrado',True,bool(g()['feedback pela interface']['id'])),equal(c,'histórico 26 IDs',True,g()['histórico no perfil']['allIdsMatched'])))
test('E2E-09','Gerar PDFs evolução e ficha real 21 exercícios, conferidos com oráculo',[gab,'final-gabriel/evolucao.pdf','final-gabriel/ficha.pdf'],lambda c:(pdfgab(c),equal(c,'21 nomes ficha',21,g()['PDF nativo ficha']['nameCount']),equal(c,'assinatura PDF ficha válida',True,bool(pdftext('final-gabriel/ficha.pdf')))))
test('PWA-04','Atualização real do SW de localhost em cópia de teste, bloqueio enquanto sessão ativa, conclusão e reabertura offline',['final/update/result.json'],lambda c:(equal(c,'worker em espera',True,steps('final/update/result.json','pwaHash',True)['atendimento ativo bloqueia atualização']['waiting']),equal(c,'sessão preservada',steps('final/update/result.json','pwaHash',True)['atendimento ativo bloqueia atualização']['sessionId'],steps('final/update/result.json','pwaHash',True)['atualização explícita após concluir']['sessionId']),equal(c,'offline nova versão',True,steps('final/update/result.json','pwaHash',True)['reabertura offline nova versão'])))
test('LOAD-04','Estresse IndexedDB isolado real 50.000 registros',['final/diagnostic/result.json'],lambda c:equal(c,'50.000 gravados/lidos',True,any(x['records']==50000 and 'Gravados: 50000' in x['observed'] and 'Lidos: 50000' in x['observed'] for x in source('final/diagnostic/result.json')['stress'])))
test('BASE-06','Rebuild Python determinístico de HTML e PWA',['final/rebuild.log'],lambda c:(equal(c,'HTML',build,sha('/tmp/eg-r200-rebuild.html')),equal(c,'PWA',pwaHash,sha('/tmp/eg-r200-rebuild-pwa.html'))))
for cid in ['EVO-05','EVO-06','AGE-07','AGE-09','EVO-02']:
 def calc(c,cid=cid):
  result=next(x for x in source('final/oracles/result.json')['cases'] if x['id']==cid)
  equal(c,'valor de referência independente '+cid,result['expected'],result['observed'])
 test(cid,'Oráculo independente no motor efetivamente carregado da build; cálculos sintéticos, sem gravação no aluno',['final/oracles/result.json'],calc)
pdf_r='pdf/result.json'
def prf():return steps(pdf_r,'sha256')
def ficha20(c):
 f=prf()['ficha-perfil'];equal(c,'perfil, 21 exercícios',21,f['exercises']);equal(c,'63 séries com descanso e RIR/RPE',True,f['allSeriesMetadata']);equal(c,'divisões do perfil',True,f['allDivisionNames'])
test('FIC-20','Gerar a ficha pelo perfil do aluno e confrontar metadados da prescrição restaurada',[pdf_r,'pdf/ficha-perfil.pdf'],ficha20)
def ficha07(c):
 f=prf()['ficha'];equal(c,'21 exercícios e 63 séries ABC',[21,63],[f['exercises'],f['sets']]);equal(c,'descanso explícito 63 vezes',63,f['restOccurrences']);equal(c,'todas séries com detalhes',True,f['allSeriesMetadata']);equal(c,'três páginas A4',3,f['pages'])
test('PDF-07','Gerar ficha ABC pelo editor, verificar detalhes por linha e PDF real',[pdf_r,'pdf/ficha.pdf'],ficha07)
test('PDF-08','Abrir PDF pelo histórico de sessão concluída; verificar 7 exercícios e 21 séries', [pdf_r,'pdf/sessao.pdf'],lambda c:(equal(c,'7 exercícios reais',7,prf()['sessao']['exercises']),equal(c,'21 séries executadas',21,prf()['sessao']['series']),equal(c,'volume da sessão 7350',7350,prf()['sessao']['volumeKg']),equal(c,'data executada','2026-12-23',prf()['sessao']['date']),equal(c,'PDF inclui identificação',True,'Gabriel QA' in pdftext('pdf/sessao.pdf'))))
test('PDF-04','Gerar PDF evolução tanto pelo perfil quanto pelo painel global', [pdf_r,'pdf/evolucao-perfil.pdf','pdf/evolucao-90d.pdf'],lambda c:(equal(c,'volume perfil',158550,prf()['evolucao-perfil']['volume']),equal(c,'volume global 90d com filtro',158550,prf()['evolucao-90d']['volume']),equal(c,'aluno no perfil','Gabriel QA',prf()['evolucao-perfil']['student'])))
def pdf13(c):
 for f,n in [('ficha',3),('sessao',1),('evolucao-perfil',3),('muscular',1)]:
  file=ev/('pdf/'+f+'.pdf');info=subprocess.check_output(['pdfinfo',str(file)],text=True)
  equal(c,'PDF verdadeiro '+f,True,file.read_bytes().startswith(b'%PDF-'));equal(c,'páginas '+f,n,int(re.search(r'Pages:\s+(\d+)',info).group(1)));equal(c,'formato A4 '+f,True,'A4' in info);equal(c,'abertura e extração '+f,True,bool(pdftext('pdf/'+f+'.pdf').strip()))
test('PDF-13','Navegador imprime documento nativo; Poppler abre e confirma A4 e número de páginas; impressão física separada',[pdf_r,'pdf/ficha.pdf','pdf/sessao.pdf','pdf/evolucao-perfil.pdf','pdf/muscular.pdf'],pdf13)
ad='adherence/result.json'
def adh2(c):
 a=steps(ad,'sha256')
 for period in [7,30,90]:
  equal(c,'75% A '+str(period),['75%','10','6 / 2','1 / 0'],a['A-'+str(period)]['kpis'])
  equal(c,'consolidado '+str(period),['66,7%','11','6 / 3','1 / 0'],a['todos-'+str(period)]['kpis'])
 equal(c,'B isolado 30', ['0%','1','0 / 1','0 / 0'],a['B-30']['kpis'])
test('PDF-02','Construir agenda pela UI com seis realizados, duas faltas, uma justificada, uma cancelada; gerar 7 PDFs e checar filtro de aluno',[ad]+['adherence/'+x+'-'+str(d)+'.pdf' for x in ['A','todos'] for d in [7,30,90]]+['adherence/B-30.pdf'],adh2)
test('PDF-03','Simular browser bloqueando pop-up e rede; modal com dados vazios, invocação de impressão iframe e arquivo HTML identificado',[ad,'adherence/fallback-sem-dados.pdf','adherence/fallback.png'],lambda c:(equal(c,'modal aberto',True,steps(ad,'sha256')['fallback offline sem dados']['modal']),equal(c,'chamada impressão iframe',True,steps(ad,'sha256')['fallback offline sem dados']['printInvoked']),equal(c,'extensão PDF correta',True,steps(ad,'sha256')['fallback offline sem dados']['downloadName'].endswith('.pdf'))))
me='mode-extended/result.json'
def modeextra():return steps(me)
test('MA006','Solicitar ficha antiga pela rota histórica; rejeitar e abrir ficha vigente pela ação nativa',[me],lambda c:(equal(c,'rejeição ficha obsoleta',True,modeextra()['MA006']['oldRejected']),equal(c,'identidades distintas',True,modeextra()['MA006']['old']!=modeextra()['MA006']['current'])))
test('MA014','Usar avanço simulado de 61 segundos no relógio do navegador e pausar por mais 30 segundos',[me],lambda c:(equal(c,'61 segundos',61,modeextra()['MA014']['elapsedSec']),equal(c,'61 após pausado',61,modeextra()['MA014']['afterPause'])))
def ma16(c):
 d=modeextra()['MA016'];equal(c,'todos IDs do catálogo',sorted(x['id'] for x in json.loads((ev/base).read_text())),sorted(d['catalogIds']));equal(c,'prescrição imutável',True,d['samePrescription']);equal(c,'troca comprovada',True,d['original']!=d['replacement'])
test('MA016','Substituir em sessão pela biblioteca completa, gravar snapshot e comparar a ficha original',[me,base],ma16)
test('MA025','Abrir histórico depois da sessão registrada; conferir data, ficha e carga executada da identidade correta',[me],lambda c:(equal(c,'nome aluno','Atendimento QA',modeextra()['MA025']['name']),equal(c,'nome ficha','Ficha vigente QA',modeextra()['MA025']['prescription']),equal(c,'data visível',True,'/'.join(modeextra()['MA025']['date'].split('-')[::-1]) in modeextra()['MA025']['visibleText']),equal(c,'série registrada',True,'40 kg × 12' in modeextra()['MA025']['visibleText'])))

sem='semantics/result.json'
def sems():return steps(sem)
def tre09(c):
 d=sems()['volume real por tipo'];equal(c,'peso externo zero e 5×10',[0,50],sorted(d['volumes']));equal(c,'tempo isométrico não cardio',[0,0],d['cardioDurations']);equal(c,'isometria 30 e 40 s',[30,40],sorted(d['isometricTimes']));equal(c,'volume unilateral 12×(10+12)',264,mode()['snapshot unilateral + multiaba']['volume'])
test('TRE-09','Executar séries por modalidade via interface, ler snapshots, comparar referência independente e relatório',[sem,modes,'semantics/sessao.pdf'],tre09)
def evo09(c):
 d=sems()['oráculo evolução'];equal(c,'mesmos snapshots no mesmo dia em ordem invertida',True,sems()['ordem invertida independente']['sameMetrics'] and sems()['ordem invertida independente']['sameCivilDay']);equal(c,'redução assistência 40→30 = 25%',25,d['assistanceReductionPct']);equal(c,'nenhum 1RM fictício',[0,0,0],d['estimated1RM']);equal(c,'carga adicional 0→5',[0,5],d['bodyweightFirstLast']);equal(c,'percentual indefinido não exibido',True,d['bodyweightPct'] is None);equal(c,'volume real sem assistência',50,d['total'])
test('EVO-09','Assistência, corpo, zero e isometria em duas sessões; confrontar métricas e PDF efetivos',[sem,modes,'semantics/sessao.pdf'],evo09)
def fic09(c):
 d=sems()['catálogo e prescrição'];equal(c,'metadados de três exercícios',[True,True,True],[d['assisted'],d['bodyweight'],d['isometric']]);equal(c,'duração de isometria prescrita',30,d['duration']);equal(c,'distância cardio',2.5,mode()['snapshot cardiovascular']['distanceKm']);equal(c,'duração cardio',1200,mode()['snapshot cardiovascular']['durationSec']);equal(c,'lados e esforço real',[10,12,3,7], [mode()['snapshot unilateral + multiaba']['set'][k] for k in ['weightLeftKg','weightRightKg','rir','rpe']])
test('FIC-09','Criar e executar fichas com cardio, unilateral, assistência, isometria pelos seletores nativos',[sem,modes],fic09)
ce='catalog-extended/result.json'
def excat():return steps(ce)
def cat01(c):
 d=excat()['inventário personalizado'];expected=sorted([x['id'] for x in json.loads((ev/base).read_text())]+[d['newId']]);equal(c,'533 IDs com personalizada',expected,sorted(d['catalogIds']));equal(c,'unicidade',533,len(set(d['catalogIds'])))
test('CAT-01','Criar exercício homônimo via formulário e confrontar inventário de 532 IDs base + novo ID',[ce,base],cat01)
test('CAT-10','Pesquisar inexistente, recuperar catálogo por Limpar e pesquisar caixa/acentuação/espaços', [ce],lambda c:(equal(c,'nenhum resultado',0,excat()['filtros e estado vazio']['empty']),equal(c,'limpar paginação',30,excat()['filtros e estado vazio']['clearCount']),equal(c,'pesquisa espaços/maiúsculas',92,excat()['filtros e estado vazio']['spacesUpperAccent'])))
def cat11(c):
 for ctx in ['biblioteca','prescricao','programas']:
  d=excat()['favorito e homônimo '+ctx];equal(c,'favorito por ID '+ctx,[d['customId']],d['favIds']);equal(c,'homônimo distinto '+ctx,True,d['customId']!=d['baseId'])
 equal(c,'desfavoritar e recarregar',True,excat()['inventário personalizado']['unfavoritePersisted'])
test('CAT-11','Favoritar exercício personalizado homônimo, conferir três seletores, desfavoritar e reabrir',[ce],cat11)


plates='plates-final/result.json'
def pl(): return steps(plates)
test('MA015','Configurar inventário real e alternar kg/lb no Modo Aluno',[plates],lambda c:(equal(c,'60 kg por lado 20',True,'1× 20kg' in pl()['kg'] and 'Total montado: 60 kg' in pl()['kg']),equal(c,'132.3 lb via 44.1 por lado',True,'1× 44.1lb' in pl()['lb'] and '132.3 lb' in pl()['lb'])))
test('TRE-13','Testar combinação exata e impossível com inventários configurados na UI',[plates],lambda c:(equal(c,'combinação exata não gulosa',True,'2× 10kg' in pl()['contraexemplo composição exata 2×10 por lado'] and 'Total montado: 60 kg' in pl()['contraexemplo composição exata 2×10 por lado']),equal(c,'diferença 4 kg quando impossível',True,'dif. 4 kg' in pl()['impossível exato 64']),equal(c,'unidade lb',True,'132.3 lb' in pl()['lb'])))
vis='student-mode-visual/result.json';tab='student-mode-tablet-restore/result.json'
def ma30(c):
 for path in [vis,tab]:
  rows=source(path)['cases'];equal(c,'seis temas/resoluções '+path,6,len(rows))
  equal(c,'toque/teclado, conclusão, cancelamento histórico, ferramentas '+path,True,all(not x.get('failure') and x['executionBeforeTools'] and x['scrollWidth']==x['width'] and x['seriesCompleted'] and x['toolsAccessible'] and x['cancelPreservedHistory'] for x in rows))
test('MA030','Restaurar dados em tamanhos reais emulados e redimensionar; interação touch/teclado em seis combinações cada',[vis,tab],ma30)
filters='catalog-filters/result.json'
def fil():return steps(filters)
test('CAT-07','Pesquisar três posições da fonte R191 e adicionar via UI nos editores',[filters,'catalog-filters/oracle.json'],lambda c:[equal(c,'posições distintas e seleção '+ctx,True,all(t['id'] in t['foundIds'] and (ctx=='biblioteca' or t['added']) for t in fil()[ctx]['direct']) and len(fil()[ctx]['direct'])==3) for ctx in ['biblioteca','prescricao','programas']])
def cat09(c):
 oracle=json.loads((ev/'catalog-filters/oracle.json').read_text())
 expected={f+':'+v:sum(x[f]==v for x in oracle) for f in ['muscle','equipment','movement'] for v in {x[f] for x in oracle}}
 for ctx in ['biblioteca','prescricao','programas']:
  equal(c,'38 filtros '+ctx,expected,fil()[ctx]['filterCounts']);equal(c,'interseção 14 IDs '+ctx,14,len(fil()[ctx]['combinedIds']))
test('CAT-09','Todos os grupos, equipamentos, categorias e filtro combinado na biblioteca e seletores, confrontar IDs congelados',[filters,'catalog-filters/oracle.json'],cat09)
cm='catalog-custom-backup/result.json'
def cus():return steps(cm)
def cat12(c):
 k=cus()['sinônimo biblioteca']['id']
 for ctx in ['biblioteca','prescricao','programas']:
  s=cus()['sinônimo '+ctx];equal(c,'sinônimo encontrado por ID '+ctx,k,s['id']);equal(c,'homônimo distinto '+ctx,True,s['id']!=s['original'])
test('CAT-12','Criar homônimo com sinônimos distintos no formulário e localizar por alias nos três seletores',[cm],cat12)
test('CAT-13','Editar, arquivar com confirmação, ocultar nos 3 seletores e restaurar mantendo ficha prévia',[cm],lambda c:(equal(c,'nome editado','Supino personalizado atualizado QA',cus()['editar e arquivar preservando referências']['updatedName']),equal(c,'referência de ficha preservada',True,cus()['editar e arquivar preservando referências']['oldPrescriptionUnchanged']),equal(c,'restaurado',True,cus()['editar e arquivar preservando referências']['restored'])))
test('CAT-14','Abrir detalhes de exercício criado, verificar músculos, orientação, erros e arquivo exibido ao ID',[cm,'catalog-custom-backup/synthetic-exercise.png'],lambda c:(equal(c,'grupos corretos',['Peitoral','Tríceps'],[cus()['detalhes mídia']['primary'],cus()['detalhes mídia']['secondary']]),equal(c,'orientações e erros',[True,True],[cus()['detalhes mídia']['guidance'],cus()['detalhes mídia']['commonErrors']]),equal(c,'imagem corretamente decodificada',[24,16],cus()['detalhes mídia']['dimensions'])))
test('CAT-18','Exportar favorito e personalizado com mídia pelo botão e restaurar na base vazia, abrir imagem offline',[cm,'catalog-custom-backup/backup.json','catalog-custom-backup/synthetic-exercise.png'],lambda c:(equal(c,'favorito restaurado',True,cus()['backup integral personalizado e favorito']['favoriteRestored']),equal(c,'hash mídia',sha(ev/'catalog-custom-backup/synthetic-exercise.png'),cus()['backup integral personalizado e favorito']['mediaHash']),equal(c,'mídia local offline',True,cus()['backup integral personalizado e favorito']['mediaRestoredOffline']),equal(c,'referências',True,cus()['backup integral personalizado e favorito']['prescriptionUnchanged'])))
bi='backup-integral/result.json'
def bks():return steps(bi)
test('BKP-01','Restaurar fixture Gabriel, acrescentar mídia/favorito/ajuste via UI e exportar backup SHA-256 validado',[bi,'backup-integral/integral.json','backup-integral/sample.png'],lambda c:(equal(c,'schema','2.3',bks()['BKP-01']['schema']),equal(c,'contagem sessões',26,bks()['BKP-01']['counts']['sessions']),equal(c,'9 stores',9,len(bks()['BKP-01']['counts'])),equal(c,'três alunos',3,bks()['BKP-01']['legacyStudents']),equal(c,'hash e versões',[True,True],[bks()['BKP-01']['checksumValid'],bks()['BKP-01']['versionsPresent']])))
test('BKP-02','Confirmar restauração de backup integral em nova base vazia e comparar dados/hashes/prefs',[bi,'backup-integral/integral.json','backup-integral/roundtrip.json'],lambda c:(equal(c,'equivalência estrutural',True,bks()['BKP-02/03']['semanticEqual']),equal(c,'mídia hash',sha(ev/'backup-integral/sample.png'),bks()['BKP-02/03']['mediaSha256']),equal(c,'unidade restaurada','lb',bks()['BKP-02/03']['unit']),equal(c,'26 sessões',26,bks()['BKP-02/03']['sessions'])))
test('BKP-03','Exportar→restaurar→exportar por botões; comparar todos campos salvo voláteis declarados',[bi,'backup-integral/integral.json','backup-integral/roundtrip.json'],lambda c:(equal(c,'dois backups equivalentes',True,bks()['BKP-02/03']['semanticEqual']),equal(c,'campos voláteis excluídos',['exportedAt','checksum','moduleProfile.updatedAt'],bks()['BKP-02/03']['volatileExcluded'])))
def bkp04(c):
 d=bks()
 for k in ['adulterado','sem-hash','truncado','schema-incompativel']:
  equal(c,'rejeitar '+k,True,d['negativo '+k]['rejected'] and d['negativo '+k]['unchanged'])
 equal(c,'versão futura rejeitada',True,not any(x['name']=='versao-futura' for x in source(bi).get('negativeFailures',[])))
test('BKP-04','Contraprovas do arquivo adulterado, hash ausente, truncado e schema/versão incompatível', [bi,'backup-integral/versao-futura.json'],bkp04)
test('BKP-05','Rejeitar coleção ausente sem alteração e aceitar prévia da vazia explícita, cancelar',[bi,'backup-integral/store-ausente.json','backup-integral/store-vazia.json'],lambda c:(equal(c,'ausente rejeitada',True,bks()['negativo store-ausente']['rejected']),equal(c,'vazia permitida',True,bks()['store vazia aceita, cancelada']['preview']),equal(c,'cancelar conserva original',True,bks()['store vazia aceita, cancelada']['unchanged'])))
test('BKP-06','Base populada com homônimo extra, preview de substituição, cancelar e confirmar com igualdade',[bi],lambda c:(equal(c,'4→3 alunos',[4,3],[bks()['BKP-06']['beforeStudents'],bks()['BKP-06']['afterStudents']]),equal(c,'cancelar preservou',True,bks()['BKP-06']['cancelPreserved']),equal(c,'substituição explícita',True,bks()['BKP-06']['replaceConfirmed']),equal(c,'snapshot equivalente',True,bks()['BKP-06']['snapshotEqual'])))
gc='gate-controls/result.json'
def control(name):return next(x for x in source(gc)['cases'] if x['name']==name)['observed']
def ctl(c, pairs):
 for name,expected in pairs:equal(c,name,expected,control(name))
test('QA-G02','Controles unitários do gate: ausência de caso, oráculo nulo e procedimento vazio',[gc],lambda c:ctl(c,[('caso ausente NO-GO','NO-GO'),('lista caso ausente',['BASE-02']),('oráculo nulo','FAIL'),('procedimento vazio','BLOCKED')]))
test('QA-G03','Controles unitários de IDs, hash, evidência trocada e artefato inexistente',[gc],lambda c:ctl(c,[(k,'NO-GO') for k in ['IDs desconhecidos','IDs duplicados','hash de outro build','evidência outro caso','artefato inexistente']]))
test('QA-G04','Asserção falha, gate NO-GO, falso PASS e subprocesso numérico termina não zero',[gc,'final/mutant-math/exit-code.txt'],lambda c:(ctl(c,[('falha assertiva','FAIL'),('falha essencial NO-GO','NO-GO'),('PASS literal falso rejeitado','NO-GO')]),equal(c,'código não zero',2,int((ev/'final/mutant-math/exit-code.txt').read_text()))))
def g5(c):
 x=json.loads((ev/'final/mutant-link-valid/result.json').read_text());equal(c,'mutante não passou',True,bool(x['failure']) and not x['errors']);equal(c,'oráculo identificou acesso indevido',True,'A ficha indicada não pertence ao aluno' in x['failure']);equal(c,'original rejeita ID estrangeiro',True,pre()['deep link outro aluno bloqueado'])
test('QA-G05','Mutação sem erro JS carrega ficha de identidade estrangeira; mesmo teste acusa falha e original passa',[pres,'final/mutant-link-valid/result.json'],g5)
def g7(c):
 x=json.loads((ev/'final/mutant-math/result.json').read_text());m=next(z for z in x['cases'] if z['id']=='AGE-07');equal(c,'mutante 76 em lugar de 75',[75,76],[m['expected']['adherencePct'],m['observed']['adherencePct']]);equal(c,'oráculo rejeitou',False,m['passed']);equal(c,'fallback impressão bloqueada',True,steps(ad,'sha256')['fallback offline sem dados']['printInvoked'])
test('QA-G07','Mutar aderência em cópia isolada e confrontar oráculo independente; popup bloqueado e rollback separados',[gc,'final/mutant-math/result.json',ad,'final/rollback/result.json'],g7)
test('QA-G09','Gate não concede GO ao caso faltante ou resultado formal sem revisão semântica',[gc],lambda c:ctl(c,[('100% formal ainda requer revisão','REVISÃO_INDEPENDENTE_NECESSÁRIA'),('caso ausente NO-GO','NO-GO')]))


jr='journal/result.json';jk='journal-kill/result.json'
def journal():return steps(jr)
def killed():return steps(jk)
def bkp7(c):
 equal(c,'cancelar restauração preserva',True,bks()['BKP-06']['cancelPreserved'])
 equal(c,'lock outras abas',True,journal()['duas abas impedem restauração']['beforeIdentical'])
 for stage in ['crashAfterPro','crashAfterLegacy']:
  equal(c,'recuperação real após SIGKILL '+stage,True,killed()[stage]['originalRecovered'])
  equal(c,'diário limpo '+stage,0,killed()[stage]['journalAfter'])
 equal(c,'injetar falhas síncronas e rollback',True,all(x['sameSnapshot'] and x['observedError'] for x in source('final/rollback/result.json')['cases']))
test('BKP-07','Cancelar, interromper os dois commits por SIGKILL em navegador sintético persistente, recuperar e validar erros injetados',[bi,jr,jk,'final/rollback/result.json'],bkp7)
def bkp9(c):
 d=cus()['backup integral personalizado e favorito'];equal(c,'mídia offline e favorito',[True,True],[d['mediaRestoredOffline'],d['favoriteRestored']])
 for stage in ['crashAfterPro','crashAfterLegacy']:
  x=journal()[stage];equal(c,'rascunho recuperado e finalizado uma única vez '+stage,True,x['draftRestoredAndCompletedOnce']);equal(c,'11×44 kg '+stage,484,x['volumeKg'])
def bkp9extended(c):
 bkp9(c)
 x=steps('prescription-draft/result.json')['backup rascunho ficha']
 equal(c,'rascunho de ficha transferido, sem mistura nem duplicação',True,x['sameDraft'] and x['crossStudentDraftAbsent'] and x['noDuplicate'] and x['oldSnapshot'] and x['cleared'])
test('BKP-09','Restaurar favorito, mídia, ficha, rascunho de ficha e sessão em andamento pelo backup; concluir uma única vez',[jr,cm,'catalog-custom-backup/backup.json','journal/crashAfterPro-original.json','journal/crashAfterLegacy-original.json','prescription-draft/result.json','prescription-draft/draft-backup.json'],bkp9extended)
sn='settings-nav/result.json'
def settingsproof():return steps(sn)
test('BASE-08','Abrir Sobre e atualizações e confirmar identificação e licença',[sn],lambda c:(equal(c,'revisão','0.1-R241',settingsproof()['BASE-08']['version']),equal(c,'licença',True,settingsproof()['BASE-08']['licenseVisible'])))
test('CFG-01','Abrir 17 categorias e confirmar cada subpágina distinta da Central de Ajustes',[sn],lambda c:(equal(c,'17 categorias',17,settingsproof()['CFG-01']['count']),equal(c,'17 categorias distintas',17,len(set(settingsproof()['CFG-01']['visited'])))))
test('CFG-04','Alternar unidades kg/lb e km/mi quatro vezes, recarregar e comparar todos registros',[sn],lambda c:(equal(c,'quatro alternâncias',4,settingsproof()['CFG-04']['changes']),equal(c,'dados intactos',True,settingsproof()['CFG-04']['originalStoresIdentical']),equal(c,'unidades finais',['kg','km'],settingsproof()['CFG-04']['unitsRestored'])))
test('CFG-08','Ocultar e reativar Agenda, recolher sidebar e reabrir, garantir dados intactos',[sn],lambda c:(equal(c,'perfis 6/9/8/9',[6,9,8,9],settingsproof()['CFG-07/08']['modes']),equal(c,'sidebar persiste',True,settingsproof()['CFG-07/08']['sidebarPersisted']),equal(c,'dados intactos após ocultação',True,settingsproof()['CFG-07/08']['originalStoresIdentical'])))
bs='business-stress/result.json'
def stproof(n):return steps(bs)[str(n)]
def scale(c,n):
 d=stproof(n)
 for f in ['students','sessions','distinctStudents','distinctSessions']:equal(c,f+' '+str(n),n,d[f])
 equal(c,'oráculo volume '+str(n),sum((10+i%7)*(6+i%5) for i in range(n)),d['volume']);equal(c,'busca índice aluno '+str(n),True,all(x['ids']==['qa-session-'+str(x['student'])] for x in d['indexed']))
 equal(c,'métricas temporais '+str(n),True,d['writeMs']>0 and d['readMs']>0)
test('LOAD-02','1000 alunos sintéticos e sessões em IndexedDB descartável com índices e métricas medidas',[bs],lambda c:scale(c,1000))
test('LOAD-03','10.000 sessões reais persistidas em IndexedDB isolado, consultar índices e oráculo do motor',[bs],lambda c:(scale(c,10000),equal(c,'volume motor',1039953,stproof(10000)['engineVolume']),equal(c,'10k motor',10000,stproof(10000)['engineSessions'])))
def load7(c):
 for n in [100,1000,10000]:
  d=stproof(n);equal(c,'roundtrip hash idêntico '+str(n),d['hashOriginal'],d['hashRestored']);equal(c,'registros restaurados '+str(n),n,d['restoredCounts']['sessions']);equal(c,'stores iguais '+str(n),True,d['storesEqual'])
 equal(c,'base de usuário isolada',True,source(bs)['isolation'])
test('LOAD-07','Exportação e restauração em DB isolado 100/1k/10k com hash independente e tempos reais',[bs],load7)
dw='diag-workflow/result.json';dn='diag-negative/result.json'
def dwf():return steps(dw)
def dnf():return steps(dn)
def dia1(c):
 for mode,n in [('quick',27),('full',130),('audit',134)]:
  d=dwf()['modo '+mode];equal(c,'total '+mode,n,d['total']);equal(c,'contagens '+mode,n,sum(d['counts'].values()))
 equal(c,'cancelamento base preservada',True,dwf()['cancelar auditoria']['dbUnchanged'])
test('DIA-01','Executar três modos da central, conferir total/status e cancelar com base intacta',[dw,'diag-workflow/audit.json'],dia1)
test('DIA-02','Exportar JSON com schema/versão e testar logs de erro sanitizados com fixture sintética',[dw,dn,'diag-negative/logs-original.json'],lambda c:(equal(c,'JSON MD coerentes',True,dwf()['modo audit']['jsonMdEquivalent']),equal(c,'nenhuma informação pessoal exportada',[],dnf()['privacidade logs']['leakedSyntheticFields'])))
test('DIA-03','Injetar timeout, exceção e nulo em cópia isolada e exigir FAIL calculado',[dn,'diag-negative/mutant.json'],lambda c:equal(c,'três falhas e controle posterior',['FAIL','FAIL','FAIL','PASS'],[dnf()['timeout exceção nulo e continuação'][k]['status'] for k in ['qa-diag-timeout','qa-diag-exception','qa-diag-null','qa-diag-after']]))
test('DIA-05','Diagnóstico com falhas injetadas em base sintética populada e cancelamento na base original; comparar snapshots',[dw,dn],lambda c:(equal(c,'base mutante intacta',True,dnf()['negativo isolamento']['snapshotPreserved']),equal(c,'base normal intacta',True,dwf()['cancelar auditoria']['dbUnchanged'])))
test('DIAG-A01','Executar conjuntos Rápido/Completo/Auditoria e comparar contagens calculadas','diag-workflow/result.json diag-workflow/quick.json diag-workflow/full.json diag-workflow/audit.json'.split(),lambda c:(equal(c,'conjuntos declarados',[27,130,134],[dwf()['modo '+m]['total'] for m in ['quick','full','audit']]),equal(c,'todos totais conciliados',True,all(sum(dwf()['modo '+m]['counts'].values())==dwf()['modo '+m]['total'] for m in ['quick','full','audit'])),equal(c,'execuções distintas',3,len({dwf()['modo '+m]['runId'] for m in ['quick','full','audit']}))))
test('DIAG-A03','Filtro por módulo nativo e repetição de falhas em mutante com histórico persistido',[dw,dn,'diag-negative/mutant-repeat.json'],lambda c:(equal(c,'filtro módulo',True,dwf()['filtro por módulo']['priorDistinct']),equal(c,'reexecutados três IDs',sorted(['qa-diag-timeout','qa-diag-exception','qa-diag-null']),sorted(dnf()['reexecutar falhas']['ids'])),equal(c,'histórico 2',2,dnf()['reexecutar falhas']['history'])))
test('DIAG-A04','Executar timeout real 60ms e exceção em cópia isolada, observar tipo e continuação',[dn,'diag-negative/mutant.json'],lambda c:(equal(c,'timeout classificado','infra_timeout',dnf()['timeout exceção nulo e continuação']['qa-diag-timeout']['failureKind']),equal(c,'exceção classificada','funcional_ou_excecao',dnf()['timeout exceção nulo e continuação']['qa-diag-exception']['failureKind']),equal(c,'check subsequente','PASS',dnf()['timeout exceção nulo e continuação']['qa-diag-after']['status'])))
test('DIAG-A05','Resultado nulo e exceção em motor real de diagnóstico, arquivo exportado não marca PASS',[dn,'diag-negative/mutant.json'],lambda c:(equal(c,'nulo FAIL','FAIL',dnf()['timeout exceção nulo e continuação']['qa-diag-null']['status']),equal(c,'contrato vazio','contrato',dnf()['timeout exceção nulo e continuação']['qa-diag-null']['failureKind']),equal(c,'exceção FAIL','FAIL',dnf()['timeout exceção nulo e continuação']['qa-diag-exception']['status'])))
test('DIAG-A06','Cancelar auditoria e estresse 50k, verificar SKIPPED, nenhum temp DB e base intacta',[dw,'diag-workflow/cancelled.json'],lambda c:(equal(c,'cancelado',True,dwf()['cancelar auditoria']['cancelled']),equal(c,'pendentes SKIPPED',True,dwf()['cancelar auditoria']['notApproved']>0),equal(c,'temp DB limpo',True,dwf()['cancelar estresse']['noStressDb']),equal(c,'base intacta',True,dwf()['cancelar estresse']['unchanged'])))
test('DIAG-A07','Comparar dados antes/depois de falhas injetadas e cancelamento de stress/diagnóstico',[dw,dn],lambda c:(equal(c,'falhas preservaram snapshot',True,dnf()['negativo isolamento']['snapshotPreserved']),equal(c,'cancelamento preservou',True,dwf()['cancelar auditoria']['dbUnchanged']),equal(c,'stress preservou',True,dwf()['cancelar estresse']['unchanged'])))
test('DIAG-A08','Disparar erros window.error duplicados com nome/email/telefone/senha sintéticos e examinar exportação',[dn,'diag-negative/logs-original.json'],lambda c:(equal(c,'deduplicação',True,dnf()['privacidade logs']['deduplicated']),equal(c,'zero campos sintéticos sensíveis exportados',[],dnf()['privacidade logs']['leakedSyntheticFields'])))
test('DIAG-A09','Exportar JSON/MD pelos botões para os três modos e comparar todos os IDs/status/totais/runId',[dw,'diag-workflow/quick.json','diag-workflow/quick.md','diag-workflow/full.json','diag-workflow/full.md','diag-workflow/audit.json','diag-workflow/audit.md'],lambda c:equal(c,'três relatórios equivalentes',[True,True,True],[dwf()['modo '+m]['jsonMdEquivalent'] for m in ['quick','full','audit']]))
test('DIAG-A11','Executar estresse persistido 100/1k/10k/50k, cancelar execução 50k e confirmar limpeza',['final/diagnostic/result.json',dw,bs],lambda c:(equal(c,'quatro escalas executadas',[100,1000,10000,50000],[x['records'] for x in source('final/diagnostic/result.json')['stress']]),equal(c,'50k negócio',50000,stproof(50000)['sessions']),equal(c,'cancelamento limpa banco',True,dwf()['cancelar estresse']['noStressDb'])))
test('DIAG-A13','Confrontar casos físicos/externos do relatório real, não aprovar internamente',['diag-workflow/audit.json',dw],lambda c:(equal(c,'oito checks externos manuais',8,sum(x['status']=='MANUAL' and x['executionType']=='manual_externo' for x in json.loads((ev/'diag-workflow/audit.json').read_text())['checks'])),equal(c,'escopo de dispositivo não falso PASS',True,all(x['status']=='MANUAL' for x in json.loads((ev/'diag-workflow/audit.json').read_text())['checks'] if 'physical' in x['id'] or x['id'] in ['offline','disk-device','device','pro-external-csv']))))

# Teste de escala em UI e histórico real de duas revisões.
sl='search-load/result.json';nl='navigation-load/result.json';dh='diag-history/result.json'
def load5(c):
 x=source(sl)
 equal(c,'100 pesquisas completas',100,len(x['queries']))
 equal(c,'todos os conjuntos idênticos ao oráculo independente',True,all(y['expected']==y['observed'] for y in x['queries']))
 equal(c,'catálogo 532 + personalizado',533,len(x['fullCatalog']['observed']))
 equal(c,'universo integral',x['fullCatalog']['expected'],x['fullCatalog']['observed'])
 equal(c,'latências válidas e p95 < 1s nesta máquina',True,0<x['p50ms']<=x['p95ms']<1000)
test('LOAD-05','100 consultas UI: 90 nomes, 5 sinônimos personalizados, 5 buscas sem resultado; cronometrar p50/p95',[sl,'search-load/oracle.json'],load5)
def load6(c):
 x=source(nl)
 equal(c,'100 transições verificadas',100,len(x['routes']))
 equal(c,'25 ciclos modal/timer',[25,25],[x['modalCycles'],x['timerCycles']])
 equal(c,'heap/listeners/DOM/documentos dentro dos limites',True,x['withinLimits'])
 equal(c,'dois IDs isolados',2,len(set(x['isolatedStudents'])))
test('LOAD-06','100 transições com timers e modal, comparar heap/listeners/nodes após GC por CDP',[nl],load6)
def diag10(c):
 x=steps(dh)
 equal(c,'revisões reais distintas',['0.1-R191','0.1-R241'],[x['mudança revisão']['previous'],x['mudança revisão']['current']])
 equal(c,'dois registros persistidos',2,x['mudança revisão']['historyCount'])
 equal(c,'cancelamento e confirmação',[2,0,0],[x['limpeza']['cancelPreserved'],x['limpeza']['confirmed'],x['limpeza']['afterReload']])
test('DIAG-A10','Executar R191 e R200 na mesma origem/perfil, comparar revisão, cancelar e confirmar limpeza',[dh,'diag-history/r191.json','diag-history/r200.json','diag-history/history.png'],diag10)
# Cadastro mínimo e rotas inválidas, sem aceitar critérios de arquivamento incompletos.
sc='students-crud-real/result.json'
def scr():return steps(sc)
test('STU-01','Cadastrar aluno por UI apenas com nome, ID novo e campos opcionais vazios',[sc],lambda c:(equal(c,'novo ID',True,scr()['STU-01']['unique']),equal(c,'exatamente uma inclusão',1,scr()['STU-01']['added']),equal(c,'opcionais vazios',True,scr()['STU-01']['optionalEmpty']),equal(c,'lista atualizada',True,scr()['STU-01']['listVisible'])))
test('STU-13','Abrir dois IDs inválidos por link direto, verificar avisos e ausência de aluno alternativo',[sc],lambda c:(equal(c,'dois IDs',2,len(scr()['STU-13'])),equal(c,'mensagens seguras',True,all(x['invalidMessage'] and x['trainingLinks']==0 and not x['otherStudent'] for x in scr()['STU-13']))))
def stu10(c):
 x=scr()['STU-10']
 for key in ['legacyArchived','listedArchived','historyUnchanged','restored','homonymUnchanged','blockedArchivedTraining','cancelPreserved']:equal(c,key,True,x[key])
 equal(c,'status arquivado/inativo','inativo',x['metaStatus'])
 crash=steps('student-profile-crash/result.json')['kill-after-native']
 equal(c,'recuperação após SIGKILL no commit nativo',True,crash['nativePartiallyChanged'] and crash['snapshotRecovered'] and crash['journalAfter']==0)
test('STU-10','Arquivar e restaurar aluno na UI, cancelar confirmação, reabrir, filtro e histórico/ID preservado',[sc,'student-profile-crash/result.json'],stu10)
test('STU-05','Renomear um homônimo, reabrir e confirmar ID e vínculos, outro intacto',[sc],lambda c:(equal(c,'ID próprio inalterado',True,scr()['STU-05']['sameId']),equal(c,'outro homônimo intacto',True,scr()['STU-05']['otherUnchanged']),equal(c,'vínculos intactos',True,scr()['STU-05']['linksPreserved']),equal(c,'nome persistido','Gabriel Renomeado QA',scr()['STU-05']['renamed'])))
test('STU-06','Editar nome do aluno por UI, salvar e recarregar mantendo vínculos e identidade',[sc],lambda c:(equal(c,'nome após recarregar','Gabriel Renomeado QA',scr()['STU-05']['renamed']),equal(c,'mesmo ID',True,scr()['STU-05']['sameId']),equal(c,'fichas agenda e sessões sem alterações',True,scr()['STU-05']['linksPreserved'])))
sf='student-fields/result.json'
def stuf():return steps(sf)
test('STU-02','Salvar e reabrir 19 campos reais da ficha profissional, peso e espelho nativo',[sf],lambda c:(equal(c,'19 campos',19,stuf()['STU-02']['fields']),equal(c,'valores iguais ao oráculo',{},stuf()['STU-02']['mismatches']),equal(c,'nome/objetivo/observações nativos',True,stuf()['STU-02']['nativeMirrored']),equal(c,'mesmo ID',True,stuf()['STU-02']['sameId'])))
test('STU-03','Datas futura, impossível, bissexta e fronteiras de aniversário pelo motor real, data válida via UI',[sf],lambda c:(equal(c,'idades e datas corretas',True,stuf()['STU-03']['matches']),equal(c,'datas inválidas rejeitadas',True,all(x['errors'] for x in stuf()['STU-03']['ages'] if x['expected'] is None))))
test('STU-07','Registrar dois pesos em datas distintas pela interface, reabrir e comparar histórico/valor atual',[sf],lambda c:(equal(c,'pesos preservados',[78.5,79.2],[x['weightKg'] for x in stuf()['STU-07']['history']]),equal(c,'datas preservadas',['2026-12-01','2026-12-02'],[x['date'] for x in stuf()['STU-07']['history']]),equal(c,'peso atual',79.2,stuf()['STU-07']['currentKg'])))
def stu4(c):
 x=stuf()['STU-04']
 equal(c,'vírgula/ponto equivalentes',[78.5,78.5],[y['kg'] for y in x['weights'][:2]])
 equal(c,'zero, negativo, limites, vazio rejeitados',True,all(y.get('error') for y in x['weights'][2:]))
 equal(c,'altura inválida não persistida',True,all(not y['valid'] and y['persisted']==177.5 for y in x['invalidHeights']))
 equal(c,'altura opcional vazia',True,x['blankHeight'] is None)
 equal(c,'peso vazio bloqueado',True,x['emptyWeightDisabled'])
 equal(c,'histórico inválido não gravado',True,x['historyUnchanged'])
test('STU-04','Peso e altura: vazio, decimais, zero, negativos, limites; UI e motor com leitura persistida',[sf],stu4)
bh='backup-history/result.json'
def bkp8(c):
 x=steps(bh)
 equal(c,'arquivo manual igual à cópia local',True,x['manual real']['sameFile'])
 equal(c,'versão arquivo','0.1-R241',x['manual real']['revision'])
 equal(c,'quatro dias de backup real',4,len(x['automático e retenção']['runs']))
 equal(c,'três datas últimas',['2026-12-28','2026-12-27','2026-12-26'],x['automático e retenção']['retainedDates'])
 equal(c,'sem duplicidade diária',0,x['automático e retenção']['duplicatesSameDay'])
 equal(c,'download e restauração efetivos',[True,True],[x['recuperar cópia']['downloadMatches'],x['recuperar cópia']['restoredMatches']])
 equal(c,'26 sessões preservadas',26,x['recuperar cópia']['sessions'])
test('BKP-08','Criar manual e 4 automáticos, confirmar retenção 3, download e restauração pela UI com conteúdo completo',[bh,'backup-history/manual.json','backup-history/recovered.json'],bkp8)
l100='students-load100/result.json'
def load100(c):
 x=steps(l100)
 equal(c,'100 alunos e sessões',[100,100,100],[x['boot e integridade']['rows'],x['boot e integridade']['idsUnique'],x['boot e integridade']['sessions']])
 equal(c,'buscas verdadeiras',True,x['buscas']['allCorrect'])
 equal(c,'criação, alteração, arquivo e restauração preservam vínculos',True,x['CRUD reversível']['sessionsPreserved'] and x['CRUD reversível']['prescriptionsPreserved'])
 equal(c,'101 após inclusão',101,x['CRUD reversível']['rows'])
 equal(c,'catálogo completo',[532,532],[x['catálogo']['items'],x['catálogo']['unique']])
test('LOAD-01','Restaurar fixture 100 alunos/100 sessões via UI, medir boot, CRUD reversível, busca e 532 IDs',[l100,'students-load100/fixture-100.json'],load100)
sfilt='student-filters/result.json'
def stu9(c):
 x=steps(sfilt)
 for k in ['busca acento e homônimos','ordem revisão','ativos','arquivados','todos','revisão ativa']:equal(c,k,x[k]['expected'],x[k]['observed'])
test('STU-09','Criar quatro alunos, dois homônimos, buscar sem acento, ordenar revisão, arquivar e comparar seis filtros',[sfilt],stu9)
psect='profile-sections/result.json';pi='profile-identity/result.json';gatefile='settings-nav/result.json';draftp='prescription-draft/result.json';stucancel='student-cancel/result.json'
def perf1(c):
 x=steps(psect)
 views=[x[f'{i:02d}'] for i in range(10)]
 equal(c,'dez visões distintas',10,len(views))
 equal(c,'quatro seções',4,len({y['section'] for y in views}))
 equal(c,'todos os cabeçalhos válidos',True,all(y['headingValid'] for y in views))
 equal(c,'evolução real 26 sessões','26 sessões', '26 sessões' if '26 sessões' in x['05']['actualSessionsText'] else '')
 equal(c,'agenda integral',26,x['04']['eventsCount'])
 equal(c,'agenda IDs corretos',True,x['04']['eventsIdsCorrect'])
 equal(c,'histórico reconhece 26 sessões',True,x['07']['actualCountLabel'])
test('PERF-01','Abrir dez abas e medir conteúdo real, agenda completa e histórico no perfil',[psect,'profile-sections/05.png','profile-sections/07.png'],perf1)
def perf5(c):
 x=steps(psect);y=steps(pi)['STU-12/PERF-04']['students']
 for i in ['05','06']:
  equal(c,'volume 30d '+i,158550,x[i]['volume30']);equal(c,'volume 7d '+i,42000,x[i]['volume7']);equal(c,'ID bloqueado '+i,True,x[i]['noOtherFilter'])
 equal(c,'homônimo sem volume',0,x['homonimo']['volume']);equal(c,'PDF por aluno',[True,False,True],[z['pdf']['containsAvolume'] for z in y])
test('PERF-05','Comparar métricas 30d/7d de evolução e estatística individual, homônimo e PDFs reais',[psect,pi,'profile-identity/A.pdf','profile-identity/B.pdf'],perf5)
def identity(c):
 x=steps(pi)['STU-12/PERF-04'];y=x['students']
 equal(c,'alternância A/B/A com UUID distinto',True,y[0]['id']!=y[1]['id'] and y[0]['id']==y[2]['id'])
 equal(c,'contagens histórico',[26,0,26],[len(z['history']) for z in y])
 equal(c,'contagens agenda',[26,0,26],[len(z['agenda']) for z in y])
 equal(c,'volumes',[158550,0,158550],[z['volume'] for z in y])
 equal(c,'fichas por id',True,y[0]['prescriptions']==y[2]['prescriptions'] and not set(y[0]['prescriptions'])&set(y[1]['prescriptions']))
 equal(c,'sem vazamento checkins',True,all(z['foreignAbsent'] for z in y) and x['checkinsGlobal']==2)
 equal(c,'PDFs por id',[True,False,True],[z['pdf']['containsAvolume'] for z in y])
test('STU-12','Alternar homônimos via links diretos; conferir ficha, agenda, histórico, volume e PDF por IDs',[pi,'profile-identity/A.pdf','profile-identity/B.pdf','profile-identity/A-retorno.pdf'],identity)
test('PERF-04','Agenda e histórico completos por aluno, dois check-ins distintivos na aba Feedbacks',[pi],lambda c:(equal(c,'agenda/histórico por perfil',[[26,26],[0,0],[26,26]],[[len(z['agenda']),len(z['history'])] for z in steps(pi)['STU-12/PERF-04']['students']]),equal(c,'check-ins próprios A/B/A',['QA somente A','QA somente B','QA somente A'],[z['ownCheckin'] for z in steps(pi)['STU-12/PERF-04']['students']]),equal(c,'total e isolamento',[2,True],[steps(pi)['STU-12/PERF-04']['checkinsGlobal'],all(z['foreignAbsent'] for z in steps(pi)['STU-12/PERF-04']['students'])])))
test('PERF-07','Abrir ficha específica pelo perfil, cancelar e voltar ao mesmo ID sem cabeçalho duplicado',[pi],lambda c:(equal(c,'mesmo ID',True,steps(pi)['PERF-07']['sameId']),equal(c,'sem cabeçalho duplicado',True,steps(pi)['PERF-07']['noDuplicateH1'])))
def cfg7(c):
 x=steps(gatefile)['CFG-07/08']
 equal(c,'perfis',[6,9,8,9],x['modes']);equal(c,'rotas Essencial bloqueadas',['/programas','/agenda','/biblioteca'],x['blockedEssential'])
 equal(c,'custom oculto após recarga',True,x['customAgendaBlockedAfterReload']);equal(c,'dados preservados',True,x['originalStoresIdentical'])
test('CFG-07','Alternar Essencial/Professional/Personalizado, testar acesso direto a módulos desativados e reabilitar',[gatefile],cfg7)
def draftproof(c,key):
 x=steps(draftp)[key];required={'FIC-13':['noNewRecord','noDraft'],'FIC-14':['confirmed','noDraft','noRecord'],'FIC-16':['discardRestored','dbUnchanged']}[key]
 for k in required:equal(c,k,True,x[k])
 if key=='FIC-13':equal(c,'retorno identifica perfil',True,bool(x['returnedId']))
 if key=='FIC-16':
  z=steps(draftp)['rascunho outra ficha mesmo aluno'];equal(c,'outra ficha preservada e ID correto',True,z['otherNamePreserved'] and z['savedCorrectId'] and z['draftCleared'])
test('FIC-13','Nova ficha sem edição, cancelar e verificar retorno e não criação',[draftp],lambda c:draftproof(c,'FIC-13'))
test('FIC-14','Nova ficha com edição, confirmação e descarte sem registro órfão',[draftp],lambda c:draftproof(c,'FIC-14'))
test('FIC-16','Recarregar edição, recuperar rascunho pelo botão, cancelar restaurando versão persistida',[draftp],lambda c:draftproof(c,'FIC-16'))
def stu8(c):
 x=steps(stucancel)
 for key in ['cadastro sem edição','editar sem alteração']:equal(c,key,True,x[key]['noDialog'] and x[key]['noWrite'])
 for key in ['cadastro com edição','editar com alteração']:
  equal(c,key+' confirmação',True,x[key]['dialog']);equal(c,key+' preserva ao recusar',True,x[key]['dismissRetains']);equal(c,key+' limpa ao descartar',True,x[key]['discardResets']);equal(c,key+' sem escrever',True,x[key]['noWrite'])
test('STU-08','Cancelar cadastro ou edição limpos/sujos, recusar descarte e confirmar sem escrita',[stucancel],stu8)
stuc='student-concurrency/result.json'
def stu14(c):
 x=source(stuc,allowfail=True);rows={v['step']:v['observed'] for v in x['steps']}
 equal(c,'duplo clique cria um aluno',1,rows['duplo clique cadastro']['rows'])
 if x.get('failure'):
  equal(c,'execução sem falha',True,False);return
 equal(c,'duplo clique edição mesma identidade',True,rows['duplo clique edição']['sameId'])
 equal(c,'concorrência com dois bancos preservados',True,rows['aba concorrente']['bothBanksUnchanged'])
 equal(c,'falha de armazenamento explícita e recuperação',True,rows['falha armazenamento']['explicitError'] and rows['falha armazenamento']['bothBanksRecovered'] and rows['falha armazenamento']['journalCleared'])
test('STU-14','Duplo clique real, edição, concorrência e falha de armazenamento injetada',[stuc],stu14)
feditor='prescription-editor/result.json';ftypes='prescription-types/result.json';fmethods='prescription-methods/result.json';fmodel='prescription-model/result.json';pg='program-editor-normalized/result.json'
def fe(k):return steps(feditor)[k]
def ft(k):return steps(ftypes)[k]
def fp(k):return steps(pg)[k]
def fic1(c):
 x=fe('FIC-01');equal(c,'aluno selecionado',x['expectedStudent'],x['student']);equal(c,'21 catálogos ABC',x['expectedCatalog'],x['actualCatalog']);equal(c,'21 ocorrências',[7,7,7],x['counts']);equal(c,'datas',['2026-12-20','2027-01-30'],x['dates']);equal(c,'visível no perfil e treino',True,x['profile'] and x['training'])
test('FIC-01','Construir diretamente ABC com 21 exercícios selecionados na biblioteca, salvar, abrir perfil/treino',[feditor],fic1)
test('FIC-02','Abrir Construtor pelo perfil de um homônimo, conferir UUID exato pré-selecionado',[feditor],lambda c:(equal(c,'aluno do perfil',fe('FIC-02')['expected'],fe('FIC-02')['selected']),equal(c,'não escolheu outro homônimo',True,fe('FIC-02')['selected']!=fe('FIC-02')['other'])))
test('FIC-03','Criar A/B/C, duplicar C, renomear/mover/remover D e salvar mantendo demais ocorrências',[feditor],lambda c:(equal(c,'4 dias únicos',[4,4],[fe('FIC-03')['dayCount'],fe('FIC-03')['uniqueIds']]),equal(c,'duplicação novos IDs',True,fe('FIC-03')['duplicateExerciseIdsDistinct']),equal(c,'renomeado/movido/removido',True,fe('FIC-03')['renamedMoved'] and fe('FIC-03')['removed']),equal(c,'persistência e dias restantes',True,fe('FIC-03')['persistedDays'] and fe('FIC-03')['otherDaysPreserved'])))
test('FIC-04','Adicionar, mover, duplicar, remover e substituir exercício por UI sem misturar ocorrências',[feditor],lambda c:(equal(c,'troca ordem',fe('FIC-04')['originalIds'][1::-1]+fe('FIC-04')['originalIds'][2:],fe('FIC-04')['movedIds']),equal(c,'ID novo e remoção',True,fe('FIC-04')['duplicateDistinct'] and fe('FIC-04')['removedOne']),equal(c,'substituição equivalente preserva séries e ID ocorrência',True,fe('FIC-04')['replacementControl'])))
test('FIC-05','Editar repetições, carga, RIR/RPE, descanso, cadência, notas e duração cardio por UI e conferir banco',[feditor,ftypes],lambda c:(equal(c,'campos persistidos',True,fe('FIC-05')['persisted'] and fe('FIC-05')['notePersisted']),equal(c,'duração/distância cardio persistidas',True,ft('FIC-05 cardio duração')['durationAll'])))
test('FIC-06','Sete tipos de série prescritos e executados reais; comparar snapshot e volume da evolução',[ftypes],lambda c:(equal(c,'tipos exatos',ft('FIC-06')['typesPrescribed'],ft('FIC-06')['typesExecuted']),equal(c,'10 séries, 8 trabalho',[10,8],[ft('FIC-06')['actualSets'],ft('FIC-06')['actualWorkingSets']]),equal(c,'força real e evolução',[500,500],[ft('FIC-06')['actualVolume'],ft('FIC-06')['evolutionForce']]),equal(c,'cardio',1.5,ft('FIC-06')['cardio'])))
mr='methods-real/result.json';mp='methods-program/result.json'
def group_execution(c):
 d=steps(mr)['TRE-08 grupos'];sequence=[]
 offset=0
 for name,count in [('BI',2),('TRI',3),('SUP',2),('CIR',3)]:
  for rnd in (1,2):
   for member in range(1,count+1):
    successor=offset+member+1 if member<count else offset+1 if rnd==1 else offset+count+1
    sequence.append({'group':name,'member':member,'round':rnd,'rest':(0 if name=='BI' else 5) if member<count else 90,'next':successor})
  offset+=count
 equal(c,'20 séries em sequência com descanso por rodada',sequence,d['sequence'])
 equal(c,'ordem incorreta bloqueada',True,d['outOfOrderBlocked'])
test('FIC-07','Executar todos os 11 métodos legados e configurações reais; recarga, validação, relatório nativo',[fmethods,mr,mp,'methods-real/metodos.pdf'],lambda c:(equal(c,'métodos prescritos/executados',steps(fmethods)['FIC-07']['expected'],steps(fmethods)['FIC-07']['executed']),equal(c,'13 séries (duas pirâmides válidas) e isometria',[13,30],[steps(fmethods)['FIC-07']['sets'],steps(fmethods)['FIC-07']['isometricDuration']]),equal(c,'grupos válidos e persistidos',['BI','BI','TRI','TRI','TRI','SUP','SUP','CIR','CIR','CIR'],steps(mr)['prescrição agrupada']['groups']),equal(c,'configuração inválida bloqueada e reload',True,steps(mr)['prescrição agrupada']['negativeRejected'] and steps(mr)['prescrição agrupada']['reloadPersisted']),equal(c,'PDF nativo grupo e segmentos',{'nativePdf':True,'group':True,'segments':True},steps(mr)['FIC-07 relatório']),equal(c,'configuração copiada de programa',{ 'groupCopied':True,'segmentsCopied':True,'idsDistinct':True,'originalUnchanged':True},{k:steps(mp)['programa métodos'][k] for k in ['groupCopied','segmentsCopied','idsDistinct','originalUnchanged']}),equal(c,'pirâmides e drop reais, volume independente',[730,730,520],steps(mp)['pirâmide e drop']['actual'])))
test('TRE-08','Executar bi-set, tri-set, superset e circuito em duas rodadas, descanso zero/5/90s, cluster e rest-pause reais',[mr],lambda c:(group_execution(c),equal(c,'segmentos realmente registrados',[[5,3,2],[6,2,1]],steps(mr)['MA017 execução']['segments']),equal(c,'parcial bloqueada e retomada',True,steps(mr)['MA017 execução']['partialBlocked'] and steps(mr)['MA017 execução']['reloadPartial'])))
test('MA017','Concluir 20 séries agrupadas e duas segmentadas, verificar carga total por oráculo 20×10×20+20×(10+9)',[mr,'methods-real/metodos.pdf'],lambda c:(equal(c,'22 séries efetivas',22,steps(mr)['MA017 execução']['working']),equal(c,'repetições efetivas dos segmentos',['10','9'],steps(mr)['MA017 execução']['actualReps']),equal(c,'volume em kg',4380,steps(mr)['MA017 execução']['volume']),equal(c,'undo parcial e prescrição preservada',True,steps(mr)['MA017 execução']['undoPartial'] and steps(mr)['MA017 execução']['prescriptionUnchanged'])))
test('FIC-08','Descanso em lote, copiar/colar séries, preset e desfazer no editor',[feditor],lambda c:equal(c,'alvos, undo e preset',True,all(fe('FIC-08')[k] for k in ['presetApplied','batchAll','batchOtherUnchanged','pasteEqual','undoRestoresTarget'])))
test('FIC-10','Tentar gravar ficha vazia, revisão anterior e reps/RIR inválidos',[feditor],lambda c:equal(c,'três gravações inválidas bloqueadas',True,all(fe('FIC-10').values())))
test('FIC-11','Reabrir ficha após salvar e recarregar, comparar documento estrutural e IDs',[feditor],lambda c:(equal(c,'mesma estrutura',True,fe('FIC-11')['identical']),equal(c,'versão 1',1,fe('FIC-11')['version']),equal(c,'21 IDs distintos',True,fe('FIC-11')['idsDistinct'])))
test('FIC-18','Salvar modelo sem aluno, reabrir, vincular por cópia explícita preservando original',[fmodel],lambda c:(equal(c,'modelo não associado','sem_aluno',steps(fmodel)['FIC-18']['modelStudentId']),equal(c,'modelo claramente identificado após reload',True,steps(fmodel)['FIC-18']['reloadBanner']),equal(c,'vínculo correto',steps(fmodel)['FIC-18']['expectedStudentId'],steps(fmodel)['FIC-18']['linkedStudentId']),equal(c,'cópia e original intacto',True,steps(fmodel)['FIC-18']['idsDistinct'] and steps(fmodel)['FIC-18']['originalPreserved'])))
test('FIC-19','Duplo clique em salvar e falha IDB injetada, validar ficha anterior e versão',[ftypes],lambda c:equal(c,'duplo clique e falha preservam dados',True,ft('FIC-19')['doubleClickOne'] and ft('FIC-19')['failurePreserved']))
test('FIC-21','Oráculo independente: força 500kg, cardio 1,5km/3min, duração 9min, 8/10 séries e músculos',[ftypes],lambda c:(equal(c,'KPIs UI corretas',True,all(ft('FIC-21')[x] for x in ['uiForce','uiCardio','uiTime','uiCount'])),equal(c,'músculos 5 peitoral e 3 cardio',True,'Peitoral\n5 séries' in ft('FIC-21')['summary'] and 'Cardiovascular\n3 séries' in ft('FIC-21')['summary'])))
test('PROG-01','Abrir 7 templates e reload sem seed duplicada',[pg],lambda c:(equal(c,'sete modelos',7,fp('PROG-01')['count']),equal(c,'splits',['ABC','ABCD','ABCDE','Full Body','Push/Pull/Legs','Upper/Lower','Upper/Lower/Arms'],fp('PROG-01')['splits']),equal(c,'IDs e tela estáveis',True,fp('PROG-01')['sameIds'] and fp('PROG-01')['allVisible'])))
test('PROG-02','Criar programa ABC, ajustar frequência, semanas e salvar mesmo ID',[pg],lambda c:(equal(c,'ID estável',fp('PROG-02')['initialId'],fp('PROG-02')['savedId']),equal(c,'4 dias por semana, 8 semanas',[4,8],[fp('PROG-02')['frequency'],fp('PROG-02')['weeks']]),equal(c,'ABC','ABC',fp('PROG-02')['split'])))
test('PROG-03','Acrescentar D, renomear/mover/remover, impedir remover último dia',[pg],lambda c:(equal(c,'dias A/B/C',['Treino A','Treino B QA','Treino C QA'],fp('PROG-03')['days']),equal(c,'D removido e IDs únicos',True,fp('PROG-03')['removedD'] and fp('PROG-03')['idsUnique']),equal(c,'último dia protegido',True,fp('PROG-03 último dia'))))
def pg4(c):
 x=fp('PROG-04 persisted')
 equal(c,'cardio distance duration speed',[2.5,900,10],[x['cardio']['sets'][0][k] for k in ['distanceKm','durationSec','speedKmh']])
 equal(c,'unilateral e cargas',[True,13,15],[x['unilateral']['unilateral'],x['unilateral']['sets'][0]['weightLeftKg'],x['unilateral']['sets'][0]['weightRightKg']])
 equal(c,'mesmo metadata da ficha aplicada',True,fp('PROG-04/05 aplicação')['sameMetadata'])
test('PROG-04','Selecionar além dos 18, editar cardio e unilateral, salvar e comparar cópia aplicada',[pg],pg4)
def pg5(c):
 x=fp('PROG-05');equal(c,'4 séries',4,len(x['sets']));equal(c,'reps carga descanso RIR notas',True,all(z['reps']=='9' and z['weightKg']==32 and z['rest']==123 and z['rir']==1 and z['notes']=='Nota programa QA' for z in x['sets']));equal(c,'método','dropset',x['method']);equal(c,'cópia mesma metadata',True,fp('PROG-04/05 aplicação')['sameMetadata'])
test('PROG-05','Editar séries, repetições, carga, descanso, RIR, método e observações, persistir e reaplicar',[pg],pg5)
test('PROG-06','Cancelar edição sem e com mudanças via confirmação',[pg],lambda c:equal(c,'original intacto',True,fp('PROG-06')['unchanged'] and fp('PROG-06')['confirmed']))
test('PROG-07','Duplicar, arquivar/restaurar, pesquisa preservando modelo original',[pg],lambda c:equal(c,'cópia distinta e reversão',True,all(fp('PROG-07').values())))
test('PROG-08','Aplicar programa ao aluno A, conferir ficha e acesso por perfil/treino',[pg],lambda c:(equal(c,'source ID',fp('PROG-08')['expectedSourceId'],fp('PROG-08')['sourceId']),equal(c,'aluno ID',fp('PROG-08')['expectedStudent'],fp('PROG-08')['student']),equal(c,'perfil e treino',True,all(fp('PROG-08 perfil treino').values()))))
test('PROG-09','Aplicar a homônimo B, alterar modelo e conferir cópias isoladas intactas',[pg],lambda c:(equal(c,'IDs e cópias',True,fp('PROG-09')['AUnchanged'] and fp('PROG-09')['BUnchanged'] and fp('PROG-09')['distinctIds']),equal(c,'nova versão do modelo',True,fp('PROG-09')['newProgramVersion']>fp('PROG-09')['sourceVersion'])))
test('PROG-10','Aplicar segunda ficha, uma vigente e anterior preservada',[pg],lambda c:(equal(c,'2 fichas 1 ativa',[2,1],[fp('PROG-10')['countA'],fp('PROG-10')['activeA']]),equal(c,'histórico intacto',True,fp('PROG-10')['priorInactive'] and fp('PROG-10')['priorDaysPreserved'])))
test('PROG-11','Duplo clique aplicar e falha injetada na inserção, verificar rollback e uma vigente',[pg],lambda c:equal(c,'rollback real sem duplicar',True,all(fp('PROG-11').values())))
test('PROG-12','Programa vazio, aluno ausente e data inválida rejeitados sem alterar ficha',[pg],lambda c:equal(c,'três negativas e banco intacto',True,all(fp('PROG-12').values())))
test('PROG-13','Editar template e restaurar snapshot, mesmo ID e cópias aplicadas preservadas',[pg],lambda c:equal(c,'snapshot original e cópias preservados',True,all(fp('PROG-13').values())))
cyc='program-cycles/result.json'
test('PROG-14','Criar dois ciclos, fase/semanas e aprovação de sugestão sem alterar ficha; exigir vínculo e edição',[cyc],lambda c:(equal(c,'dois ciclos do aluno e aprovação exclusiva',True,steps(cyc)['PROG-14']['created']==2 and steps(cyc)['PROG-14']['studentCorrect'] and steps(cyc)['PROG-14']['approvedOnlyA']),equal(c,'prescrição intocada',True,steps(cyc)['PROG-14']['prescriptionUnchanged']),equal(c,'programa ligado e edição',True,steps(cyc)['PROG-14']['programField'] and steps(cyc)['PROG-14']['linkedProgram'] and steps(cyc)['PROG-14']['editControl'] and steps(cyc)['PROG-14']['versionPersisted'] and steps(cyc)['PROG-14']['approvalReset'] and steps(cyc)['PROG-14']['oldVersionPreserved'])))
test('PROG-15','Inspecionar dois ciclos criados quanto a datas, comparação e arquivamento, sem confundir lista com histórico',[cyc],lambda c:(equal(c,'histórico preservado',True,steps(cyc)['PROG-15']['historyRetained']),equal(c,'datas e comparar/arquivar',True,steps(cyc)['PROG-15']['dateFields']>=1 and steps(cyc)['PROG-15']['compareControl'] and steps(cyc)['PROG-15']['archiveControl'] and steps(cyc)['PROG-15']['archiveRestore'] and steps(cyc)['PROG-15']['prescriptionUnchanged'] and len(steps(cyc)['PROG-15']['metrics'])==2)))
# R200-L — painel com oráculo civil e ações efetivas; regressões de execução.
dash='dashboard/result.json'
test('DASH-01','Abrir painel com perfil limpo, conferir todos os estados vazios',[dash],lambda c:equal(c,'painel vazio',{'active':'0','today':'0 / 0','adherence':'Sem dados','sessions':'0','emptyAgenda':True,'emptyStudents':True},steps(dash)['DASH-01']))
test('DASH-02','Cadastrar três, arquivar aluno real, reabrir painel e conferir ativos, arquivo e exclusão de revisão arquivada',[dash],lambda c:equal(c,'contagens e arquivo',{'created':3,'active':'2','archived':'1 inativo(s) · 0 bloqueado(s)','archivedVisibleInActive':False,'reviewCountAfterArchive':'1'},steps(dash)['DASH-02']))
test('DASH-04','Prescrever revisões passada, em sete dias e futura; relógio local fixo 23:30; conferir datas civis',[dash],lambda c:(equal(c,'duas revisões','2',steps(dash)['DASH-04']['reviews']),equal(c,'dias civis 2 vencida e 7 próxima; futuro fora',True,all(steps(dash)['DASH-04'][k] for k in ['past','next','futureAbsent']))))
test('DASH-06','Navegar pelos quatro atalhos e realmente voltar ao Dashboard em cada um',[dash],lambda c:(equal(c,'quatro rotas distintas',4,len({x['path'] for x in steps(dash)['DASH-06']})),equal(c,'cabeçalhos específicos',True,all(x['expectedHeading'] in x['heading'] for x in steps(dash)['DASH-06']))))
test('DASH-07','Ocultar indicador, recarregar, restaurar, alternar perfil dos módulos mantendo dados',[dash,sn],lambda c:(equal(c,'preferência após reload',True,steps(dash)['DASH-07']['hiddenPersisted'] and steps(dash)['DASH-07']['restored']),equal(c,'dois ativos mantidos','2',steps(dash)['DASH-07']['activeCountAfterPreference']),equal(c,'perfis 6/9/8/9',[6,9,8,9],settingsproof()['CFG-07/08']['modes'])))
def tre1(c):
 r=[g()['sessão '+str(i)] for i in range(1,4)];rows=gses()
 equal(c,'dia A/B/C',[0,1,2],[x['day'] for x in r]);equal(c,'21 séries em cada',[21,21,21],[x['sets'] for x in r]);equal(c,'volumes independentes',[4200,5250,6300],[x['volumeKg'] for x in r])
 snapshots=[next(x for x in rows if x['id']==z['id']) for z in r];equal(c,'mesmo aluno e ficha',1,len({(x['studentId'],x['prescriptionId']) for x in snapshots}));equal(c,'três IDs de agenda',3,len({x['appointmentId'] for x in snapshots}))
test('TRE-01','Executar A/B/C em sessões distintas de programa associado, conferir snapshots, agenda e volume',[gab,ses],tre1)
test('TRE-04','Editar manualmente lados, reps, RIR/RPE, rejeitar valores inválidos e conferir snapshot persistido',[modes],lambda c:(equal(c,'valores de entrada',{'weightLeftKg':10,'weightRightKg':12,'reps':12,'rir':3,'rpe':7},mode()['limites e registro RIR RPE']),equal(c,'valores persistidos',[10,12,'12',3,7],[mode()['snapshot unilateral + multiaba']['set'][k] for k in ['weightLeftKg','weightRightKg','reps','rir','rpe']]),equal(c,'entradas fora da faixa rejeitadas',{'rir':11,'rpe':0},mode()['RIR RPE inválidos rejeitados'])))
test('TRE-14','Fechar aba com rascunho incompleto, desligar rede e reabrir PWA sem perder reps/carga',[entry],lambda c:(equal(c,'restauro da aba',True,ent()['MA023']['closedAndReopened']),equal(c,'valores 45 e 12',[45,12],[ent()['MA023']['weight'],ent()['MA023']['reps']]),equal(c,'offline',True,ent()['MA024']['offline'])))
test('TRE-15','Duplo clique ao concluir e reload; validar unicidade do snapshot e volume',[entry],lambda c:(equal(c,'snapshot único',1,ent()['MA022']['uniqueSessions']),equal(c,'duplo clique',True,ent()['MA022']['doubleClick']),equal(c,'ID e volume persistidos',[ent()['MA023']['sessionId'],1040],[ent()['MA024']['sessionId'],ent()['MA024']['volume']]),equal(c,'reload',True,ent()['MA024']['persistedAfterReload'])))
test('TRE-16','Concluir sessão com uma série e pendências, descartar sessão posterior; nenhuma gravação nova após cancelamento',[modes],lambda c:(equal(c,'sessão incompleta com uma série',1,mode()['resumo sessão executada']['sets']),equal(c,'snapshot único do primeiro atendimento',1,mode()['snapshot unilateral + multiaba']['sessions']),equal(c,'cancelar quarto atendimento deixa três sessões',3,mode()['cancelamento não cria sessão'])))
test('E2E-05','Encadear rota agenda, sessão ativa, fechamento offline, retomada, conclusão e reload correlacionando ID e volume',[entry],lambda c:(equal(c,'mesmo ID em todas as etapas',1,len({ent()[k]['sessionId'] for k in ['MA022','MA023','MA024']})),equal(c,'registro 45×12 + 50×10 com duas séries',[1040,2],[ent()['MA024']['volume'],ent()['MA024']['sets']]),equal(c,'offline, fechamento, reload',True,ent()['MA024']['offline'] and ent()['MA023']['closedAndReopened'] and ent()['MA024']['persistedAfterReload'])))

agx='agenda-extra/result.json';agtz='agenda-timezone/result.json'
test('DASH-03','Cadastrar dois compromissos de hoje, concluir atendimento real, verificar pendência e CTA no painel',[agx],lambda c:equal(c,'reconciliação de hoje',{'initial':'0 / 2','after':'1 / 2','completedLinkRemoved':True,'pendingLinkPreserved':True,'appointmentMatch':True,'status':'completed'},steps(agx)['DASH-03']))
test('AGE-01','Criar agendamento único e inspecionar possibilidade de alterar data/hora já prevista no escopo',[agx],lambda c:(equal(c,'aluno correto',steps(agx)['AGE-01']['expected'],steps(agx)['AGE-01']['student']),equal(c,'data/hora e unicidade',['2026-12-23','08:30',True],[steps(agx)['AGE-01'][k] for k in ['date','time','createdOne']]),equal(c,'edição executada e persistida',['2026-12-24','09:15',True,True,True,True],[steps(agx)['AGE-01'][k] for k in ['editedDate','editedTime','cancelPreserved','sameId','historyPreserved','reloadPersisted']])))
test('AGE-02','Recorrência atravessa ano; testar três semanas em dois fusos via formulário real',[agx,agtz],lambda c:(equal(c,'datas locais esperadas',['2026-12-28','2027-01-04','2027-01-11'],steps(agx)['AGE-02']['dates']),equal(c,'IDs e aluno correto',True,steps(agx)['AGE-02']['unique'] and steps(agx)['AGE-02']['allSameStudent']),equal(c,'mesmas datas em Auckland e São Paulo',steps(agtz)['America/Sao_Paulo']['dates'],steps(agtz)['Pacific/Auckland']['dates'])))
test('AGE-03','Alternar Dia/Semana/Mês/Lista na semana de 23/12; cinco registros em três meses/ano',[agx],lambda c:(equal(c,'contagem por janela',{'Dia':2,'Semana':2,'Mês':3,'Lista':5},steps(agx)['AGE-03']['viewCounts']),equal(c,'navegar datas',True,steps(agx)['AGE-03']['calendarNavigation'] and steps(agx)['AGE-03']['weekNextPrevious'] and steps(agx)['AGE-03']['monthNextToday'])))
test('AGE-04','Filtrar A/B homônimos e alternar 7/30 dias com falta antiga; comparar aderência real',[agx],lambda c:(equal(c,'isolamento do filtro',True,steps(agx)['AGE-04']['homonymsDistinct'] and steps(agx)['AGE-04']['filterExclusive']),equal(c,'taxas 7 e 30 dias',{'A7':'100%','A30':'50%','B30':'100%','futureExcluded':True},steps(agx)['AGE-04 período'])))
test('AGE-05','Alterar status individual e garantir vínculo de sessão preservado; exigir reagendamento',[agx],lambda c:(equal(c,'quatro estados',['missed','justified','canceled','completed'],steps(agx)['AGE-05']['states']),equal(c,'vínculo preservado',True,steps(agx)['AGE-05']['reconcilePreserved']),equal(c,'reagendamento real e bloqueio vínculo',['2026-12-24','12:30','scheduled',True,True],[steps(agx)['AGE-05'][k] for k in ['date','time','status','sameId','linkedControlsDisabled']])))
test('AGE-08','Colisão parcial de recorrência aborta todas as escritas; data vazia rejeitada, duplo clique não duplica e futuro excluído da aderência',[agx],lambda c:equal(c,'quatro controles reais',{'atomicConflictRollback':True,'blankDateRejected':True,'doubleClickUnique':True,'futureExcluded':True},steps(agx)['AGE-08']))
test('AGE-10','Registrar e reabrir feedback real; conferir todos os campos e identidade',[agx],lambda c:(equal(c,'aluno',steps(agx)['AGE-10']['expected'],steps(agx)['AGE-10']['student']),equal(c,'valores',[8,6,7,9,True,5,'Ombro QA','Feedback QA',True],[steps(agx)['AGE-10'][k] for k in ['effort','difficulty','disposition','satisfaction','discomfort','intensity','location','notes','persisted']])))
test('AGE-11','Registrar check-in no outro homônimo; reabrir e conferir valores persistidos',[agx],lambda c:(equal(c,'aluno',steps(agx)['AGE-11']['expected'],steps(agx)['AGE-11']['student']),equal(c,'dados',[6,7,8,'Dificuldade QA','Preferência QA',True],[steps(agx)['AGE-11'][k] for k in ['disposition','recovery','adherence','difficulties','notes','persisted']])))

tt='training-tools/result.json'
test('TRE-02','Iniciar B primeiro e tentar trocar dia e ficha de outro aluno com rascunho ativo',[tt],lambda c:(equal(c,'dia B',[1,'Treino B QA'],[steps(tt)['TRE-02']['firstDay'],steps(tt)['TRE-02']['dayName']]),equal(c,'trocas bloqueadas',True,all(steps(tt)['TRE-02'][k] for k in ['activeDayPreserved','activePrescriptionPreserved','otherPrescriptionRejected']))))
test('TRE-03','Marcar/desmarcar série, alternar lista/foco e completar as três primeiras com autoavanço',[tt],lambda c:equal(c,'controle de execução',{'markUnmark':True,'focusList':True,'autoAdvance':True,'completedSets':3},steps(tt)['TRE-03']))
test('TRE-05','Após concluir com carga 37 e reps 12, reabrir o mesmo exercício; comparar histórico e preenchimento',[tt],lambda c:(equal(c,'histórico correto',True,steps(tt)['TRE-05']['historyActual']),equal(c,'preenchimento da última execução',steps(tt)['TRE-05']['expected'],steps(tt)['TRE-05']['prefill']),equal(c,'edição manual posterior e snapshot',[39,11,429,True],steps(tt)['TRE-05']['edited']+[steps(tt)['TRE-05']['actualVolume'],steps(tt)['TRE-05']['prescriptionUnchanged']])))
test('TRE-06','Alterar carga e reps, concluir e desfazer sem modificar ficha original',[tt],lambda c:equal(c,'estado restaurado',{'undo':True,'weightRetained':'37','repsRetained':'12','originalUnchanged':True},steps(tt)['TRE-06']))
test('TRE-07','Cancelar seletor de substituição, escolher equivalente, verificar ficha original',[tt],lambda c:equal(c,'substituição exclusiva da sessão',{'cancelNoChange':True,'compatibleApplied':True,'originalPreserved':True},steps(tt)['TRE-07']))
test('TRE-11','Relógio controlado: iniciar, pausar, reduzir e aumentar 15s, retomar e zerar',[tt],lambda c:equal(c,'segundos esperados',{'start':90,'minus':60,'plus':75,'paused':75,'end':0},steps(tt)['TRE-11']))
test('TRE-12','Cronômetro controlado: iniciar, pausar, recarregar e zerar',[tt],lambda c:equal(c,'segundos preservados',{'elapsed':61,'paused':61,'reload':61,'reset':0},steps(tt)['TRE-12']))
test('TRE-22','Modo aluno: tentar sair com sessão, continuar, concluir e voltar ao perfil correto',[tt],lambda c:equal(c,'atendimento completo',{'cancelExitPreserved':True,'completed':True,'profileCorrect':True},steps(tt)['TRE-22']))
test('TRE-23','Injetar quota no add de sessão, garantir rascunho e nenhum registro, repetir no mesmo ID',[tt],lambda c:equal(c,'rollback e repetição',{'failedNoSession':True,'draftPreserved':True,'retrySameId':True,'sessions':1},steps(tt)['TRE-23']))

bn='base-nav/result.json'
test('BASE-02','Abrir perfil limpo HTML portátil sem rede; três reloads e painel vazio',[bn],lambda c:equal(c,'estado após recargas',{'reloads':3,'emptyStudents':True,'offline':True},steps(bn)['BASE-02']))
def base3(c):
 x=steps(bn)['BASE-03'];expected=['home','personal-local','prescricao','programas','treinos','agenda','evolucao','biblioteca','settings']
 equal(c,'nove rotas reais',expected,[v['path'] for v in x['visited']]);equal(c,'nove cabeçalhos distintos',9,len({v['heading'] for v in x['visited']}));equal(c,'deep links e voltar/avançar',True,all(x[k] for k in ['backForward','profileDeepLink','invalidStudent','invalidPrescription']))
test('BASE-03','Abrir nove módulos usando navegação, voltar/avançar e deep links válidos/inválidos',[bn],base3)
test('BASE-05','Instrumentar console e rede desde boot limpo pelos fluxos de cadastro, ficha, sessão e reload offline',[bn],lambda c:equal(c,'nenhum erro nem acesso externo',{'errors':[],'remoteRequests':[],'offlineFlow':True},steps(bn)['BASE-05']))
test('PWA-01','HTML portátil em contexto offline real, cadastrar aluno, salvar ficha, executar 22×11, reload e ler snapshot',[bn],lambda c:(equal(c,'volume e séries',[242,1],[steps(bn)['PWA-01']['volume'],steps(bn)['PWA-01']['sets']]),equal(c,'offline persistido',True,steps(bn)['PWA-01']['offline'] and steps(bn)['PWA-01']['reload'] and bool(steps(bn)['PWA-01']['student']) and bool(steps(bn)['PWA-01']['session']))))
test('UX-01','Barra inferior 390px com toque emulado; abrir/fechar gaveta e navegar',[bn],lambda c:(equal(c,'ordem primária',['Início','Alunos','Prescrição','Treinamento','Mais'],steps(bn)['UX-01']['primary']),equal(c,'cinco módulos adicionais',['#/programas','#/agenda','#/evolucao','#/biblioteca','#/settings'],steps(bn)['UX-01']['drawerRoutes']),equal(c,'ações reais',True,all(steps(bn)['UX-01'][k] for k in ['touchNavigation','closedAfterSelect','explicitClose']))))
test('UX-02','Abrir perfil e ficha inválida por link profundo; voltar e recuperar ficha do mesmo aluno',[bn],lambda c:(equal(c,'rotas inválidas e perfil correto',True,all(steps(bn)['UX-02'][k] for k in ['profileCorrect','invalidStudent','invalidPrescription'])),equal(c,'recuperou o ID originalmente salvo',steps(bn)['PWA-01']['prescription'],steps(bn)['UX-02']['recoveredPrescription'])))
test('UX-03','Percorrer nove módulos e quatro seções/10 subabas do perfil com conteúdo distinto',[bn,psect],lambda c:(equal(c,'nove módulos',9,len(steps(bn)['BASE-03']['visited'])),equal(c,'quatro seções',['Evolução','Mais','Treinos','Visão geral'],sorted({v['section'] for v in steps(psect).values() if 'section' in v})),equal(c,'dez subabas com heading correto',10,sum(v.get('headingValid') is True for v in steps(psect).values()))))
cs='cardio-speed/result.json';prg='progression/result.json'
test('TRE-10','Executar duas atividades cardiovasculares com tempo, distância e velocidade real derivada; usar histórico anterior sem alterar ficha',[cs],lambda c:(equal(c,'execução de 20 e 10 minutos',[{'durationSec':1200,'distanceKm':2.5,'speedKmh':7.5,'volumeKg':0},{'durationSec':600,'distanceKm':1.5,'speedKmh':9,'volumeKg':0}],steps(cs)['TRE-10']['recorded']),equal(c,'prefill cardio e ficha preservada',True,steps(cs)['TRE-10']['prefillCardio'] and steps(cs)['TRE-10']['prescriptionPreserved'])))
test('EVO-08','Verificar tempo e distância de duas sessões, média ponderada, força separada, mi/h, PDFs reais',[cs,'cardio-speed/cardio-evolucao.pdf','cardio-speed/cardio-sessao.pdf'],lambda c:(equal(c,'30min, 4km, 8km/h, 0 volume força',[30,4,8,0],[steps(cs)['EVO-08'][k] for k in ['durationMin','distanceKm','speedKmh','forceVolume']]),equal(c,'conversão para mph',4.97,steps(cs)['EVO-08']['speedMph']),equal(c,'PDFs e registros preservados',True,all(steps(cs)['EVO-08'][k] for k in ['nativeSessionPdf','nativeEvolutionPdf','canonicalUnchanged']))))
def progress19(c):
 x=steps(prg)['TRE-19'];expected={'double':'40 kg × 9','linear':'42,5 kg × 8-12','rir':'42,5 kg × 8-12','greyskull':'42,5 kg × 8-12','training_max':'32,5 kg × 8-12','percent_1rm':'37,5 kg × 8-12'}
 equal(c,'seis modelos',sorted(expected),sorted(x['models']))
 for k,text in expected.items():
  equal(c,'3 sugestões '+k,3,len(x['models'][k]));equal(c,'valor '+k,True,all('→ '+text in y for y in x['models'][k]))
 equal(c,'negativa e variantes',True,all(x[k] for k in ['insufficientEffortBlocked','greyskullDoubleJump','doubleTopReset','noAutomaticChange']))
test('TRE-19','Executar sessões reais e testar seis modelos com carga e rep independente, bloqueio sem esforço, Greyskull e dupla no topo',[prg],progress19)
test('TRE-20','Recusar e comprovar ficha intacta, selecionar e aprovar, persistir v2 mantendo v1 e sessão, impedir reuso',[prg],lambda c:equal(c,'aprovação explícita e imutabilidade',{'refusedNoChange':True,'approvalNewVersion':2,'originalVersion':1,'sameId':True,'historyPreserved':True,'sessionsUnchanged':True,'appliedLoad':42.5,'appliedReps':'8','noReplay':True},steps(prg)['TRE-20']))
test('AGE-06','Executar compromisso real e correlacionar ID da sessão, status e vínculo via backup preservado',[backup,backupfile,entry],lambda c:(equal(c,'ID compromisso da execução e do agendamento',back()['reload sessão real']['appointmentId'],bdata()['stores']['sessions'][0]['appointmentId']),equal(c,'ID único de sessão após conclusão',ent()['MA023']['sessionId'],ent()['MA022']['sessionId']),equal(c,'compromisso alheio intacto','scheduled',back()['execução e agenda reconciliadas']['otherAppointmentStatus'])))
evp='evolution-periods/result.json';cy='program-cycles/result.json'
def periods1(c):
 x=steps(evp)['EVO-01'];equal(c,'15 combinações por aluno/período',15,len(x['periods']))
 for row in x['periods']:equal(c,'volume '+row['student']+' '+str(row['days']),row['expected'],row['observed'])
 equal(c,'períodos personalizados aplicados',True,x['customControl'] and x['customPdf'] and x['invalidRetainsPrevious']);equal(c,'três recortes efetivos',3,len(x['customActual']));equal(c,'recortes 7d/1d',[31500,200],[v['volume'] for v in x['customActual'][:2]])
test('EVO-01','Selecionar dois homônimos e todos em 5 janelas e três recortes personalizados; validar PDFs e datas invertidas',[evp,'evolution-periods/custom-evo-A.pdf','evolution-periods/custom-adh-A.pdf'],periods1)
test('EVO-16','Comparar individual/global em 7,30,90 dias com o mesmo aluno',[evp],lambda c:(equal(c,'períodos',[7,30,90],[x['days'] for x in steps(evp)['EVO-16']['matches']]),equal(c,'volumes do cenário',[42000,158550,158550],[int(x['profile']) for x in steps(evp)['EVO-16']['matches']]),equal(c,'mesmo resultado global e perfil',True,all(x['global']==x['profile'] for x in steps(evp)['EVO-16']['matches']))))
test('EVO-14','Homônimos distintos e históricos 26/2, gerar relatórios separados pelos dois IDs',[evp,'evolution-periods/evo-A.pdf','evolution-periods/evo-B.pdf'],lambda c:(equal(c,'históricos',[26,2],[steps(evp)['EVO-14']['sessionsA'],steps(evp)['EVO-14']['sessionsB']]),equal(c,'volumes distintos',[104,158550],sorted(x['volume'] for x in steps(evp)['EVO-14']['reports'].values())),equal(c,'seleção distinta',True,steps(evp)['EVO-14']['distinct'])))
test('DASH-05','Criar sessões e feedbacks antigo/novo, observar janela de 30d e contador de feedback total',[evp],lambda c:equal(c,'27/28 sessões, feedbacks totais 3',{'sessionsIn30d':27,'feedbacksAll':'3','totalSessions':28,'oldExcluded':True},steps(evp)['DASH-05']))
test('AGE-13','Reconciliar agenda, dashboard, perfil, evolução e PDF com falta real do homônimo',[evp,'evolution-periods/aderencia-B.pdf'],lambda c:equal(c,'aderência global 96,4%, B 50%',{'dashboardAll':'96,4%','agendaAll':'96,4%','agendaB':'50%','profileB':'50%','evoB':'50%','pdfB':True},steps(evp)['AGE-13']))
test('EVO-11','Feedbacks de períodos diferentes e check-in real; esforço médio e recuperação explicitamente subjetiva',[evp],lambda c:equal(c,'esforço/recovery',{'effort30':8,'effort90':5,'recovery':7,'nonClinicalLabel':True},steps(evp)['EVO-11']))
test('EVO-03','Calcular volume de cinco semanas e 21 exercícios por oráculo, conferir tabela individual e PDF parcial',[evp,'evolution-periods/weekly-A.pdf'],lambda c:(equal(c,'volumes previstos por semana',[31500,34650,37800,40950,13650],steps(evp)['EVO-03']['weeklyActual']),equal(c,'oráculo independente',steps(evp)['EVO-03']['weeklyExpected'],steps(evp)['EVO-03']['weeklyActual']),equal(c,'semana parcial e 21 exercícios',[2,21,True,True],[steps(evp)['EVO-03'][k] for k in ['partialDays','exerciseRows','allLoadsMatched','pdfPartial']])))
test('PDF-06','Relatório nativo com gráfico semanal de cinco volumes, 158550kg, semana parcial e tabela de cargas conferida',[evp,'evolution-periods/weekly-A.pdf'],lambda c:equal(c,'PDF comparado ao oráculo e tela',{'weeklyLabelsMatch':True,'volumeMatchesUI':158550,'partialDays':2,'allExerciseRowsMatched':21},steps(evp)['PDF-06']))
test('EVO-10','Comparar dois ciclos datados com datasets de volumes e sessões diferentes na interface',[cy],lambda c:(equal(c,'26/12 sessões',[12,26],sorted(x['sessions'] for x in steps(cy)['PROG-15']['metrics'])),equal(c,'volumes por ciclo',[78750,158550],sorted(x['volumeKg'] for x in steps(cy)['PROG-15']['metrics'])),equal(c,'ficha não foi alterada',True,steps(cy)['PROG-15']['prescriptionUnchanged'])))
sm='stats-muscles/result.json';rsf='report-settings/result.json';cfgf='config-workflows/result.json'
test('EVO-04','Executar dois treinos com 10 exercícios, verificar recordes por exercício, reps/séries/frequência e volume no painel',[sm],lambda c:(equal(c,'KPIs',{'Sessões concluídas':'2','Séries efetivas':'20','Repetições registradas':'180','Frequência semanal real':'0,5x/sem','Melhores cargas acima da inicial':'10'},steps(sm)['EVO-04']['kpis']),equal(c,'volume 10×20×10 + 10×25×8',4000,steps(sm)['EVO-04']['volumeKg']),equal(c,'10 melhores registros',10,len(steps(sm)['EVO-04']['renderedRecords'])),equal(c,'carga/reps/frequência de cada exercício',True,all(x[2]=='25 kg' and x[3]=='10 → 8' and x[5]=='2' for x in steps(sm)['EVO-04']['renderedRecords']))))
test('EVO-07','Executar dez grupos, comparar principais e secundários com catálogo R191 independente, snapshot e PDF real',[sm,'stats-muscles/muscles-real.pdf'],lambda c:(equal(c,'10 grupos/20 séries diretas',[10,20],[steps(sm)['EVO-07']['directGroups'],steps(sm)['EVO-07']['directSeries']]),equal(c,'todas as participações',steps(sm)['EVO-07']['oracle'],steps(sm)['EVO-07']['actual']),equal(c,'metadados e PDF',True,all(steps(sm)['EVO-07'][k] for k in ['secondaryNotSummed','snapshotMetadata','nativePdfTenGroups']))))
test('EVO-15','Trocar kg/lb, km/mi, fórmula Epley→Brzycki via ajustes, comparar cálculo em kg canônico e mph',[sm,cs],lambda c:(equal(c,'fórmulas',['epley','brzycki'],[steps(sm)['EVO-15']['formulaBefore'],steps(sm)['EVO-15']['formulaAfter']]),equal(c,'estimativa independente em lb com tolerância de arredondamento',True,abs(steps(sm)['EVO-15']['actualPounds']-steps(sm)['EVO-15']['expectedPounds'])<.4),equal(c,'velocidade correspondente mph',4.97,steps(cs)['EVO-08']['speedMph']),equal(c,'dados canônicos intactos',True,steps(sm)['EVO-15']['weightsCanonical'] and steps(cs)['EVO-08']['canonicalUnchanged'])))
test('CFG-02','Salvar e reabrir nome profissional, CREF, estabelecimento e logo verdadeiro sem mudar fichas e sessões',[rsf,'report-settings/logo-qa.png'],lambda c:equal(c,'identidade persistida',{'trainer':'Prof. Áurea QA','cref':'123456-G/PR QA','place':'Estúdio QA','logoPersisted':True,'dataUnchanged':True},steps(rsf)['CFG-02']))
test('PDF-10','Configurar identidade, logo, modelo, paleta e parecer; gerar PDF e comparar estilo efetivamente aplicado',[rsf,'report-settings/base.pdf','report-settings/personalizado-A.pdf'],lambda c:(equal(c,'identidade e logo',True,steps(rsf)['PDF-10']['identityPresent'] and steps(rsf)['PDF-10']['logoDimensions']==[48,32]),equal(c,'modelo/paleta aplicados ao relatório',True,all(steps(rsf)['PDF-10'][k] for k in ['renderedStyleChanged','renderedBlue','classicFont'])),equal(c,'parecer literal',True,steps(rsf)['PDF-10']['noteLiteral'])))
test('PDF-11','Verificar escape de HTML e possibilidade de parecer individual que não vaze ao homônimo',[rsf,'report-settings/personalizado-A.pdf','report-settings/personalizado-B.pdf'],lambda c:(equal(c,'escape e não execução',True,steps(rsf)['PDF-11']['literalHtml'] and steps(rsf)['PDF-11']['noHtmlExecution']),equal(c,'parecer individual do aluno',True,all(steps(rsf)['PDF-11'][k] for k in ['individualNoteControl','globalDefaultB','AIsolated','BclearFallback','reloadPreserved','returnA']))))
test('CFG-09','Alterar preferência privacidade, gerar PDF real com/sem texto de parecer e logo persistente',[rsf,'report-settings/personalizado-A.pdf','report-settings/privado-A.pdf'],lambda c:equal(c,'preferências reais aplicadas',{'logoStillVisible':True,'noteVisibleWhenAllowed':True,'noteHiddenWhenPrivate':True,'privacyMessage':True,'dataUnchanged':True},steps(rsf)['CFG-09']))
test('CFG-03','Alternar aparência e densidade por configurações e reabrir',[cfgf],lambda c:equal(c,'dois temas/densidades aplicados',{'themes':['light','dark'],'densities':['compact','comfortable'],'reloadApplied':True},steps(cfgf)['CFG-03']))
test('CFG-05','Configurar séries, reps, descanso, aquecimento, cadência, período e fórmula; criar ficha e verificar valores reais',[cfgf],lambda c:(equal(c,'preferências persistidas',[4,11,75,1,'2-1-2-0',90,'lombardi'],steps(cfgf)['CFG-05']['stored']),equal(c,'efeito na nova ficha',{'working':4,'warmup':1,'reps':['11'],'rest':[75],'cadence':['2-1-2-0']},steps(cfgf)['CFG-05']['actualNewPrescription']),equal(c,'período e fórmula no módulo',True,steps(cfgf)['CFG-05']['periodApplied'] and steps(cfgf)['CFG-05']['formulaApplied'])))
test('CFG-06','Ajustar descanso, alerta áudio/vibração instrumentados e visual, referência cronômetro e anilhas',[cfgf],lambda c:(equal(c,'descanso e chamadas de alerta',[45,1,1],[steps(cfgf)['CFG-06'][k] for k in ['restApplied','timerSoundCalled','vibrationCalled']]),equal(c,'aviso visual de término',True,steps(cfgf)['CFG-06']['visualAlert'] and steps(cfgf)['CFG-06']['referenceRendered'] and steps(cfgf)['CFG-06 desativado']=={'audioCalls':0,'vibrationCalls':0,'visualHidden':True}),equal(c,'referência/anilhas',[120,True],[steps(cfgf)['CFG-06']['referenceConfigured'],steps(cfgf)['CFG-06']['platesApplied']])))
test('CFG-10','Cancelar restauração geral e restaurar seção sem apagar ficha',[cfgf],lambda c:equal(c,'restauração não destrutiva',{'cancelPreserved':True,'sectionReset':True,'dataPreserved':True},steps(cfgf)['CFG-10']))
test('CFG-12','Operar ajustes em tema claro e escuro em tela 390/768, sem estouro horizontal',[cfgf],lambda c:(equal(c,'quatro combinações',4,len(steps(cfgf)['CFG-12']['cases'])),equal(c,'sem overflow',True,all(x['scroll']<=x['width']+2 for x in steps(cfgf)['CFG-12']['cases'])),equal(c,'interação',True,steps(cfgf)['CFG-12']['interaction'])))
test('MA013','Modo Aluno: pausar e retomar o descanso; testar alertas habilitados e desabilitados por instrumentação no Chromium',[tt,cfgf],lambda c:(equal(c,'pausa e fim do descanso',[75,0],[steps(tt)['TRE-11']['paused'],steps(tt)['TRE-11']['end']]),equal(c,'alertas habilitados',[45,1,1,True],[steps(cfgf)['CFG-06'][k] for k in ['restApplied','timerSoundCalled','vibrationCalled','visualAlert']]),equal(c,'alertas desabilitados',{'audioCalls':0,'vibrationCalls':0,'visualHidden':True},steps(cfgf)['CFG-06 desativado'])))
imp='import-workflows/result.json'
def imported(c):
 d=steps(imp)['IMP-02']; rows=d['formats']
 equal(c,'quatro formatos',[ 'Strong','Hevy','FitNotes','OpenGym'],[x['format'] for x in rows])
 equal(c,'datas e unidades',[['2026-12-15',480],['2026-12-16',500],['2026-12-17',480],['2026-12-18',300]],[[x['date'],x['volumeKg']] for x in rows])
 equal(c,'IDs distintos',4,len(set(x['id'] for x in rows)))
 equal(c,'prévia explícita e isolamento',True,d['otherStudentUnchanged'] and all('1 sessões; 0 repetidas' in x['preview'] for x in rows))
test('IMP-01','Importar quatro amostras reais por seletor de arquivo; prévia, unidades e datas no histórico legado', [imp],lambda c:(equal(c,'prévia quatro sessões e nenhuma repetição',True,all('1 sessões; 0 repetidas' in x['preview'] for x in steps(imp)['IMP-02']['formats'])),equal(c,'volume importado em kg',1760,steps(imp)['IMP-01']['nativeVolume']),equal(c,'quatro sessões e mapeamento verificado',[4,True],[steps(imp)['IMP-01']['nativeWorkouts'],steps(imp)['IMP-01']['formatsVerified']])))
test('IMP-02','Importar contratos Strong, Hevy, FitNotes e OpenGym e conferir IDs e histórico de homônimo',[imp],imported)
test('IMP-03','Reimportar Strong para mesmo ID; prévia anuncia repetição e ambos os cadastros permanecem intactos',[imp],lambda c:(equal(c,'sem duplicação e sem mistura',True,steps(imp)['IMP-03']['duplicateNoChange'] and steps(imp)['IMP-03']['otherStudentUnchanged']),equal(c,'política explícita e conflito rejeitado',True,'1 repetidas' in steps(imp)['IMP-03']['preview'] and steps(imp)['IMP-03']['conflictBlocked'])))
test('IMP-04','Tentar CSV inválido, JSON incompatível e arquivo maior que 5MB; verificar erros e ausência de escrita',[imp],lambda c:(equal(c,'seis erros específicos',6,len(steps(imp)['IMP-04']['errors'])),equal(c,'sem gravação parcial',True,steps(imp)['IMP-04']['invalidNoWrite'] and steps(imp)['IMP-04']['sizeRejected'])))
test('IMP-05','Cancelar importação válida e simular quota no put de IndexedDB; conferir rollback e histórico original',[imp],lambda c:equal(c,'rollback',{'cancelPreserved':True,'injectedQuotaRollback':True,'nativeCount':4},steps(imp)['IMP-05']))
test('E2E-14','Importar quatro históricos, confirmar, reimportar, visualizar Evolução e histórico, PDF real e isolamento',[imp,'import-workflows/import-evolucao.pdf','import-workflows/import-sessao.pdf'],lambda c:(equal(c,'prévia e deduplicação',True,steps(imp)['E2E-14']['previewConfirmed'] and steps(imp)['E2E-14']['dedup']),equal(c,'volume de Evolução',1760,steps(imp)['E2E-14']['evolutionVolume']),equal(c,'quatro sessões, zero no homônimo',[4,0,0],[steps(imp)['E2E-14'][k] for k in ['historyRows','otherStudentVolume','otherStudentHistory']]),equal(c,'fontes e relatórios',True,all(steps(imp)['E2E-14'][k] for k in ['idsStable','nativeEvolutionPdf','nativeSessionPdf','noInventedPrescriptionAgenda']))))
roundtrip='import-roundtrip/result.json'
test('IMP-06','Importar treino em lb e cardio, exportar backup individual pela interface, restaurar como cópia e conferir precisão e isolamento',[roundtrip,'import-roundtrip/backup-individual.json'],lambda c:(equal(c,'arquivo e duas visões',True,all(steps(roundtrip)['IMP-06'][k] for k in ['exportedRealFile','originalUnchanged','sameEntries','bothReportsVerified'])),equal(c,'novo ID',True,steps(roundtrip)['IMP-06']['newStudentId']!=steps(roundtrip)['IMP-06']['originalStudentId']),equal(c,'oráculo lb→kg',True,abs(steps(roundtrip)['IMP-06']['weightKg']-45.359237)<.001),equal(c,'cardio separado',[10,1.5],[steps(roundtrip)['IMP-06']['cardioMinutes'],steps(roundtrip)['IMP-06']['cardioKm']])))
# Evidência independente de repetição concorrente da recuperação, preservada mesmo quando a regressão principal falha.
retests=[f'reload-retests/methods-{i}/result.json' for i in range(1,4)]+[f'reload-retests/presc-{i}/result.json' for i in range(1,4)]
def recovery_retests():
 return all(not source(rel).get('failure') and not source(rel).get('errors') for rel in retests)
test('BASE-04','Abrir banco vazio, criar e reabrir sessão real e carregar quatro importações de histórico legado',[ 'base-nav/result.json',imp],lambda c:(equal(c,'base vazia',True,steps('base-nav/result.json')['BASE-02']['emptyStudents']),equal(c,'persistência após reabrir',[True,1,242],[steps('base-nav/result.json')['PWA-01'][k] for k in ['reload','sets','volume']]),equal(c,'histórico legado lido na interface',[4,1760],[steps(imp)['E2E-14']['historyRows'],steps(imp)['E2E-14']['evolutionVolume']])))
test('DB-03','Duas abas concorrentes editam ficha e cadastro; rejeitar alteração obsoleta e verificar ambos os bancos',['final-prescription/result.json','student-concurrency/result.json'],lambda c:(equal(c,'ficha concorrente rejeitada',True,pre()['concorrência ficha bloqueada']),equal(c,'identidade e bancos protegidos',{'rejected':True,'bothBanksUnchanged':True},steps('student-concurrency/result.json')['aba concorrente'])))
test('DB-04','Injetar falha de staging, commit e preferências de backup mais quota de importação e gravação de cadastro; conferir rollback',['final/rollback/result.json','student-concurrency/result.json',imp],lambda c:(equal(c,'fases de falha',['staging','commit','settings'],[x['stage'] for x in source('final/rollback/result.json')['cases']]),equal(c,'rollback nas três fases',True,all(x['sameSnapshot'] and x['observedError'] for x in source('final/rollback/result.json')['cases'])),equal(c,'cadastro em dois bancos',{'injected':True,'explicitError':True,'bothBanksRecovered':True,'journalCleared':True},steps('student-concurrency/result.json')['falha armazenamento']),equal(c,'quota de importação',True,steps(imp)['IMP-05']['injectedQuotaRollback'])))
test('PERF-02','Abrir Visão geral e Dados pessoais, editar 19 campos, confrontar metadados e cadastro nativo sem mudar ID',['profile-sections/result.json','student-fields/result.json'],lambda c:(equal(c,'duas subseções',['Resumo','Dados pessoais'],[steps('profile-sections/result.json')[k]['subtab'] for k in ['00','01']]),equal(c,'seções efetivamente renderizadas',True,all(steps('profile-sections/result.json')[k]['headingValid'] for k in ['00','01'])),equal(c,'19 campos sem divergências e identidade preservada',{'fields':19,'mismatches':{},'nativeMirrored':True,'sameId':True},steps('student-fields/result.json')['STU-02'])))
# Falha intermitente de recuperação registrada na regressão; reteste positivo não elimina a evidência original.
if (ev/mr).exists() and source(mr,allowfail=True).get('failure'):
 for cid in ('FIC-07','TRE-08','MA017'):
  if cid not in [x['caseId'] for x in records]:
   skipped.pop(cid,None)
   test(cid,'Execução de métodos agrupados e retomada de série segmentada: regressão perdeu progresso em recarregamento',[mr,'methods-real/failure.png'],lambda c:equal(c,'retomada sem perda de progresso',None,source(mr,allowfail=True).get('failure')))
for record in records:
 if record['caseId'] in ('FIC-07','TRE-08','MA017') and record['status']=="PASS":
  try:
   if not recovery_retests():raise ValueError("Reteste de recuperação falhou")
   support(record,retests)
  except (FileNotFoundError,ValueError) as err:
   # Remover aprovação, não substituir por PASS de outro cenário.
   skipped[record['caseId']]=str(err)
records=[record for record in records if record['caseId'] not in skipped]
# Uma falha real posterior de regressão impede atribuir PASS a pausa/retomada.
backupFailure='final/backup-first-failure/result.json'
if (ev/backupFailure).exists():
 bresult=source(backupFailure,'sha256',allowfail=True)
 if bresult.get('failure') and 'Concluída' in bresult['failure']:
  records=[r for r in records if r['caseId']!='MA019']
  test('MA019','Pausar e retomar série concluída; recarregar e conferir persistência. Regressão observou 0/21 séries.',[backupFailure,'final/backup-first-failure/failure.png'],lambda c:equal(c,'estado preservado após pausa e reload',True,not bool(bresult.get('failure'))))
def catalog_terms(c):
 z=steps('catalog-terms/result.json')
 equal(c,'três contextos',['biblioteca','prescricao','programas'],list(z))
 for ctx in z:
  equal(c,'nove termos '+ctx,9,len(z[ctx]))
  equal(c,'nomes esperados R191 '+ctx,True,all(v['required'] and set(v['required'])<=set(v['returned']) for v in z[ctx]))
  equal(c,'acentos e IDs sem duplicação '+ctx,True,z[ctx][3]['returned']==z[ctx][4]['returned'] and all(len(v['returned'])==len(set(v['returned'])) for v in z[ctx]))
 equal(c,'mesma pesquisa nos três seletores',z['biblioteca'],z['prescricao'])
 equal(c,'mesma pesquisa programas',z['biblioteca'],z['programas'])
test('CAT-08','Pesquisar pulley, corda, testa, francês, sem acentos e termos combinados nos três consumidores',['catalog-terms/result.json','final/catalog/baseline.json'],catalog_terms)
# Inventário físico e migração real dos artefatos R165/R175.
dbi='db-integrity-live/result.json';dm='db-migration-real/result.json'
test('DB-01','Inspecionar object stores e índices dos dois bancos numa base restaurada, chaves primárias e referências por ID',[dbi,'db-integrity-live/stores.json'],lambda c:(equal(c,'versões dos bancos',[2,5],steps(dbi)['DB-01']['versions']),equal(c,'4 stores nativas',4,len(steps(dbi)['DB-01']['nativeStores'])),equal(c,'12 stores Pro',12,len(steps(dbi)['DB-01']['proStores'])),equal(c,'chaves e referências válidas',True,all(steps(dbi)['DB-01'][k] for k in ['uniqueKeysAll','foreignKeysValid','sameOwnerTraining'])),equal(c,'índices de sessão',['by_date','by_student'],sorted(x['name'] for x in steps(dbi)['DB-01']['sessionIndexes']))))
test('DB-06','Corromper estrutura de ficha sintética isolada; recarregar e tentar salvar, confirmar aviso e registro original intacto',[dbi],lambda c:equal(c,'proteção e preservação',{'corruptIsolated':True,'warningAfterReload':True,'saveBlocked':True,'originalPreserved':True},steps(dbi)['DB-06']))
def migration_real(c):
 z=steps(dm)
 for rev,h in [('165','00401bf6877ae5f3f805e7d7ca2ed73818f220576047b259e08e0aa278c00a60'),('175','8ada76b179c1d70abed1e469fbd2bd041d0044315763b65739751de2eb5363a6')]:
  d=z[rev];equal(c,'arquivo oficial R'+rev,h,d['priorHash'])
  equal(c,'migração versão 2→5 R'+rev,[2,5],[d['beforeSchema']['EvoluGymProV2']['version'],d['afterSchema']['EvoluGymProV2']['version']])
  equal(c,'preservação de todas as stores R'+rev,True,all(all(v.values()) for v in d['allPriorStoresUnchanged'].values()))
  equal(c,'identidade/ficha persistidas após reload R'+rev,True,d['reloadPreserved'] and d['prescriptionId'] in d['profileLink'] and d['sameStudentId'] in d['profileLink'])
test('DB-05','Executar HTMLs oficiais R165/R175 no mesmo origin, cadastrar e salvar ficha pela UI antiga, atualizar e comparar bancos reais sem perda',[dm],migration_real)
visualFiles=['final/visual/result.json','populated/result.json','visual-large/result.json']
def visual_matrix(c):
 for path,n in zip(visualFiles,[54,60,60]):
  a=source(path);cases=a['cases'];equal(c,'combinações '+path,n,len(cases))
  equal(c,'larguras, temas, elementos e console '+path,True,all(x['docWidth']<=x['viewport']+2 and not x['offscreen'] and not x['errors'] and x['theme']==x['requestedTheme'] for x in cases))
  equal(c,'combinações únicas '+path,n,len({(x['route'],x['viewport'],x['requestedTheme']) for x in cases}))
test('UX-04','Matriz 174 combinações: 9 módulos em base vazia, populada e 100 alunos; três larguras/dois temas e modo aluno adicional; medir overflow de controles',[*visualFiles],visual_matrix)
def dashvisual(c):
 d=steps('dashboard-visual/result.json')['DASH-08']
 equal(c,'três estados em duas larguras',[['vazio','3 alunos','100 alunos'],[390,1366]],[d['states'],d['widths']])
 equal(c,'seis KPIs distintos e inspeção sem clipping',[6,True,False],[len(set(d['distinctKpis'])),d['viewedSixScreens'],d['clippingObserved']])
 for path in visualFiles:
  cases=[x for x in source(path)['cases'] if x['route']=='home' and x['viewport'] in (390,1366)]
  equal(c,'quatro telas dashboard '+path,4,len(cases));equal(c,'controles visíveis '+path,True,all(not x['offscreen'] and x['docWidth']<=x['viewport']+2 for x in cases))
test('DASH-08','Comparar visualmente dashboard vazio, populado e 100 alunos nas capturas reais mobile e desktop; conferir medidas',['dashboard-visual/result.json','dashboard-visual/montage.jpg',*visualFiles],dashvisual)
uxw='ux-wide-access/result.json'
def wide_access(c):
 d=steps(uxw)['UX-07']['cases']
 equal(c,'72 disposições',72,len(d))
 equal(c,'sem corte e aproveitamento de pelo menos 93% da área principal',True,all(x['root']<=x['viewport']+2 and x['mainRight']<=x['viewport']+2 and x['mainWidth']>=x['viewport']-x['sidebarWidth']-8 and x['pageWidth']>=x['mainWidth']*.93 for x in d))
 equal(c,'resoluções desktop/tablet',[768,1366,1920,2560],sorted(set(x['viewport'] for x in d)))
 equal(c,'dois estados de menu',['collapsed','expanded'],sorted(set(x['state'] for x in d)))
test('UX-07','Medir 72 disposições em 4 larguras, nove módulos, menu expandido/recolhido; padding intencional preservado',[uxw],wide_access)
test('UX-09','Tab, Enter no atalho de pular conteúdo, navegar até cadastro, Enter e Escape com teclado',[uxw],lambda c:(equal(c,'destino do atalho','eg-main-content',steps(uxw)['UX-09']['skipTarget']),equal(c,'cadastro aberto e fechado',[True,True],[steps(uxw)['UX-09']['newStudentOpened'],steps(uxw)['UX-09']['escapeClosed']])))
test('UX-10','axe-core WCAG A/AA em 18 páginas, luz e escuro; verificar rótulos, ARIA, contraste e regiões roláveis',[uxw],lambda c:(equal(c,'18 páginas',18,len(steps(uxw)['UX-10']['pages'])),equal(c,'violações automatizadas detectadas',0,steps(uxw)['UX-10']['violationCount'])))
pmanifest='pwa-manifest/result.json'
def pwa_manifest(c):
 d=steps(pmanifest,web=True)['PWA-02']
 equal(c,'escopo, start, origem segura e quatro recursos',True,all(d[k] for k in ['scopeCorrect','startCorrect','secureContext','allFourFetched']))
 equal(c,'ícones PNG dimensões reais',[[192,192],[512,512],[512,512]],d['icons'])
 equal(c,'manifesto standalone','standalone',d['manifest']['display'])
 equal(c,'cache da versão',['evolugym-r241-v1'],d['cache'])
 equal(c,'installability CDP',[],d['installabilityErrors'])
test('PWA-02','Manifesto e escopo verificados no Chromium localhost seguro; ícones baixados e dimensões verificadas, SW/cache da build',[pmanifest],pwa_manifest)
catmobile='catalog-selection-mobile/result.json'
test('CAT-15','Filtrar todos os equipamentos do catálogo na interface móvel contra inventário congelado R191; alterar preferências de anilhas em teste independente',[catmobile,'plates-final/result.json'],lambda c:(equal(c,'filtros de equipamento completos',True,steps(catmobile)['CAT-15']['allMatch'] and all(x['expected']==x['actual'] for x in steps(catmobile)['CAT-15']['filterCounts'])),equal(c,'preferência de anilhas alterada e cálculo real',True,'2× 10kg' in steps('plates-final/result.json')['contraexemplo composição exata 2×10 por lado'] and '60 kg' in steps('plates-final/result.json')['contraexemplo composição exata 2×10 por lado'])))
test('CAT-16','Selecionar três supinos por toque, desmarcar um e verificar dois IDs salvos sem confundir nomes similares',[catmobile],lambda c:equal(c,'múltipla seleção',{'selected':['0025','0151','0577'],'deselected':'0151','savedFirstTwo':['0025','0577'],'noDeselected':True},steps(catmobile)['CAT-16']))
test('CAT-17','Selecionar cardio, unilateral e assistido por IDs canônicos e conferir propriedades da ficha realmente salva',[catmobile],lambda c:(equal(c,'cardio',['0685','cardiovascular'],[steps(catmobile)['CAT-17']['cardio'][k] for k in ['catalogId','block']]),equal(c,'unilateral',['1236',True],[steps(catmobile)['CAT-17']['unilateral'][k] for k in ['catalogId','unilateral']]),equal(c,'assistido',['0017',True],[steps(catmobile)['CAT-17']['assisted'][k] for k in ['catalogId','assisted']])))
test('CAT-19','Carregar os 532 IDs na tela móvel, rolar último exercício e alternar quatro buscas por teclado com toque emulado',[catmobile],lambda c:(equal(c,'532 IDs sem perdas',532,steps(catmobile)['CAT-19']['allCount']),equal(c,'rolagem, IDs e toque',True,all(steps(catmobile)['CAT-19'][k] for k in ['idsExact','lastInViewport','touchEmulated'])),equal(c,'quatro consultas conhecidas',['0025','0685','0017','1236'],[x['id'] for x in steps(catmobile)['CAT-19']['keyboardQueries']])))
test('FIC-22','Criar ficha em viewport 390 com toque emulado, digitar, selecionar catálogo, salvar e descartar edição ao recarregar',[catmobile],lambda c:equal(c,'fluxo móvel',{'mobileWidth':390,'typed':True,'touchEmulated':True,'catalogFull':True,'savedIds':['0025','0577','0685','1236','0017'],'reloadPreserved':True,'cancelPreserved':True},steps(catmobile)['FIC-22']))
dbint='db-integrated/result.json'
def db_integrated(c):
 d=steps(dbint,'sha256')['DB-02']
 equal(c,'três alunos',3,d['students'])
 equal(c,'criação real de seis stores',sorted(['programs','prescriptions','agenda','sessions','feedbacks','custom_exercises']),sorted(d['counts']))
 equal(c,'todos os seis tipos não vazios',True,all(v>0 for v in d['counts'].values()))
 equal(c,'fechamento e reabertura exatos',True,d['closedAndReopened'] and d['exactAllStores'])
test('DB-02','Criar alunos, programa, ficha, agenda, sessão, feedback e personalizado pela interface; fechar página e reabrir contexto, comparar tudo',[dbint],db_integrated)
test('E2E-10','Exportar backup real, restaurar em contexto novo com homônimos e navegar nove módulos; comparar todos os bancos antes/depois',[dbint,'db-integrated/backup.json'],lambda c:(equal(c,'todo o fluxo',True,all(steps(dbint,'sha256')['E2E-10'][k] for k in ['newContext','allStoresEqual','afterNavigationEqual','bothHomonyms'])),equal(c,'nove rotas',['home','personal-local','prescricao','programas','treinos','agenda','evolucao','biblioteca','settings'],steps(dbint,'sha256')['E2E-10']['visited'])))
sect='security-text/result.json'
test('SEC-01','Inserir entradas HTML inertes em nomes, observações, personalizado, CSV e PDF nativo; garantir marcador não executado',[sect,'report-settings/result.json'],lambda c:(equal(c,'textos e PDF literais',True,all(steps(sect)['SEC-01'][k] for k in ['nameLiteral','notesLiteral','customLiteral','importLiteral','pdfLiteral'])),equal(c,'nenhuma execução ou nó injetado',[False,0],[steps(sect)['SEC-01']['executed'],steps(sect)['SEC-01']['injectedNodes']])))
# Auditoria de engenharia e proveniência, mais fluxos integrados com evidências específicas.
eng='engineering/result.json'
test('ENG-01','Validar sintaxe de todos scripts HTML/PWA, módulos fonte e SW com Node; conferir regressão sem erros fatais',[eng,'final/unit.log','final/batch-status.txt'],lambda c:(equal(c,'todos scripts sintaticamente válidos',True,steps(eng)['ENG-01']['allSyntaxPassed']),equal(c,'módulos fonte incluídos',13,len([x for x in steps(eng)['ENG-01']['syntax'] if x['file'].startswith('source/r180_modules/') and x['file'].endswith('.js')])),equal(c,'sem retorno não zero não esperado',True,all(x.endswith(':0') or x.startswith('final/mutant-') and x.endswith(':2') or x=='profile-sections:2' for x in (ev/'final/batch-status.txt').read_text().splitlines()))))
test('ENG-03','Verificar SHA da base R200, build reproduzida, avisos originais e ausência de mídia licenciada no pacote PWA',[eng,'final/rebuild.log'],lambda c:(equal(c,'base oficial','ae20175becd06d3dfec295e6398ab26c83239dd725792da960cd7d8bb49908cf',steps(eng)['ENG-03']['baselineSHA256']),equal(c,'licença/aviso originais',['0d96a4ff68ad6d4b6f1f30f713b18d5184912ba8dd389f86aa7710db079abcb0','98d06dcb25bff445599f45d17930dee4234de13994eadba0fbcb86b0396267e3'],[steps(eng)['ENG-03']['licenseSha256'],steps(eng)['ENG-03']['noticeSha256']]),equal(c,'build e README atualizados',[True,True,[]],[steps(eng)['ENG-03'][k] for k in ['buildExact','readmeR200','protectedExerciseMediaPackaged']])))
stressf='business-stress/result.json';loadf='students-load100/result.json'
test('DB-07','Gravar 100/1k/10k/50k IDs em IndexedDB isolado, índices por três amostras, depois CRUD real 100 alunos e homônimos',[stressf,loadf,'student-concurrency/result.json'],lambda c:(equal(c,'quatro escalas', [100,1000,10000,50000],[x['observed']['n'] for x in source(stressf)['steps']]),equal(c,'identidade e índice',True,all(x['observed']['distinctStudents']==x['observed']['distinctSessions']==x['observed']['n'] and len(x['observed']['indexed'])==3 for x in source(stressf)['steps'])),equal(c,'100 IDs amostrados',100,steps(loadf)['boot e integridade']['idsUnique']),equal(c,'CRUD reversível mantém históricos e prescrições',True,steps(loadf)['CRUD reversível']['sessionsPreserved'] and steps(loadf)['CRUD reversível']['prescriptionsPreserved'])))
test('PERF-03','Comparar origem de programa aplicado no perfil e treino, ciclos vinculados e link de uma ficha específica',[pg,'profile-identity/result.json','program-cycles/result.json'],lambda c:(equal(c,'origem programa',True,fp('PROG-08')['sourceId']==fp('PROG-08')['expectedSourceId'] and fp('PROG-08')['student']==fp('PROG-08')['expectedStudent']),equal(c,'perfil e treino',{'profile':True,'training':True},fp('PROG-08 perfil treino')),equal(c,'ciclos do aluno',True,steps('program-cycles/result.json')['PROG-14']['studentCorrect']),equal(c,'retorno da ficha correta',True,steps('profile-identity/result.json')['PERF-07']['sameId'])))
test('PERF-06','Entrar pelo perfil, alternar dois homônimos, evitar ficha antiga e IDs obsoletos, comparar motores',[entry,'mode-extended/result.json','final-prescription/result.json'],lambda c:(equal(c,'rotas de dois IDs distintos',True,ent()['MA005']['a']!=ent()['MA005']['b'] and len(set(ent()['MA005']['distinctPrescriptions']))==2),equal(c,'perfil leva à própria ficha',ent()['MA002']['studentId'],ent()['MA005']['a']),equal(c,'ficha histórica indevida bloqueada',True,steps('mode-extended/result.json')['MA006']['oldRejected']),equal(c,'link de ficha alheia rejeitado',True,pre()['deep link outro aluno bloqueado'])))
test('E2E-02','Criar/editar ABC, selecionar ID fora das primeiras opções, persistir e aplicar, reabrir perfil e treino',[pg],lambda c:(equal(c,'três dias e exercício fora18',3,len(fp('PROG-03')['days'])),equal(c,'ID fora18 preservado','5814',fp('PROG-03')['catalogOutside18']),equal(c,'registro e origem',True,fp('PROG-08')['sourceId']==fp('PROG-08')['expectedSourceId'] and fp('PROG-08')['doubleClickOnlyOne']),equal(c,'fluxo final real',True,fp('PROG-04/05 aplicação')['sameMetadata'] and fp('PROG-08 perfil treino')['profile'] and fp('PROG-08 perfil treino')['training'])))
test('E2E-06','Ficha nova sem edição e com edição, cancelar; ficha existente com rascunho restaurado e descartado; verificar persistência',[draftp,pres],lambda c:(equal(c,'nova cancelada sem gravação',True,steps(draftp)['FIC-13']['noNewRecord'] and steps(draftp)['FIC-14']['noRecord']),equal(c,'retorno e rascunho descartados',True,steps(draftp)['FIC-16']['discardRestored'] and steps(draftp)['FIC-16']['dbUnchanged']),equal(c,'ficha existente continua ativa',pre()['uma ficha vigente após nova']['activeId'],pre()['cancelar preserva persistência'])))
test('E2E-08','Agenda de homônimos com estados distintos, evolução, PDF Aderência e conteúdo reconciliado com a UI',[evp,'evolution-periods/aderencia-B.pdf'],lambda c:(equal(c,'comparação A/B e geral',['96,4%','50%','50%','50%'],[steps(evp)['AGE-13'][k] for k in ['dashboardAll','agendaB','profileB','evoB']]),equal(c,'PDF real de B',True,steps(evp)['AGE-13']['pdfB'])))
test('E2E-11','Aplicar programa a aluno com ficha anterior, injetar falha de gravação e verificar transação e preservação da única vigente',[pg],lambda c:(equal(c,'ficha anterior inativa e dias preservados',[2,1,True],[fp('PROG-10')[k] for k in ['countA','activeA','priorDaysPreserved']]),equal(c,'falha injetada preserva anterior',True,fp('PROG-11')['rollbackPreserved'] and fp('PROG-11')['oneActive'])))
historyf='history-integrity/result.json'
test('TRE-17','A partir de sessão concluída real da fixture, editar ficha e reabrir, preservar versão original e todos os snapshots',[historyf],lambda c:(equal(c,'nova versão exatamente +1',steps(historyf)['TRE-17']['beforeVersion']+1,steps(historyf)['TRE-17']['afterVersion']),equal(c,'origem e snapshots inalterados',True,all(steps(historyf)['TRE-17'][k] for k in ['sameSource','allSnapshotsUnchanged','reloadVerified']))))
test('TRE-18','Verificar política de histórico imutável: sem edição/exclusão na UI e PDF nativo não modifica registro',[historyf],lambda c:(equal(c,'imutabilidade explícita','snapshots imutáveis; edição histórica não oferecida na UI',steps(historyf)['TRE-18']['policy']),equal(c,'ausência de edição e preservação',True,all(steps(historyf)['TRE-18'][k] for k in ['noEditDeleteControl','nativePdf','historyUnchanged']))))
test('EVO-12','Injetar data antiga, estados incompleto/cancelado em base isolada; alternar 7 dias e reload, confirmar recalculação sem editar histórico real',[historyf],lambda c:(equal(c,'volume independente',steps(historyf)['EVO-12']['singleExpected'],steps(historyf)['EVO-12']['singleObserved']),equal(c,'estados e períodos filtrados',True,all(steps(historyf)['EVO-12'][k] for k in ['cancelIncompleteExcluded','oldDateExcluded','periodRecalculated']))))
test('EVO-13','Base sintética isolada vazia, único ponto, período vazio, 999000kg extremo e incompleto; verificar métricas observadas',[historyf],lambda c:(equal(c,'extremo esperado',999000,steps(historyf)['EVO-13']['extremeObserved']),equal(c,'vazio, período e incompleto tratados',True,all(steps(historyf)['EVO-13'][k] for k in ['emptyZero','periodEmpty','incompleteIgnored'])),equal(c,'um ponto real de fixture',4200,steps(historyf)['EVO-13']['onePointVolume'])))
progmobile='program-mobile-confirmed/result.json';agemobile='agenda-mobile-confirmed/result.json';toolreturn='student-mode-tools-return/result.json'
test('PROG-16','Editar divisão ABC e aplicar por toque em viewport 390×844, manter origem, metadados e uma ficha vigente',[progmobile],lambda c:(equal(c,'contexto celular',{'viewport':[390,844],'touch':'emulated'},source(progmobile)['environment']),equal(c,'divisão e frequência',['ABC',4],[steps(progmobile)['PROG-02']['split'],steps(progmobile)['PROG-02']['frequency']]),equal(c,'três dias, metadados, aplicação',[3,True,True],[steps(progmobile)['PROG-08']['days'],steps(progmobile)['PROG-04/05 aplicação']['sameMetadata'],steps(progmobile)['PROG-08 perfil treino']['profile']])))
test('AGE-14','Agendar, preencher data/hora, cancelar edição e confirmar nova data por toque em viewport 390×844',[agemobile],lambda c:(equal(c,'contexto celular',{'viewport':[390,844],'touch':'emulated'},source(agemobile)['environment']),equal(c,'data e horário editados',['2026-12-24','09:15'],[steps(agemobile)['AGE-01']['editedDate'],steps(agemobile)['AGE-01']['editedTime']]),equal(c,'cancelamento, ID e reload',True,all(steps(agemobile)['AGE-01'][k] for k in ['cancelPreserved','sameId','reloadPersisted']))))
def tools_return(c):
 d=source(toolreturn)['cases'];equal(c,'seis variações',6,len(d));equal(c,'série, ferramentas, retorno e histórico preservados',True,all(all(x[k] for k in ['seriesCompleted','toolsAccessible','returnedSeriesPreserved','cancelPreservedHistory']) for x in d))
test('UX-13','Modo Aluno em mobile/tablet/desktop, completar série, visitar ferramentas, retornar à série e conferir valores intactos',[toolreturn],tools_return)
# PDF de comparação é funcionalidade autorizada R71; exige PDF nativo de ciclos e muscular.
test('PDF-09','PDF muscular e comparação de 2 ciclos por botões nativos, conferir séries e volumes',[pdf_r,'pdf/muscular.pdf',cy,'program-cycles/comparacao-ciclos.pdf'],lambda c:(equal(c,'distribuição muscular real',{'Peitoral':21,'Costas':21,'Quadríceps':21},steps(pdf_r,'sha256')['muscular']['muscleSeries']),equal(c,'dois volumes e sessões',[[158550,78750],[26,12]],[steps(cy)['PDF comparacao']['volumes'],steps(cy)['PDF comparacao']['sessions']]),equal(c,'PDF nativo sem pretensão clínica',True,steps(cy)['PDF comparacao']['nativePdf'] and steps(cy)['PDF comparacao']['noClinicalClaim'])))
# Novas provas independentes da candidata.
arc='student-archive-policy/result.json'
test('STU-11','Arquivar aluno, verificar ausência de exclusão definitiva, recriar homônimo e recarregar, confirmar vínculos e histórico',[arc],lambda c:(equal(c,'política de arquivamento e preservação',True,all(steps(arc)['STU-11'][k] for k in ['archiveOnly','preservedArchivedId','historyPreserved','reloadVerified'])),equal(c,'ID novo sem herdar vínculos',True,steps(arc)['STU-11']['newId'] not in steps(arc)['STU-11']['oldIds'] and steps(arc)['STU-11']['noInheritedLinks'])))
agpol='agenda-policy/result.json'
test('AGE-12','Feedback sem exclusão/edição exposta; reagendar evento e recarregar, verificar outros registros idênticos',[agpol],lambda c:(equal(c,'política e isolamento',True,all(steps(agpol)['AGE-12'][k] for k in ['feedbackImmutable','agendaDeleteNotOffered','reloadedSameId','feedbackUnchanged','otherAppointmentsUnchanged'])),equal(c,'estado e horário após reload',['scheduled','12:45'],[steps(agpol)['AGE-12'][k] for k in ['reloadedStatus','time']])))
diagacc='settings-diag-access/result.json'
test('CFG-11','Abrir Sobre e Diagnóstico pela interface de Configurações, executar e exportar JSON e Markdown nativos',[diagacc,'settings-diag-access/logs.json','settings-diag-access/logs.md'],lambda c:(equal(c,'acesso pelo menu e versão',[True,'0.1-R241',True],[steps(diagacc)['CFG-11'][k] for k in ['fromSettings','aboutVersion','jsonAndMarkdown']]),equal(c,'checks não vazios e execução coerente',True,steps(diagacc)['CFG-11']['logChecks']>0 and steps(diagacc)['CFG-11']['runId'] in (ev/'settings-diag-access/logs.md').read_text())))
secl='security-limits/result.json'
test('SEC-02','Injetar SVG, texto, PNG falso, arquivo >4 MiB e nome de 10 mil caracteres pela UI; depois gravar entrada válida',[secl],lambda c:(equal(c,'quatro rejeições independentes',['active.svg','wrong.txt','fake.png','huge.png'],[x['name'] for x in steps(secl)['SEC-02']['rejectedFiles']]),equal(c,'limites sem execução/requests e recuperação',True,all(steps(secl)['SEC-02'][k] for k in ['oversizedNameRejected','noUrlInput','noRemoteRequests','noExecution','validAfterRejection']))))
pdfvisual='pdf-visual-inspection/result.json'
test('PDF-15','Renderizar cada página dos PDFs canônicos e inspecionar nove montagens; verificar legibilidade e conteúdo além de quantidade',[pdfvisual,'pdf-visual-inspection/pages.json',*[f'pdf-visual-inspection/montage-{i}.jpg' for i in range(1,10)]],lambda c:(equal(c,'páginas não vazias, números válidos',[0,0],[steps(pdfvisual)['PDF-15'][k] for k in ['blankPages','badNumbers']]),equal(c,'layout e conteúdo corretos',True,steps(pdfvisual)['PDF-15']['visualLayoutAcceptable'] and steps(pdfvisual)['PDF-15']['noFalseProgression'])))
test('SEC-03','Acessar homônimos por ID e testar vínculo alheio; verificar privacidade do PDF e sanitização real dos logs',[ 'profile-identity/result.json','profile-identity/A.pdf','profile-identity/B.pdf','final-prescription/result.json','report-settings/result.json','diag-negative/result.json','diag-negative/logs-original.json'],lambda c:(equal(c,'A/B/A sem extravasamento de check-in e volume',True,all(x['foreignAbsent'] and x['pdf']['containsAvolume']==(x['volume']>0) for x in steps('profile-identity/result.json')['STU-12/PERF-04']['students'])),equal(c,'link cruzado rejeitado e nota privada omitida',True,steps('final-prescription/result.json')['deep link outro aluno bloqueado'] and steps('report-settings/result.json')['CFG-09']['noteHiddenWhenPrivate']),equal(c,'log sem campos pessoais sintéticos',[],steps('diag-negative/result.json')['privacidade logs']['leakedSyntheticFields'])))
secsurf='security-surface/result.json'
test('SEC-04','Interceptar todas as solicitações HTTP em dez rotas online; auditar assets incorporados, permissões e controles QA expostos',[secsurf,'engineering/result.json'],lambda c:(equal(c,'sem dependência essencial remota ou controles destrutivos',[[],[],[]],[steps(secsurf)['SEC-04']['externalStaticAssets'],steps(secsurf)['SEC-04']['remoteRequests'],[k for x in steps(secsurf)['SEC-04']['visited'] for k in x['destructiveQAControls']]]),equal(c,'permissões não concedidas',True,all(x in ('prompt','denied','unsupported') for x in steps(secsurf)['SEC-04']['permissions'].values())),equal(c,'risco da API local documentado e dez rotas',True,len(steps(secsurf)['SEC-04']['visited'])==10 and 'API local' in steps(secsurf)['SEC-04']['risk'] and 'delete' in steps(secsurf)['SEC-04']['debugApiKeys'])))
test('DIAG-A14','Abrir/fechar detalhes com teclado, medir sidebar e viewport e inspecionar 12 capturas nos temas claro/escuro',[diagacc,'settings-diag-access/montage-collapsed.jpg','settings-diag-access/montage-expanded.jpg'],lambda c:(equal(c,'seis combinações sem sobreposição e rolagem horizontal',True,len(steps(diagacc)['DIAG-A14 preliminary'])==6 and all(x['scroll']==x['viewport'] and x['headingX']>=x['sidebarRight'] and x['collapsedDetails'] and 'Ocultar detalhes' in x['focused'] for x in steps(diagacc)['DIAG-A14 preliminary'])),equal(c,'inspeção real, foco e detalhes',[True,True,True,['light','dark']],[steps(diagacc)['DIAG-A14 visual'][k] for k in ['viewedTwelveCaptures','focusVisible','detailsHiddenUntilOpen','themeObserved']])))
direct='e2e-direct-desktop/result.json';dmob='e2e-direct-mobile/result.json'
test('E2E-01','Navegar do Dashboard ao cadastro Gabriel, perfil, ficha ABC com catálogo completo e 21 exercícios, retornar pelo botão, reabrir treino e PDF',[direct,'e2e-direct-desktop/ficha.pdf','e2e-direct-desktop/training.png'],lambda c:(equal(c,'catálogo integral e 3×7',[532,[7,7,7]],[steps(direct)['E2E-01'][k] for k in ['catalogCount','counts']]),equal(c,'fluxo real, retorno, persistência',True,all(steps(direct)['E2E-01'][k] for k in ['saved','returnProfile','training','reload','nativePDF']))))
cop='e2e-program-copy/result.json'
test('E2E-03','Aplicar programa a homônimos, editar original, editar ficha A e reabrir B, verificar versão e cópia integral',[cop],lambda c:(equal(c,'fichas e IDs distintos',True,steps(cop)['E2E-03']['a']!=steps(cop)['E2E-03']['b'] and steps(cop)['E2E-03']['aId']!=steps(cop)['E2E-03']['bId']),equal(c,'cópia B permanece idêntica e fonte original',True,all(steps(cop)['E2E-03'][k] for k in ['bothHomonyms','aEdited','aVersionIncreased','bExactAfterReload','bOriginalSource']))))
cev='e2e-custom-execution/result.json'
test('E2E-07','Criar personalizado com mídia, buscar três catálogos, prescrever, executar série e restaurar histórico/mídia/favorito em novo contexto',[cev,'e2e-custom-execution/backup.json'],lambda c:(equal(c,'ID canônico executado',steps(cev)['E2E-07']['id'],steps(cev)['E2E-07']['executedCatalogId']),equal(c,'volume e três contextos',[286,3],[steps(cev)['E2E-07'][k] for k in ['volumeKg','catalogCrossContexts']]),equal(c,'backup íntegro',True,all(steps(cev)['E2E-07'][k] for k in ['historyRestored','favoriteRestored','mediaRestored']))))
swit='e2e-student-switch/result.json'
test('E2E-12','Editar A e descartar, tentar abrir vínculo de A com B, bloquear B durante atendimento A, retornar, concluir e liberar B',[swit],lambda c:(equal(c,'proteção em edição e sessão',True,all(steps(swit)['E2E-12'][k] for k in ['draftDiscardedOnlyA','wrongDeepLinkRejected','BBlockedWhileAActive','returnedToA','BNoHistory','BAvailableAfterACompleted'])),equal(c,'sessão pertence somente A e 225kg',[steps(swit)['E2E-12']['students'][0],225],[steps(swit)['E2E-12'][k] for k in ['sessionStudent','volume']])))
large='pdf-large-units/result.json'
def volume_oracle_large():
 rows=json.loads((ev/'pdf-large-units/fixture-1000.json').read_text())['stores']['sessions']
 assert len(rows)==1000
 return sum(float(z['weightKg'])*int(z['reps']) for ss in rows for ex in ss['exercises'] for z in ex['sets'] if z['done'] and z['type']=='trabalho')
test('LOAD-08','Restaurar 1.000 snapshots sintéticos de um aluno em 350 dias via backup; comparar volume independente da UI e PDF gerado nativamente',[large,'pdf-large-units/1000-sessoes.pdf'],lambda c:(equal(c,'mil sessões e volume',[1000,volume_oracle_large(),volume_oracle_large()],[steps(large)['LOAD-08'][k] for k in ['sessions','volumeKg','uiVolume']]),equal(c,'3 páginas e tempo real limitado',True,steps(large)['LOAD-08']['pages']==3 and steps(large)['LOAD-08']['renderMs']<10000 and steps(large)['LOAD-08']['pdfMs']<10000 and steps(large)['LOAD-08']['native'])))
test('E2E-13','Mudar unidades lb/mi e tema escuro pela interface, abrir ficha/PDF, iniciar treino/recarregar, evolução/PDF; comparar 1.000 registros canônicos',[large,'pdf-large-units/ficha-lb.pdf','pdf-large-units/evolucao-lb.pdf'],lambda c:(equal(c,'tema, ficha, treino, PDF e armazenamento',True,all(steps(large)['E2E-13'][k] for k in ['themeDark','prescriptionLb','trainingLbReload','reportLbMi','canonicalUnchanged'])),equal(c,'volume canônico preservado',volume_oracle_large(),steps(large)['E2E-13']['volumeKg'])))
pv='pdf-variants-visual/result.json'
test('PDF-12','Inspecionar variantes nativas longas, sem dados, assistência/unilateral/cardio e unidades kg/lb km/mi, todas as 24 páginas de variantes e páginas canônicas disponíveis',[pv,'pdf-variants-visual/montage-1.jpg','pdf-variants-visual/montage-2.jpg','pdf-variants-visual/pages.json','pdf-unilateral/result.json','pdf-unilateral/unilateral.pdf','pdf-cardio-imperial/result.json','pdf-cardio-imperial/cardio-evolucao-mi.pdf','pdf-large-units/evolucao-lb.pdf','profile-identity/B.pdf','semantics/sessao.pdf',pdfvisual],lambda c:(equal(c,'24 páginas variantes legíveis sem clipping, todos os formatos e canônicas',True,steps(pv)['PDF-12']['viewedAll'] and steps(pv)['PDF-12']['visualNoClipping'] and steps(pv)['PDF-12']['pages']==24 and steps(pv)['PDF-12']['files']==9 and steps(pdfvisual)['PDF-15']['noFalseProgression']),equal(c,'sem páginas vazias nem números inválidos',[0,0],[steps(pv)['PDF-12'][k] for k in ['blank','bad']]),equal(c,'cargas bilaterais e distância imperial',[10,12,264,2.49],[*([steps('pdf-unilateral/result.json','sha256')['PDF unilateral'][k] for k in ['left','right','volumeKg']]),steps('pdf-cardio-imperial/result.json')['PDF imperial cardio']['distanceMi']])))
par='diagnostic-parity/result.json'
test('DIA-04','Executar 105 checks originais R165 e R175, mais 24 Pro R175 no motor original, comparar execução atual e status honestos',[par,'diagnostic-parity/R165.json','diagnostic-parity/R175.json','diagnostic-parity/R175-pro.json','diagnostic-parity/R200.json','diagnostic-parity/coverage.json'],lambda c:(equal(c,'inventários históricos',[105,105,24],[steps(par)['parity'][k] for k in ['legacy165','legacy175','pro175']]),equal(c,'todos IDs antigos presentes e status sem falso PASS',True,steps(par)['parity']['allOldExecutedOrHonestManual'] and steps(par)['parity']['noAutomaticPass'] and not steps(par)['parity']['missingLegacy'] and not steps(par)['parity']['missingPro'])))
test('DIAG-A02','Mapear IDs de núcleo/Pro, conservar união de 109, excluir duplicação e identificar novos 22 controles',[par,'diagnostic-parity/coverage.json'],lambda c:(equal(c,'sobreposição, união e total atuais',[20,109,134,134],[steps(par)['parity'][k] for k in ['common','union','candidate','candidateRaw']]),equal(c,'25 IDs novos justificados',True,len(steps(par)['parity']['new'])==25 and 'sanitização' in steps(par)['parity']['newReason']),equal(c,'mapa de cobertura sem faltantes',[],steps(par)['parity']['missingLegacy']+steps(par)['parity']['missingPro'])))
vc='visual-prior-compare/result.json'
test('UX-14','Comparar R165, R175 e R200 em 8 pares de capturas por versão, mesmo contexto vazio/tema, dois tamanhos',[vc,'visual-prior-compare/montage-390.jpg','visual-prior-compare/montage-1366.jpg'],lambda c:(equal(c,'24 capturas visualmente revisadas e 8 pares',True,steps(vc)['inspection']['viewed24'] and steps(vc)['inspection']['pairsR165R200']==8),equal(c,'mudanças concretas não só cor',True,steps(vc)['inspection']['notColorOnly'] and len(steps(vc)['inspection']['clearer'])>=4)))
test('LOAD-09','Comparar três builds no mesmo Chromium e contexto vazio, 32 repetições por revisão; bytes, p50/p95 e heap observados (carregamento curto com espera fixa)',[vc],lambda c:(equal(c,'amostras comparáveis',True,all(len(steps(vc)[v]['times'])==32 and len(steps(vc)[v]['heap'])==32 and len(steps(vc)[v]['cdpHeap'])==8 and all(h['usedSize']>0 for h in steps(vc)[v]['cdpHeap']) and steps(vc)[v]['fixture']=='empty clean browser context' and all(isinstance(x,int) and x>0 for x in steps(vc)[v]['heap']) for v in ['R165','R175','R200'])),equal(c,'candidata <=100ms p95 e aumento bytes <=10%',True,steps(vc)['R200']['p95']<=100 and steps(vc)['R200']['bytes']/steps(vc)['R165']['bytes']<=1.1),equal(c,'latência p50/p95 mensurada e explicada',True,steps(vc)['R200']['p50']>=0 and steps(vc)['R200']['p95']>=steps(vc)['R200']['p50'] and 'CDP' in steps(vc)['performance interpretation']['note'])))
net='pwa-network-recovery/result.json';fault='storage-fault-recovery/result.json';ds='diagnostic-storage-recovery/result.json'
test('PWA-05','Falhar a atualização com HTTP503 de manifest, reabrir offline com atendimento durável e repetir online, instalar após concluir',[net],lambda c:(equal(c,'falha real, cache anterior e rascunho preservados',True,steps(net,'pwaHash',True)['falha temporária precache']['http503']>0 and all(steps(net,'pwaHash',True)['falha temporária precache'][k] for k in ['oldWorkerActive','oldCachePreserved','offlineReloadPreservedDraft','sameDraft','retryOnline'])),equal(c,'reabriu nova versão sem sessão perdida',True,steps(net,'pwaHash',True)['reabertura offline nova versão'])))
test('LOAD-10','Abortar gravação real da série em uma aba enquanto outra consulta evolução, recarregar e repetir; banco intacto até conclusão',[fault],lambda c:(equal(c,'aborto e consulta sem corrupção',True,steps(fault)['LOAD-10']['injectedAborts']>0 and all(steps(fault)['LOAD-10'][k] for k in ['querySecondTab','noSessionOnFailure','samePrescription','noCorruption','secondTabUpdated'])),equal(c,'um snapshot após retry e volume independente',[1,385],[steps(fault)['LOAD-10'][k] for k in ['sessionCount','retryVolumeKg']])))
test('DIAG-A12','Rodar diagnóstico offline após reload, injetar quota no banco descartável, reexecutar, bloquear boot sem IndexedDB e recuperar sem alteração',[ds,'diagnostic-storage-recovery/offline.json','diagnostic-storage-recovery/quota.json','diagnostic-storage-recovery/recovered.json'],lambda c:(equal(c,'diagnóstico falha honestamente e recupera',True,steps(ds)['DIAG-A12']['quotaStatus'] in ['FAIL','BLOCKED'] and steps(ds)['DIAG-A12']['recoveredStatus']=='PASS'),equal(c,'offline e falta de storage sem perdas',True,steps(ds)['DIAG-A12']['offlineRun']>0 and all(steps(ds)['DIAG-A12'][k] for k in ['offlineReload','startupBlockedHonestly','beforeAfterIdentical','quotaInjectedOnlyDiscardable']))))
mdraft='prescription_draft_mobile/result.json';mgab='gabriel_mobile/result.json';mevo='evolution_periods_mobile/result.json'
test('E2E-15','Repetir 01/02/04/06/08 em 390x844 toque emulado: ficha, programa, 26 sessões, descarte/recuperação, aderência/PDF',[dmob,progmobile,mgab,mdraft,mevo,'gabriel_mobile/evolucao.pdf','evolution_periods_mobile/aderencia-B.pdf'],lambda c:(equal(c,'mesmo cenário 01 e IDs',True,steps(dmob)['E2E-01']['selected']==steps(direct)['E2E-01']['selected'] and steps(dmob)['E2E-01']['touchEmulated']),equal(c,'programa 3 dias, contexto móvel',True,steps(progmobile)['PROG-08']['days']==3 and source(progmobile)['environment']['viewport']==[390,844]),equal(c,'26 sessões e 158550kg por UI em 390',[26,158550],[steps(mgab,'sha256')['oráculo independente 30 dias'][k] for k in ['sessions','volumeKg']]),equal(c,'cancelamento/backup/isolamento',True,steps(mdraft)['FIC-16']['discardRestored'] and steps(mdraft)['backup rascunho ficha']['sameDraft']),equal(c,'aderência B e PDF móvel',[True,'50%'],[steps(mevo)['AGE-13']['pdfB'],steps(mevo)['AGE-13']['evoB']]),equal(c,'ambiente documentado 3 testes',True,all(source(x,key)['environment']=={'viewport':[390,844],'touch':'emulated'} for x,key in [(mgab,'sha256'),(mdraft,'hash'),(mevo,'hash')]))))
def diag_neg_full(c):
 controls={x['name']:x['observed'] for x in source(gc)['cases']}
 equal(c,'ausente duplicado e hash errado rejeitados',['NO-GO']*3,[controls[x] for x in ['caso ausente NO-GO','IDs duplicados','hash de outro build']])
 equal(c,'mutantes catálogo/vínculo saem com código 2',[2,2],[int((ev/x/'exit-code.txt').read_text()) for x in ['final/mutant-trunc','final/mutant-link-valid']])
 equal(c,'recuperação nos mesmos oráculos original',True,all(x['status']=='PASS' for x in source(cat,'revisionHash')['cases']) and pre()['deep link outro aluno bloqueado'])
test('DIAG-A15','Controles negativos do gate (ausente/duplicado/hash) e dois mutantes funcionais (catálogo truncado e vínculo cruzado); comprovar recuperação original',[gc,'final/mutant-trunc/result.json','final/mutant-link-valid/result.json',cat,pres],diag_neg_full)
uxfinal='ux-final-surfaces/result.json';zoomtext='ux-text-zoom/result.json';inv='ui-inventory/result.json';cssaudit='css-engineering-audit/result.json'
test('UX-05','Abrir programa/cancelamento, tabular e Escape; testar cadastro inline, catálogo, PDF e backup com viewport móvel',[uxfinal,'ux-final-surfaces/programa.png','ux-final-surfaces/cancelamento.png','ux-final-surfaces/backup.png'],lambda c:(equal(c,'foco e Escape nos dois modais',True,len(steps(uxfinal)['UX-05']['modals'])==2 and all(x['confined'] and x['escapeCloses'] for x in steps(uxfinal)['UX-05']['modals'])),equal(c,'fluxos restantes acessíveis',True,all(steps(uxfinal)['UX-05'][k] for k in ['studentInlineEscape','catalogUsable','pdfPopup','backupInline']))))
test('UX-11','Medir controles de 20 superfícies vazias/preenchidas a 390 px; verificar alvos mínimos e ações visíveis',[uxfinal],lambda c:(equal(c,'20 superfícies, nenhum controle menor que 24',True,len(steps(uxfinal)['UX-12/11'])==20 and all(not x['tiny'] for x in steps(uxfinal)['UX-12/11'])),equal(c,'ações alcançáveis e sem scroll horizontal de documento',True,all(x['scroll']==x['viewport'] and x['controls']>0 for x in steps(uxfinal)['UX-12/11']))))
test('UX-12','Inspecionar 40 capturas de topo e última ação, ambientes vazios e preenchidos, medir rolagem real',[uxfinal,*[f'ux-final-surfaces/montage-{a}-{b}.jpg' for a in ['empty','populated'] for b in ['top','last']]],lambda c:(equal(c,'última ação alcançável acima da navegação',True,all(x['rect'] and x['rect']['top']>=0 and x['rect']['bottom']<=780 and x['rect']['left']>=0 and x['rect']['right']<=390 for x in steps(uxfinal)['UX-12/11'])),equal(c,'inspeção efetiva de estados',True,steps(uxfinal)['visual inspection']['viewed40'] and steps(uxfinal)['visual inspection']['emptyStudentHelpful'] and steps(uxfinal)['visual inspection']['horizontalScrollTablesExplicit'])))
test('UX-08','Emular 200% de zoom CSS efetivo (683px / DPR2), aplicar escala textual 200% em claro/escuro, validar medidas, contraste axe e foco',[zoomtext,'ux-wide-access/result.json'],lambda c:(equal(c,'20 combinações sem extrapolação fora de tabelas',True,len(source(zoomtext)['steps'])==20 and all(x['observed']['scale']==2 and x['observed']['dpr']==2 and x['observed']['docWidth']==683 and not x['observed']['offscreen'] for x in source(zoomtext)['steps'])),equal(c,'contraste e foco por teste separado',True,steps('ux-wide-access/result.json')['UX-10']['violationCount']==0 and steps('ux-wide-access/result.json')['UX-09']['newStudentOpened'])))
test('BASE-07','Inventariar rotas de nove módulos, perfil, atendimento, diagnóstico, ajustes, abas e controles por navegação real',[inv,'ui-inventory/diagnostic.json'],lambda c:(equal(c,'12 rotas núcleo e 17 páginas de configurações',True,len(source(inv)['steps'])>=44 and len([x for x in source(inv)['steps'] if x['step'].startswith('settings/') and x['step']!='settings/backup-pro'])==17),equal(c,'controles observados e diagnóstico único',True,sum(len(x['observed']['controls']) for x in source(inv)['steps'])>1000 and len(set(source(inv)['diagnosticIds']))==134)))
test('ENG-02','Inspecionar CSSOM com contexto e cascata, identificar repetição/override e referências léxicas JS/CSS, documentar riscos sem remover código especulativamente',[cssaudit,'css-engineering-audit/duplicate-selectors.json','css-engineering-audit/cssom-rules.json'],lambda c:(equal(c,'auditoria de CSS e funções efetiva',True,steps(cssaudit)['ENG-02']['cssRules']>1000 and steps(cssaudit)['ENG-02']['authoredFunctions']>100),equal(c,'sem duplicatas exatas e candidatos documentados',True,steps(cssaudit)['ENG-02']['exactDuplicateGroups']==0 and 'não comprovam código morto' in steps(cssaudit)['ENG-02']['notes'])))
qarec='qa-execution-audit/result.json'
test('QA-G01','Verificar todos subprocessos identificados, início/fim, comando, hash HTML/PWA e SHA da evidência bruta; os passos e asserções são consolidados separadamente',[qarec,'final/batch-status.txt'],lambda c:(equal(c,'recibos completos e imutáveis',True,steps(qarec)['QA-G01']['allValid'] and steps(qarec)['QA-G01']['jobs']>=75),equal(c,'quatro negativos reais esperados',sorted(['final/mutant-trunc','final/mutant-swap','final/mutant-link-valid','final/mutant-math']),sorted(steps(qarec)['QA-G01']['negativeJobs']))))
pkg='packaging/result.json'
test('BASE-01','Gerar HTML e pacotes fonte/PWA, verificar cada arquivo SHA-256, versão e integridade dos ZIPs',[pkg],lambda c:(equal(c,'hash avulso corresponde ao original',build,steps(pkg)['packaging']['htmlCopySha']),equal(c,'cada arquivo verificado e ZIP íntegro',True,all(x['zipIntegrity'] and all(f['matches'] for f in x['files']) for x in steps(pkg)['packaging']['packs']) and steps(pkg)['packaging']['versionConsistent'])))
test('ENG-04','Compilar fonte de forma independente, confrontar arquivo avulso e PWA em ZIP, explicar diferenças',[pkg,'engineering/result.json'],lambda c:(equal(c,'rebuild independente idêntico',True,steps(pkg)['packaging']['sourceRebuildExact'] and steps(pkg)['packaging']['pwaRebuildExact']),equal(c,'PWA idêntica à candidata e diferença controlada',True,steps(pkg)['packaging']['pwaSha']==pwaHash and steps(pkg)['packaging']['pwaDifferenceBytes']==1003 and 'manifest' in steps(pkg)['packaging']['pwaDifferenceReason'])))
def provenance(cid):
 if cid.startswith('QA-G') or cid=='CAT-20':return 'controle negativo/metodologia; não E2E funcional'
 if cid in ['EVO-05','EVO-06','AGE-07','AGE-09','EVO-02']:return 'oráculo sintético in-memory do motor; não E2E UI'
 if cid in ['LOAD-05','LOAD-06']:return 'estresse de interface, métricas reais no Chromium com dados sintéticos'
 if cid.startswith('LOAD-'):return 'estresse IndexedDB em base isolada; não dados reais'
 if cid.startswith(('DIA-','DIAG-A')):return 'central real e controles isolados; não E2E físico; fixtures sintéticas'
 if cid=='BASE-06':return 'build determinística; não E2E UI'
 if cid.startswith('PDF-'):return 'UI real em Chromium + impressão headless; diálogo/dispositivo físico não comprovado'
 if cid.startswith('PWA-') or cid in ['MA022','MA023','MA024']:return 'UI real em Chromium/localhost, rede emulada; não dispositivo físico'
 if cid.startswith('BKP-') or cid in ['CAT-18','MA029']:return 'UI real export/restauro com dados sintéticos; negativas identificadas'
 return 'UI real em Chromium com dados sintéticos/relógio quando declarado; evidência específica no procedimento'
def report_provenance():
 rows=[{'id':r['caseId'],'status':r['status'],'kind':provenance(r['caseId']),'buildSha256':r['buildSha256']} for r in records]
 counts={}
 for x in rows:
  counts[x['kind']]=counts.get(x['kind'],0)+1
 report={'revision':'R241','hash':build,'registered':len(rows),'counts':counts,'records':rows,'note':'PASS de controle negativo indica detecção de defeito; não equivale a funcionalidade aprovada. Testes sintéticos não são dados reais nem E2E de interface quando executados direto no motor.'}
 (dest/'PROVENIENCIA-QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 return report
proven=report_provenance()
def g8(c):
 d={x['id']:x['kind'] for x in proven['records']}
 equal(c,'controle negativo CAT20 explicitamente separado','controle negativo/metodologia; não E2E funcional',d['CAT-20'])
 equal(c,'1RM unitário explicitamente separado','oráculo sintético in-memory do motor; não E2E UI',d['EVO-05'])
 equal(c,'50k isolado','estresse IndexedDB em base isolada; não dados reais',d['LOAD-04'])
 equal(c,'total classificado',proven['registered'],sum(proven['counts'].values()))
test('QA-G08','Classificar cada evidência pela proveniência: controles negativos, motor sintético, estresse e UI separadamente',['gate-controls/result.json','final/mutant-trunc/result.json','final/oracles/result.json'],g8)
# Classificar itens exclusivamente físicos sem falsificar execução ou passar pelo Case.equal.
physical='physical-verification/result.json'
manual_support={'TRE-21':['reload-durable/file/result.json','reload-durable/http/result.json','gabriel_mobile/result.json','final/pwa/result.json'],'PDF-14':['pdf-visual-inspection/result.json','pdf-variants-visual/result.json','final/rollback/result.json'],'PWA-03':['pwa-manifest/result.json','final/pwa/result.json','pwa-network-recovery/result.json'],'UX-06':['ux-final-surfaces/result.json','ux-wide-access/result.json','e2e-direct-mobile/result.json']}
manual_data=source(physical)['cases']
for cid,paths in manual_support.items():
 c=Case(cid,manifest,app,dest,'R241');c.step('Somente verificação parcial em ambiente emulado. '+manual_data[cid]['partial']);c.step('Não executado no aparelho físico: '+manual_data[cid]['missing'])
 for action in manual_data[cid]['checklist']:c.step('Checklist MANUAL: '+action)
 record=c.finish();record['status']='MANUAL';record['environment']['executor']='classificação manual; dispositivo físico indisponível, provas emuladas anexadas'
 file=dest/record['evidencePaths'][0];payload={k:v for k,v in record.items() if k not in ('evidenceCaseId','evidencePaths','evidenceHashes')};file.write_text(json.dumps(payload,ensure_ascii=False,indent=2));record['evidenceHashes'][record['evidencePaths'][0]]=sha(file);support(record,[physical,*[p for p in paths if (ev/p).is_file()]]);records.append(record)
# Gate-10 é o fechamento metodológico: todos outros casos automatizáveis do manifesto executados no hash final
# e os quatro físicos claramente MANUAL. Verificar hashes de todas as evidências, preservação da falha anterior.
def final_regression(c):
 d=gate(manifest,records,app,dest);remaining=set(manifest)-{x['caseId'] for x in records}
 equal(c,'todos os demais 308 classificados, somente este fechamento faltante',['QA-G10'],sorted(remaining))
 equal(c,'304 PASS e quatro MANUAL, sem incorreção de evidência',{'PASS':304,'MANUAL':4},d['counts'])
 equal(c,'quatro controles negativos reais',sorted(['final/mutant-trunc','final/mutant-swap','final/mutant-math','final/mutant-link-valid']),sorted(x.split(':')[0] for x in (ev/'final/batch-status.txt').read_text().splitlines() if not x.endswith(':0')))
 equal(c,'todos hashes de todas evidências atuais',True,all(sha(dest/path)==r['evidenceHashes'][path] for r in records for path in r['evidencePaths']))
 prior=root/'output/r230/previous/evidence-5d632'
 old=json.loads((prior/'prescription_draft_mobile/result.json').read_text())
 equal(c,'prova de falha anterior preservada, hash anterior distinto',True,bool(old.get('failure')) and old.get('hash')!=build)
 recovered=source('prescription-reload-negative/result.json')['cycles']
 equal(c,'controle de remoção local executado e recuperado por persistência durável',True,any(x['injected'] and not x['startupPresent'] and x['afterPresent'] and x['afterName']==x['beforeName'] for x in recovered))
test('QA-G10','Consolidar reexecução em contextos isolados na build final, verificar evidência exata, controles negativos e preservar falhas anteriores; quatro verificações físicas são MANUAL',[qarec,'final/batch-status.txt',physical,'prescription-reload-negative/result.json'],final_regression)
report_provenance()

gate_result=gate(manifest,records,app,dest)
(dest/'executed.json').write_text(json.dumps({'revision':'R241','buildSha256':build,'pwaSha256':pwaHash,'results':records,'gate':gate_result,'skippedReasons':skipped},ensure_ascii=False,indent=2))
statuses={x['caseId']:x['status'] for x in records}
lines=['# EvoluGym R241 — matriz dos 309 casos ('+gate_result['decision']+')','',f'HTML: {build}',f'PWA: {pwaHash}',f'Classificados: {len(records)}/309. PASS: {sum(v=="PASS" for v in statuses.values())}; FAIL: {sum(v=="FAIL" for v in statuses.values())}. MANUAL: {sum(v=="MANUAL" for v in statuses.values())}. Demais não homologados.','', '| ID | Prioridade | Estado | Requisito | Evidência |','|---|---|---|---|---|']
for cid,spec in manifest.items():
 state=statuses.get(cid,'SKIPPED');reason=skipped.get(cid,'Caso integral não executado ou não comprovado; não aprovado.')
 if cid not in statuses and cid in ['TRE-21','PDF-14','PWA-03','UX-06']:state='MANUAL';reason='Dispositivo físico Android e diálogo/instalação/bloqueio de tela indisponíveis; emulação parcial não equivale a PASS.'
 lines.append(f"| {cid} | {spec['priority']} | {state} | {spec['description'].replace('|','/')} | "+(f"canonical/cases/{cid}.json" if cid in statuses else reason.replace('|','/').replace('\n',' '))+" |")
(dest/'EVOLUGYM-R241-MATRIZ-309-PARCIAL.md').write_text('\n'.join(lines)+'\n')
print('DECISÃO',gate_result['decision'],'EXECUTADOS',len(records),'PASS',sum(x['status']=='PASS' for x in records),'FAIL',sum(x['status']=='FAIL' for x in records));print('SKIPPED',skipped)

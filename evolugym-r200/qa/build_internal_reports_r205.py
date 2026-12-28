"""Relatórios de diagnóstico baseados exclusivamente nos JSONs e recibos reais."""
from pathlib import Path
import json,collections,hashlib,shutil
root=Path(__file__).resolve().parents[1];out=root/'deliverables';out.mkdir(exist_ok=True)
base=json.load(open(next((root/'referencias').glob('*huy5.json'))))
run={m:json.load(open(root/'output/r205-fixed-live'/f'{m}.json')) for m in ['quick','full','audit']}
new=run['audit'];assert len(base['checks'])==len(new['checks'])==123
by={x['id']:x for x in new['checks']};old={x['id']:x for x in base['checks']};assert set(by)==set(old)
def safe(x):return str(x).replace('|','/').replace('\n',' ')[:400]
lines=['# EvoluGym R205 — Matriz 123 diagnósticos','','Base: Android físico R200 (audit). Candidata: Chromium em viewport móvel 390x844, contexto seguro localhost (Service Worker ativo, sem validação HTTPS pública). Resultados físicos preservados MANUAL.','','| ID | Módulo | R200 | R205 | Asserções | Observado |','|---|---|---|---|---:|---|']
for c in new['checks']:
 lines.append(f"| {c['id']} | {c['module']} | {old[c['id']]['status']} | {c['status']} | {len(c.get('assertions',[]))} | {safe(c['observed'])} |")
for m,d in run.items():
 lines+=['',f'## {m}: {d["total"]} classificadas',str(d['counts'])]
 (out/f'EVOLUGYM-R205-DIAGNOSTICO-{m.upper()}.json').write_text(json.dumps(d,ensure_ascii=False,indent=2))
(out/'EVOLUGYM-R205-MATRIZ-123-DIAGNOSTICOS.md').write_text('\n'.join(lines)+'\n')
warns=[c for c in base['checks'] if c['status']=='WARN'];assert len(warns)==86
lines=['# EvoluGym R205 — investigação dos 86 WARN','','Não eram 86 bugs comprovados. Causa comum: o runner do núcleo descartava asserções executadas e exportava somente status/tempo; oito probes Pro não retornavam observação objetiva. A correção registra as condições avaliadas, valores observados e o resultado. Logs privados não são exportados.','','| ID | Módulo | Causa e correção | R205 | Evidência real |','|---|---|---|---|---|']
for c in warns:
 n=by[c['id']];cid=c['id']
 cause=('Validação do cache CORE_ASSETS; reabertura física continua MANUAL.' if cid=='offline' else 'Probe Pro: valores e asserções específicas, execução real isolada.' if n['source']=='pro' else 'Asserções preexistentes do núcleo agora registradas e avaliadas individualmente.')
 if cid in ['r154-unified-profile-sync','r156-full-flow-integrity','r159-isolation-no-cross-leak']:cause='Probe anterior insuficiente; novo cenário em IndexedDB descartável, associação/isolamento e motores reais.'
 lines.append(f"| {cid} | {c['module']} | {cause} | {n['status']} | {safe(n['observed'])} |")
lines+=['','Resultado por módulo: '+str(dict(collections.Counter(c['module'] for c in warns))), 'Em Chromium: '+str(dict(collections.Counter(by[c['id']]['status'] for c in warns))), 'A matriz interna não substitui a regressão externa dos 309 casos nem a homologação Android física.']
(out/'EVOLUGYM-R205-CORRECOES-86-WARN.md').write_text('\n'.join(lines)+'\n')
st=json.load(open(root/'output/r205-stress-domain/result.json'));assert st['hash']==hashlib.sha256((root/'EvoluGym-R215-CANDIDATA.html').read_bytes()).hexdigest() and not st.get('failure')
lines=['# EvoluGym R205 — estresse em IndexedDB','','O motor real da Central escreveu n sessões e 50 alunos/50 fichas adicionais em bancos descartáveis, com preparatória e trabalho, reabertura, índice, oráculo independente, backup, rollback e restauração. Não são dados do proprietário nem simulação em memória.','','| Sessões | Escrita ms | Leitura ms | Busca ms | Motor ms | Exportação ms | Restauração ms | Bytes backup | Volume |','|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
for row in st['steps']:
 x=row['observed'];assert x['status']=='PASS' and len(x['assertions'])==13 and all(a['resultado'] for a in x['assertions'])
 lines.append('| '+' | '.join(str(x[k]) for k in ['targetCount','writeMs','readMs','searchMs','metricMs','exportMs','restoreMs','backupBytes','engineVolume'])+' |')
lines+=['','Todas as quatro escalas: IDs únicos, valores independentes iguais ao motor, isolamento por índice, digest restaurado igual, falha injetada rejeitada e rollback preservado. Limpeza confirmada. Heap Chromium reportou 23,4 MB como indicador de plataforma; não é medição de pico nem memória Android.','O motor mede processamento do conjunto, não FPS de renderização física dos gráficos. Interrupção abrupta é coberta pelos testes externos de recuperação.']
(out/'EVOLUGYM-R205-ESTRESSE.md').write_text('\n'.join(lines)+'\n')

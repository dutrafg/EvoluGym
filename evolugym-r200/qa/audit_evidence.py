"""Gate conservador de evidências. Não é executor dos 309 casos nem certifica UI."""
import argparse, collections, hashlib, json, sys
from pathlib import Path
def audit(manifest, payload, root, candidate):
    expected=set(manifest['expectedCaseIds']); records=payload.get('results',[])
    ids=collections.Counter(x.get('caseId') for x in records); issues=[]; by_id=collections.defaultdict(list)
    if len(expected)!=309 or len(manifest['expectedCaseIds'])!=309: issues.append('Manifesto incorreto')
    if set(ids)!=expected: issues.append(f'IDs ausentes={len(expected-set(ids))}, desconhecidos={len(set(ids)-expected)}')
    if any(n!=1 for n in ids.values()): issues.append('IDs duplicados')
    build=hashlib.sha256(candidate.read_bytes()).hexdigest()
    root=root.resolve()
    for r in records:
        cid=r.get('caseId','?')
        if r.get('buildSha256')!=build: by_id[cid].append('hash do candidato divergente')
        if r.get('status')=='PASS':
            obs=r.get('observed')
            if not obs or (isinstance(obs,str) and obs.strip().lower() in {'pass','ok','true','aprovado'}): by_id[cid].append('observação genérica')
            if r.get('evidenceCaseId')!=cid: by_id[cid].append('proveniência individual ausente')
            paths=r.get('evidencePaths',[])
            if not paths: by_id[cid].append('sem evidência')
            for name in paths:
                path=(root/name).resolve()
                if Path(name).is_absolute() or not path.is_relative_to(root) or not path.is_file():
                    by_id[cid].append('caminho de evidência inválido'); continue
                if hashlib.sha256(path.read_bytes()).hexdigest()!=r.get('evidenceHashes',{}).get(name):
                    by_id[cid].append('hash de evidência divergente')
        elif r.get('status') not in {'MANUAL','N/A'}:
            by_id[cid].append('status não aprovado')
    # Um log compartilhado pode ser útil, mas não transforma uma única observação em 30 testes.
    group=collections.defaultdict(list)
    for r in records:
        if r.get('status')=='PASS':
            group[(str(r.get('observed')),tuple(r.get('evidencePaths',[])))].append(r.get('caseId'))
    for cids in group.values():
        if len(cids)>1:
            for cid in cids: by_id[cid].append('observação e evidência idênticas a outros IDs; exigir comprovação particular')
    for p in root.rglob('stage1_core_e2e_pdf.json'):
        d=json.loads(p.read_text())
        bad=[k for k,v in d.get('routeChecks',{}).items() if 'Não foi possível abrir a tela' in v.get('heading','')]
        if bad: issues.append('Telas de erro registradas: '+', '.join(bad))
        if d.get('consoleErrors') or d.get('pageErrors'): issues.append('Exceções registradas no log de interface')
    return {'decision':'NO-GO' if issues or by_id else 'REVISÃO_MANUAL_NECESSÁRIA','issues':issues,'invalidOrUnproven':dict(by_id),'planned':len(expected),'registered':len(records),'note':'Gate adicional exige revisão dos testes reais, não atribui GO automático.'}
def main():
    a=argparse.ArgumentParser();a.add_argument('--manifest',required=True);a.add_argument('--results',required=True);a.add_argument('--root',required=True);a.add_argument('--candidate',required=True);a.add_argument('--out',required=True);x=a.parse_args()
    out=audit(json.loads(Path(x.manifest).read_text()),json.loads(Path(x.results).read_text()),Path(x.root),Path(x.candidate))
    Path(x.out).write_text(json.dumps(out,ensure_ascii=False,indent=2));print(out['decision'],len(out['invalidOrUnproven']),out['issues'])
    return 2
if __name__=='__main__':sys.exit(main())

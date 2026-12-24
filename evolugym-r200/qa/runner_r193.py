"""Runner conservador e artefatos verificáveis; não confunde cobertura com aprovação."""
from pathlib import Path
from collections import Counter
from datetime import datetime, timezone
import hashlib, json, time, platform, math

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

class Case:
    def __init__(self,cid,manifest,build,root,revision='R191'):
        self.spec=manifest[cid]; self.cid=cid; self.build=Path(build).resolve()
        self.root=Path(root).resolve(); self.revision=revision
        self.assertions=[]; self.steps=[]; self.started=datetime.now(timezone.utc).isoformat(); self.start=time.monotonic()
    def step(self,description):
        self.steps.append(description)
    def equal(self,label,expected,observed):
        if expected is None or observed is None or (isinstance(expected,str) and not expected.strip()): passed=False
        else: passed=expected==observed
        self.assertions.append({'description':label,'expected':expected,'observed':observed,'passed':passed})
        return passed
    def finish(self,error=None):
        # Registro incompleto e valor nulo nunca se transformam em aprovação.
        if error is not None:
            self.status='FAIL'
        elif not self.steps or not all(isinstance(x,str) and x.strip() for x in self.steps) or not self.assertions:
            self.status='BLOCKED'
        else: self.status='PASS' if all(a['passed'] for a in self.assertions) else 'FAIL'
        payload={'caseId':self.cid,'revision':self.revision,'environment':{'platform':platform.platform(),'python':platform.python_version(),'executor':'consolidação de evidências; ambiente do caso original identificado no procedimento e arquivos de suporte'},'buildSha256':sha(self.build),'expected':self.spec['expected'],'procedure':self.steps,'assertions':self.assertions,'error':error,'status':self.status,'startedAt':self.started,'endedAt':datetime.now(timezone.utc).isoformat(),'durationMs':round((time.monotonic()-self.start)*1000,3)}
        rel=f'cases/{self.cid}.json'; dest=self.root/rel; dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_text(json.dumps(payload,ensure_ascii=False,indent=2))
        return {**payload,'evidenceCaseId':self.cid,'evidencePaths':[rel],'evidenceHashes':{rel:sha(dest)}}

def gate(manifest,records,build,root):
    """A validação estrutural é mínima; o executor humano ainda deve revisar o significado."""
    root=Path(root).resolve(); expected=set(manifest); issues=[]; hashes=Counter(); seen=Counter(r.get('caseId') for r in records)
    missing=expected-set(seen); extra=set(seen)-expected
    if missing: issues.append({'missing':sorted(missing)})
    if extra: issues.append({'unknown':sorted(extra)})
    if any(v!=1 for v in seen.values()): issues.append({'duplicate':[k for k,v in seen.items() if v!=1]})
    counts=Counter()
    fields=['caseId','revision','environment','buildSha256','expected','procedure','assertions','error','status','startedAt','endedAt','durationMs']
    for r in records:
        cid=r.get('caseId'); valid=cid in expected and seen[cid]==1 and r.get('buildSha256')==sha(build)
        stat=r.get('status','BLOCKED')
        if stat=='PASS':
            a=r.get('assertions',[]); valid=valid and bool(r.get('procedure')) and all(isinstance(x,str) and x.strip() for x in r['procedure']) and bool(r.get('environment')) and bool(r.get('revision')) and bool(a) and all(x.get('expected') is not None and not (isinstance(x.get('expected'),str) and not x['expected'].strip()) and x.get('observed')==x.get('expected') and x.get('passed') is True and x.get('description') for x in a)
            try:
                timing_ok = datetime.fromisoformat(r['startedAt']) <= datetime.fromisoformat(r['endedAt']) and math.isfinite(r['durationMs']) and r['durationMs'] >= 0
            except (ValueError, KeyError, TypeError): timing_ok=False
            valid=valid and timing_ok and r.get('error') is None and r.get('expected')==manifest[cid]['expected'] and r.get('evidenceCaseId')==cid
            signature=json.dumps([(x.get('description'),x.get('expected'),x.get('observed')) for x in a],sort_keys=True,ensure_ascii=False)
            hashes[signature]+=1
            try:
                path=root/r['evidencePaths'][0]; path=path.resolve()
                valid=valid and path.is_relative_to(root) and sha(path)==r['evidenceHashes'][r['evidencePaths'][0]] and json.loads(path.read_text())=={k:r[k] for k in fields}
                for href in r.get('evidencePaths',[]):
                    p=(root/href).resolve()
                    valid=valid and p.is_relative_to(root) and not Path(href).is_absolute() and sha(p)==r['evidenceHashes'][href]

            except (KeyError, IndexError, OSError, TypeError, ValueError): valid=False
        if not valid: issues.append({'invalid':cid}); stat='BLOCKED'
        counts[stat]+=1
    if any(v>1 for v in hashes.values()): issues.append({'duplicateAssertions':sum(v for v in hashes.values() if v>1)})
    # Mesmo com 309 PASS formais, não concede GO automaticamente.
    disposition='NO-GO' if issues or counts.get('FAIL') or counts.get('BLOCKED') or counts.get('SKIPPED') or counts.get('WARN') else 'REVISÃO_INDEPENDENTE_NECESSÁRIA'
    return {'decision':disposition,'counts':dict(counts),'issues':issues,'expected':len(expected),'registered':len(records)}

def load_manifest(path):
    data=json.loads(Path(path).read_text()); result={c['caseId']:c for c in data['cases']}
    if len(result)!=309 or set(result)!=set(data['expectedCaseIds']): raise ValueError('Manifesto canônico inconsistente')
    return result

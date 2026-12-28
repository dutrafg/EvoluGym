"""Controles independentes do consolidador: nunca contam como E2E do produto."""
import argparse,tempfile,json,hashlib,subprocess,sys
from pathlib import Path
from runner_r193 import Case,gate,load_manifest,sha
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
manifest=load_manifest(Path(__file__).parent/'EVOLUGYM-MANIFESTO-309.json');spec={k:manifest[k] for k in ['BASE-01','BASE-02']}
r={'hash':sha(app),'cases':[],'scope':'Somente teste unitário/negativo do gate, sem homologar funcionalidade por simulação.'}
def verify(name,expected,observed):
 r['cases'].append({'name':name,'expected':expected,'observed':observed,'passed':expected==observed});assert expected==observed,(name,expected,observed)
with tempfile.TemporaryDirectory() as temp:
 root=Path(temp)
 def rec(cid='BASE-01',a=1,b=1,procedure='procedimento de controle do gate'):
  c=Case(cid,spec,app,root,'R200');c.step(procedure);c.equal('valor de controle '+cid,a,b);return c.finish()
 def check(rs):return gate(spec,rs,app,root)
 x=rec();y=rec('BASE-02',2,2);d=check([x])
 verify('caso ausente NO-GO','NO-GO',d['decision']);verify('lista caso ausente',['BASE-02'],next(z['missing'] for z in d['issues'] if 'missing' in z))
 verify('oráculo nulo','FAIL',rec(a=None,b=None)['status']);verify('procedimento vazio','BLOCKED',rec(procedure='')['status'])
 x=rec();y=rec('BASE-02',2,2)
 verify('IDs desconhecidos','NO-GO',check([x,{**y,'caseId':'INEXISTENTE'}])['decision'])
 verify('IDs duplicados','NO-GO',check([x,x,y])['decision'])
 verify('hash de outro build','NO-GO',check([{**x,'buildSha256':'0'*64},y])['decision'])
 verify('evidência outro caso','NO-GO',check([{**x,'evidenceCaseId':'BASE-02'},y])['decision'])
 verify('artefato inexistente','NO-GO',check([{**x,'evidencePaths':['nao-existe.json']},y])['decision'])
 xfail=rec(a=1,b=2);verify('falha assertiva','FAIL',xfail['status']);verify('falha essencial NO-GO','NO-GO',check([xfail,y])['decision'])
 verify('PASS literal falso rejeitado','NO-GO',check([{**xfail,'status':'PASS'},y])['decision'])
 x=rec();verify('100% formal ainda requer revisão','REVISÃO_INDEPENDENTE_NECESSÁRIA',check([x,y])['decision'])
 # Saída não zero de cálculo mutante comprovada pelo processo de teste real.
 mutant=out.parent/'final/mutant-math/result.json'
 if mutant.exists():
  d=json.loads(mutant.read_text());verify('mutante numérico falha',True,any(not c['passed'] for c in d['cases']))
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(len(r['cases']))

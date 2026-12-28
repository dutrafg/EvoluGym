"""Pacotes finais reproduzíveis, verifica ZIP/hash/versão/código sem publicar."""
import zipfile,json,hashlib,re,subprocess
from pathlib import Path
root=Path('.').resolve();out=root/'deliverables';out.mkdir(exist_ok=True);ev=root/'qa/evidence-r240/packaging';ev.mkdir(parents=True,exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def pack(name,files):
 files=list(set(files));dest=out/name
 with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in sorted(files):
   data=f.read_bytes();info=zipfile.ZipInfo(f.relative_to(root).as_posix(),(2026,12,24,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;z.writestr(info,data)
 with zipfile.ZipFile(dest) as z:
  assert z.testzip() is None
  matches=[{'file':f.relative_to(root).as_posix(),'sha256':sha(f),'matches':hashlib.sha256(z.read(f.relative_to(root).as_posix())).hexdigest()==sha(f)} for f in sorted(files)]
 assert all(x['matches'] for x in matches)
 return {'name':name,'sha256':sha(dest),'files':matches,'zipIntegrity':True}
html=root/'output/R240-CANDIDATA.html';pwa=root/'pwa/index.html'
src=[f for f in (root/'source').rglob('*') if f.is_file() and '__pycache__' not in f.parts]
tests=[f for f in (root/'qa').glob('*.py')]+[f for f in (root/'qa').glob('*.cjs')]+[f for f in (root/'qa').glob('*.js')]+[f for f in (root/'qa').glob('*.json')]+[root/'qa/EVOLUGYM-MANIFESTO-309.json',root/'qa/vendor/axe.min.js']
pfiles=[f for f in (root/'pwa').rglob('*') if f.is_file()]
fixtures=[f for f in (root/'qa/fixtures-r200').rglob('*') if f.is_file()]
refs=[f for f in (root/'referencias').rglob('*') if f.is_file()]
support=[root/x for x in ['EvoluGym-R200-CANDIDATA.html','EvoluGym-R191-CANDIDATA.html','EvoluGym-R216-CANDIDATA.html','CIENCIA-DO-TREINAMENTO.md','AUD216.md','CHANGELOG.md','EVOLUGYM-R230-RELATORIO-FINAL.md','LICENSE','NOTICE.md','AGENTS.md','STATE.md','HANDOFF.md','TESTS.md','TASKS.md','BUGS.md']]
shutil=__import__('shutil');shutil.copy2(html,out/'EvoluGym-R240.html')
p1=pack('EvoluGym-R240-PWA.zip',pfiles+[root/'LICENSE',root/'NOTICE.md'])
p2=pack('EvoluGym-R240-FONTE.zip',src+tests+pfiles+support+fixtures+refs+[html]+[f for f in (root/'integration').rglob('*') if f.is_file()])
# Build independent, not derived from zip by modification.
subprocess.run(['python','source/build_r240.py','-o','/tmp/eg-package-html.html','--pwa-output','/tmp/eg-package-pwa.html'],check=True)
obs={'htmlSha':sha(html),'pwaSha':sha(pwa),'htmlCopySha':sha(out/'EvoluGym-R240.html'),'sourceRebuildExact':sha(Path('/tmp/eg-package-html.html'))==sha(html),'pwaRebuildExact':sha(Path('/tmp/eg-package-pwa.html'))==sha(pwa),'versionConsistent':'0.1-R240' in html.read_text() and '0.1-R240' in pwa.read_text(),'pwaDifferenceBytes':pwa.stat().st_size-html.stat().st_size,'pwaDifferenceReason':'manifest, ícones e registro SW; mesmo núcleo reproduzido pela mesma fonte.','packs':[p1,p2]}
(ev/'result.json').write_text(json.dumps({'hash':sha(html),'pwaHash':sha(pwa),'steps':[{'step':'packaging','observed':obs}],'errors':[]},ensure_ascii=False,indent=2))
(out/'SHA256SUMS.txt').write_text(''.join(f'{sha(x)}  {x.name}\n' for x in sorted(out.iterdir()) if x.is_file() and x.name!='SHA256SUMS.txt'))
assert obs['sourceRebuildExact'] and obs['pwaRebuildExact'] and obs['versionConsistent']
print('ZIPs e hashes verificados')

"""Sintaxe JS, proveniência e build determinística; não substitui execução real."""
from html.parser import HTMLParser
from pathlib import Path
import subprocess,json,hashlib,re,sys
root=Path(__file__).resolve().parents[1];out=root/'qa/evidence-r200/engineering';out.mkdir(parents=True,exist_ok=True)
def h(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
class P(HTMLParser):
 def __init__(self):super().__init__();self.s=[];self.ins=False;self.cur=''
 def handle_starttag(self,t,a):
  if t=='script' and not dict(a).get('src') and dict(a).get('type') not in ('application/json','application/ld+json'):self.ins=True;self.cur=''
 def handle_data(self,d):
  if self.ins:self.cur+=d
 def handle_endtag(self,t):
  if t=='script' and self.ins:self.s.append(self.cur);self.ins=False
subprocess.run([sys.executable,str(root/'source/build_r215.py'),'-o','/tmp/eg-r200-rebuild.html','--pwa-output','/tmp/eg-r200-rebuild-pwa.html'],check=True,stdout=(root/'qa/evidence-r200/final/rebuild.log').open('w'))
proof=[]
for name in ['EvoluGym-R215-CANDIDATA.html','pwa/index.html']:
 p=P();p.feed((root/name).read_text());assert p.s
 for i,s in enumerate(p.s):
  f=Path(f'/tmp/eg-syntax-{i}.js');f.write_text(s);a=subprocess.run(['node','--check',str(f)],capture_output=True,text=True);proof.append({'file':name,'script':i,'returnCode':a.returncode,'stderr':a.stderr[:1000]})
a=subprocess.run(['node','--check',str(root/'pwa/sw.js')],capture_output=True,text=True);proof.append({'file':'pwa/sw.js','returnCode':a.returncode,'stderr':a.stderr[:1000]})
for f in sorted((root/'source/r180_modules').glob('*.js')):
 a=subprocess.run(['node','--check',str(f)],capture_output=True,text=True);proof.append({'file':str(f.relative_to(root)),'returnCode':a.returncode,'stderr':a.stderr[:1000]})
media=[str(x.relative_to(root)) for x in (root/'pwa').rglob('*') if x.is_file() and x.suffix.lower() in {'.webp','.gif','.mp4','.jpg','.jpeg'}]
r={'hash':h(root/'EvoluGym-R215-CANDIDATA.html'),'pwaHash':h(root/'pwa/index.html'),'steps':[{'step':'ENG-01','observed':{'syntax':proof,'allSyntaxPassed':all(x['returnCode']==0 for x in proof)}},{'step':'ENG-03','observed':{'licenseSha256':h(root/'LICENSE'),'noticeSha256':h(root/'NOTICE.md'),'baselineSHA256':h(root/'EvoluGym-R200-CANDIDATA.html'),'buildExact':h(root/'EvoluGym-R215-CANDIDATA.html')==h('/tmp/eg-r200-rebuild.html') and h(root/'pwa/index.html')==h('/tmp/eg-r200-rebuild-pwa.html'),'readmeR200':'0.1-R215' in (root/'source/README-BUILD.md').read_text(),'protectedExerciseMediaPackaged':media,'sourceOrigin':'dutrafg/EvoluGym@8c4e52c0d261547f85b7864fb0f5dbe8f3a1ed76'}}],'errors':[]}
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('syntax',len(proof),all(x['returnCode']==0 for x in proof),'protected exercise media files',media)
raise SystemExit(2 if not r['steps'][0]['observed']['allSyntaxPassed'] or not r['steps'][1]['observed']['buildExact'] else 0)

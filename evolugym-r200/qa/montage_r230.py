"""Gera montagens de evidências observadas; não atribui PASS nem inventa inspeção."""
import argparse,json,hashlib
from pathlib import Path
from PIL import Image,ImageDraw
import fitz
p=argparse.ArgumentParser();p.add_argument('--mode',choices=['ux','pdf','dashboard','performance','prior','diag','variants'],required=True);a=p.parse_args();ev=Path('qa/evidence-r200');out=Path('output/r230/visual-review');out.mkdir(parents=True,exist_ok=True)
def montage(images,folder,ncol=4,rows=3,w=360,h=520):
 folder.mkdir(parents=True,exist_ok=True);made=[]
 for start in range(0,len(images),ncol*rows):
  can=Image.new('RGB',(ncol*w,rows*h),'#ddd');d=ImageDraw.Draw(can)
  for j,(name,im) in enumerate(images[start:start+ncol*rows]):
   x=j%ncol*w;y=j//ncol*h;d.text((x+3,y+4),name[:58],fill='black');im.thumbnail((w-8,h-27));can.paste(im,(x+4,y+22))
  f=folder/f'montage-{start//(ncol*rows)+1}.jpg';can.save(f,quality=87);made.append(str(f))
 return made
def png(files,folder,**kwargs):
 return montage([(f.parent.name+'/'+f.name,Image.open(f).convert('RGB')) for f in files if f.exists()],folder,**kwargs)
if a.mode=='dashboard':
 files=[ev/d/f'light-{w}-home.png' for d in ['final/visual','populated','visual-large'] for w in (390,1366)];assert all(f.exists() for f in files);made=png(files,ev/'dashboard-visual',ncol=2,rows=3,w=660,h=480)
 (ev/'dashboard-visual/montage-1.jpg').rename(ev/'dashboard-visual/montage.jpg')
elif a.mode=='ux':
 files=sorted((ev/'ux-final-surfaces').glob('*.png'));made=png(files,out/'ux',ncol=5,rows=2,w=235,h=470)
elif a.mode=='diag':
 files=sorted((ev/'settings-diag-access').glob('*.png'));made=png(files,out/'diag',ncol=4,rows=3,w=360,h=420)
elif a.mode=='prior':
 files=sorted((ev/'visual-prior-compare').glob('*.png'));made=png(files,out/'prior',ncol=4,rows=3,w=320,h=410)
elif a.mode=='performance':
 files=sorted(Path('output/r230/performance-visual').glob('*.png'));made=png(files,out/'performance',ncol=4,rows=3,w=370,h=590)
else:
 if a.mode=='pdf':src=ev/'final/canonical/support';files=sorted(src.rglob('*.pdf'));folder=ev/'pdf-visual-inspection'
 else:
  src=ev;files=[ev/x for x in ['pdf-unilateral/unilateral.pdf','pdf-cardio-imperial/cardio-evolucao-mi.pdf','pdf-large-units/evolucao-lb.pdf','profile-identity/B.pdf','semantics/sessao.pdf','pdf-large-units/ficha-lb.pdf','pdf-large-units/1000-sessoes.pdf','e2e-direct-desktop/ficha.pdf','e2e-direct-mobile/ficha.pdf']];folder=ev/'pdf-variants-visual'
 folder.mkdir(parents=True,exist_ok=True);pages=[];images=[]
 for f in files:
  if not f.exists():continue
  with fitz.open(f) as doc:
   for i,p in enumerate(doc):
    pix=p.get_pixmap(matrix=fitz.Matrix(.65,.65),alpha=False);text=p.get_text();name=f.relative_to(src).as_posix();images.append((name+f' p{i+1}',Image.frombytes('RGB',(pix.width,pix.height),pix.samples)))
    pages.append({'file':name,'page':i+1,'pdfSha':hashlib.sha256(f.read_bytes()).hexdigest(),'chars':len(text.strip()),'badNumbers':'NaN' in text or 'Infinity' in text,'outside':sum(1 for b in p.get_text('blocks') if b[0]<0 or b[1]<0 or b[2]>p.rect.width or b[3]>p.rect.height)})
 (folder/'pages.json').write_text(json.dumps(pages,indent=2));made=montage(images,folder)
 print('Arquivos',len(files),'páginas',len(pages),'vazias',sum(x['chars']==0 for x in pages),'números inválidos',sum(x['badNumbers'] for x in pages),'fora da página',sum(x['outside'] for x in pages))
print('\n'.join(made))

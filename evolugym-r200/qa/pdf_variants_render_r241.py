"""Renderizar as sete variantes originais do protocolo, geradas pelo aplicativo na R210."""
import fitz,hashlib,json,re
from PIL import Image,ImageDraw
from pathlib import Path
r=Path('qa/evidence-r241');out=r/'pdf-variants-visual';out.mkdir(exist_ok=True)
files=['pdf-unilateral/unilateral.pdf','pdf-cardio-imperial/cardio-evolucao-mi.pdf','pdf-large-units/1000-sessoes.pdf','pdf-large-units/evolucao-lb.pdf','pdf-large-units/ficha-lb.pdf','e2e-direct-desktop/ficha.pdf','e2e-direct-mobile/ficha.pdf','profile-identity/B.pdf','semantics/sessao.pdf']
pages=[];metadata=[]
for name in files:
 f=r/name
 with fitz.open(f) as d:
  for i,p in enumerate(d):
   pix=p.get_pixmap(matrix=fitz.Matrix(.7,.7),alpha=False);im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples);txt=p.get_text()
   pages.append((name,i+1,im));metadata.append({'file':name,'page':i+1,'pdfSha':hashlib.sha256(f.read_bytes()).hexdigest(),'chars':len(txt.strip()),'badNumbers':bool(re.search(r'\bNaN\b|\bInfinity\b',txt))})
for off in range(0,len(pages),12):
 batch=pages[off:off+12];outimg=Image.new('RGB',(4*370,3*535),'#ddd');draw=ImageDraw.Draw(outimg)
 for ix,(name,num,im) in enumerate(batch):
  x=ix%4*370;y=ix//4*535;draw.text((x+3,y+3),f'{name} p{num}',fill='black');im.thumbnail((364,505));outimg.paste(im,(x+3,y+20))
 outimg.save(out/f'montage-{off//12+1}.jpg',quality=90)
(out/'pages.json').write_text(json.dumps(metadata,indent=2));print(len(files),len(pages))

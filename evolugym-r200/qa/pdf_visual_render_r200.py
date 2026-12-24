"""Renderiza os PDFs nativos referenciados na matriz; inspeção humana permanece obrigatória."""
import fitz,hashlib,json,re
from PIL import Image,ImageDraw
from pathlib import Path
r=Path('qa/evidence-r200');out=r/'pdf-visual-inspection';out.mkdir(exist_ok=True)
files=sorted((r/'final/canonical/support').rglob('*.pdf'));pages=[];metadata=[]
for f in files:
 d=fitz.open(f)
 for i,p in enumerate(d):
  pix=p.get_pixmap(matrix=fitz.Matrix(.58,.58),alpha=False);im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
  txt=p.get_text();name=f.relative_to(r/'final/canonical/support').as_posix();pages.append((name,i+1,im));metadata.append({'file':name,'page':i+1,'pdfSha':hashlib.sha256(f.read_bytes()).hexdigest(),'chars':len(txt.strip()),'badNumbers':bool(re.search(r'\bNaN\b|\bInfinity\b',txt))})
for off in range(0,len(pages),12):
 batch=pages[off:off+12];outimg=Image.new('RGB',(4*360,3*520),'#ddd');draw=ImageDraw.Draw(outimg)
 for ix,(name,num,im) in enumerate(batch):
  x=ix%4*360;y=ix//4*520;draw.text((x+3,y+3),f'{name} p{num}',fill='black');im.thumbnail((354,492));outimg.paste(im,(x+3,y+20))
 outimg.save(out/f'montage-{off//12+1}.jpg',quality=85)
(out/'pages.json').write_text(json.dumps(metadata,indent=2));print('PDFs',len(files),'pages',len(pages))

from pathlib import Path
from PIL import Image,ImageDraw
r=Path("qa/evidence-r200")
def montage(files,out,cols=3,w=420,h=520):
 assert all(x.exists() for x in files),[str(x) for x in files if not x.exists()]
 out.parent.mkdir(parents=True,exist_ok=True)
 rows=(len(files)+cols-1)//cols;im=Image.new('RGB',(w*cols,h*rows),'#e0e0e0');d=ImageDraw.Draw(im)
 for i,f in enumerate(files):
  x=(i%cols)*w;y=(i//cols)*h;d.text((x+5,y+5),f.parent.name+'/'+f.name,fill='black')
  with Image.open(f) as src:
   src.thumbnail((w-10,h-28));im.paste(src,(x+5,y+22))
 im.save(out,quality=90)
montage([r/d/f'light-{w}-home.png' for d in ['final/visual','populated','visual-large'] for w in [390,1366]],r/'dashboard-visual/montage.jpg',cols=2,w=700,h=720)
d=r/'settings-diag-access'
for state in ['collapsed','expanded']:montage([d/f'{theme}-{w}-{state}.png' for theme in ['light','dark'] for w in [390,768,1366]],d/f'montage-{state}.jpg',cols=3,w=490,h=590)
d=r/'ux-final-surfaces'
for a in ['empty','populated']:
 for b in ['top','last']:
  files=sorted(d.glob(f'{a}-*-{b}.png'));assert len(files)==10,(a,b,len(files));montage(files,d/f'montage-{a}-{b}.jpg',cols=5,w=330,h=620)
d=r/'visual-prior-compare'
for w in [390,1366]:montage([d/f'{ver}-{w}-{route}.png' for route in ['home','personal-local','prescricao','programas'] for ver in ['R165','R175','R200']],d/f'montage-{w}.jpg',cols=3,w=480,h=600)
print('9 montagens geradas')

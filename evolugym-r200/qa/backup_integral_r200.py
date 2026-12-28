from ui_r210 import create_student
"""Backup real por interface, mídia, favoritos, versões, round trip, negativos e conflitos."""
import argparse,json,hashlib,re,base64
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);source=Path(a.backup).resolve()
fixture=json.loads(source.read_text()); r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[],'negativeFailures':[]}
image=out/'sample.png';Image.new('RGB',(31,19),(50,110,70)).save(image);imgsha=hashlib.sha256(image.read_bytes()).hexdigest()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 def newpage():
  q=b.new_page(viewport={'width':1360,'height':900},accept_downloads=True);q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None);return q
 def route(q,s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def settings(q):
  route(q,'/settings');q.reload();q.get_by_role('button',name='Gerenciar módulos e backup').click()
 def select(q,path):q.locator('input[type=file][accept*="json"]').first.set_input_files(str(path))
 def restore(q,path):
  settings(q);select(q,path);expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible()
  expect(q.get_by_text(re.compile('substitui os dados locais'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
 def export(q,name):
  settings(q)
  with q.expect_download() as dl:q.get_by_role('button',name='Exportar backup completo').click()
  path=out/name;dl.value.save_as(path);return path,json.loads(path.read_text())
 def snap(q):return q.evaluate('async()=>{const x=JSON.parse(await __EG_PRO__.exportBackup());delete x.exportedAt;delete x.checksum;return x}')
 def stable(x):
  x=json.loads(json.dumps(x));x.pop('exportedAt',None);x.pop('checksum',None)
  if 'updatedAt' in x.get('moduleProfile',{}):x['moduleProfile'].pop('updatedAt',None)
  return x
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 q=newpage()
 try:
  restore(q,source);assert len(q.evaluate('async()=>await __EG_PRO__.getAll("sessions")'))==26
  route(q,'/biblioteca');q.get_by_role('button',name='+ Novo exercício personalizado').click();form=q.locator('[data-eg-catalog-picker="biblioteca"] form');form.get_by_placeholder('Ex.: Supino articulado convergente').fill('Exercício mídia integral QA');form.get_by_label('Sinônimos (separados por vírgula)').fill('mídia QA');form.locator('input[type=file]').set_input_files(str(image));expect(form.get_by_alt_text('Prévia da mídia local')).to_be_visible();form.get_by_role('button',name='Salvar exercício').click();expect(q.get_by_text(re.compile('Exercício personalizado salvo'))).to_be_visible()
  q.locator('#eg-cat-search').fill('midia QA');row=q.locator('[data-catalog-id]').filter(has_text='Exercício mídia integral QA');expect(row).to_be_visible();cid=row.get_attribute('data-catalog-id');row.get_by_role('button',name='Favoritar Exercício mídia integral QA').click()
  route(q,'/settings');q.get_by_role('button',name=re.compile('Unidades e idioma')).click();q.locator('select').filter(has=q.get_by_role('option',name='Libras (lb)')).select_option('lb');q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
  path,data=export(q,'integral.json')
  assert re.fullmatch('[a-f0-9]{64}',data['checksum']) and data['schemaVersion']=='2.3'
  assert set(data['stores'])=={'programs','prescriptions','cycles','agenda','feedbacks','checkins','custom_exercises','student_meta','sessions'} and all(data['counts'][k]==len(v) for k,v in data['stores'].items())
  assert data['counts']['sessions']==26 and data['legacy']['rowsCount']==3 and data['settings']['weightUnit']=='lb' and cid in data['catalogFavorites']
  assert any(p.get('versions') for p in data['stores']['prescriptions'])
  media=data['stores']['custom_exercises'][0]['media'];assert hashlib.sha256(base64.b64decode(media['data'].split(',')[1])).hexdigest()==imgsha
  # Verificar checksum independente dos arquivos: JS JSON.stringify é necessário para preservar representação canônica de números.
  raw=q.evaluate('(x)=>{delete x.checksum;return JSON.stringify(x)}',data);assert hashlib.sha256(raw.encode()).hexdigest()==data['checksum']
  note('BKP-01',{'schema':data['schemaVersion'],'counts':data['counts'],'legacyStudents':data['legacy']['rowsCount'],'favorite':cid,'mediaSha256':imgsha,'checksumValid':True,'versionsPresent':True,'unit':'lb'})
  q2=newpage();restore(q2,path);path2,roundtrip=export(q2,'roundtrip.json')
  assert stable(data)==stable(roundtrip),(set(data.keys())^set(roundtrip.keys()),[(k,str(data[k])[:150],str(roundtrip[k])[:150]) for k in stable(data) if stable(data)[k]!=stable(roundtrip).get(k)])
  note('BKP-02/03',{'semanticEqual':True,'mediaSha256':imgsha,'students':roundtrip['legacy']['rowsCount'],'sessions':roundtrip['counts']['sessions'],'unit':roundtrip['settings']['weightUnit'],'volatileExcluded':['exportedAt','checksum','moduleProfile.updatedAt']})
  # Rejeição de arquivos inválidos sem modificação de snapshot. Rehash independente para negativos estruturais.
  original=snap(q2)
  variants=[]
  def variant(name,fn,rehash=True):
   x=json.loads(json.dumps(data));fn(x)
   if rehash:
    raw=q2.evaluate('(x)=>{delete x.checksum;return JSON.stringify(x)}',x);x['checksum']=hashlib.sha256(raw.encode()).hexdigest()
   f=out/(name+'.json');f.write_text(json.dumps(x,ensure_ascii=False));variants.append((name,f))
  variant('adulterado',lambda x:x['stores']['sessions'][0].update({'studentId':'corrompido'}),False)
  variant('sem-hash',lambda x:x.pop('checksum'),False)
  trunc=out/'truncado.json';trunc.write_text(path.read_text()[:200]);variants.append(('truncado',trunc))
  variant('schema-incompativel',lambda x:x.update(schema='desconhecido'))
  variant('store-ausente',lambda x:x['stores'].pop('sessions'))
  variant('media-falsificada',lambda x:x['stores']['custom_exercises'][0]['media'].update({'size':999}))
  variant('id-duplicado',lambda x:x['stores']['students_meta'].append(x['stores']['students_meta'][0]) if 'students_meta' in x['stores'] else x['stores']['student_meta'].append(x['stores']['student_meta'][0]))
  variant('favorito-duplicado',lambda x:x['catalogFavorites'].append(x['catalogFavorites'][0]))
  variant('versao-futura',lambda x:x.update(schemaVersion='99.0'))
  settings(q2)
  for name,f in variants:
   select(q2,f)
   try:
    expect(q2.get_by_text(re.compile('Backup rejeitado na validação'))).to_be_visible(timeout=3500)
    assert q2.get_by_role('button',name='Confirmar restauração integral').count()==0
    assert snap(q2)==original
    note('negativo '+name,{'rejected':True,'unchanged':True,'message':q2.get_by_role('status').filter(has_text='Backup rejeitado').inner_text()})
   except Exception as e:
    r['negativeFailures'].append({'name':name,'error':str(e)[:300]});q2.screenshot(path=str(out/(name+'-failure.png')))
    if q2.get_by_role('button',name='Cancelar',exact=True).count():q2.get_by_role('button',name='Cancelar',exact=True).first.click()
  # Coleção vazia válida: cenário copia de teste deixa sessões vazias explicitamente.
  empty=json.loads(json.dumps(data));empty['stores']['sessions']=[];empty['counts']['sessions']=0;raw=q2.evaluate('(x)=>{delete x.checksum;return JSON.stringify(x)}',empty);empty['checksum']=hashlib.sha256(raw.encode()).hexdigest();empty_path=out/'store-vazia.json';empty_path.write_text(json.dumps(empty,ensure_ascii=False))
  select(q2,empty_path);expect(q2.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q2.get_by_role('button',name='Cancelar',exact=True).click();assert snap(q2)==original;note('store vazia aceita, cancelada',{'preview':True,'unchanged':True})
  # Base populada: homônimo extra, sem merge implícito. Cancelar e depois confirmar substituição integral.
  route(q2,'/personal-local');q2.get_by_role('button',name='+ Novo aluno').click();q2.locator('#eg-new-stu-name').fill('Gabriel QA');create_student(q2,"click");expect(q2.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();before=snap(q2);assert before['legacy']['rowsCount']==4
  settings(q2);select(q2,path);expect(q2.get_by_text(re.compile('substitui os dados locais'))).to_be_visible();q2.get_by_role('button',name='Cancelar',exact=True).click();assert snap(q2)==before
  select(q2,path);expect(q2.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q2.get_by_role('button',name='Confirmar restauração integral').click();expect(q2.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000);after=snap(q2);assert stable(after)==stable(data);note('BKP-06',{'beforeStudents':4,'afterStudents':3,'cancelPreserved':True,'replaceConfirmed':True,'snapshotEqual':True})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] or r['negativeFailures'] else 0)

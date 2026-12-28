"""100 consultas de catálogo pela interface real, com oráculo R191 independente e personalizados."""
import argparse,hashlib,json,re,time,unicodedata,statistics,math
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--baseline',default='EvoluGym-R191-CANDIDATA.html');p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();base=Path(a.baseline).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'baselineHash':hashlib.sha256(base.read_bytes()).hexdigest(),'queries':[],'errors':[]}
def norm(s):return ' '.join(re.sub(r'[^a-z0-9\s-]',' ',''.join(c for c in unicodedata.normalize('NFD',s.lower()) if not unicodedata.combining(c))).split())
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page()
 q.goto(base.as_uri()+'#/biblioteca');q.wait_for_function('window.egProCatalogService');oracle=q.evaluate('()=>egProCatalogService.getAll().map(({id,name,muscle,equipment,aliases,secondaryMuscles})=>({id,name,muscle,equipment,aliases,secondaryMuscles}))');assert len(oracle)==532;q.close()
 q=b.new_page(viewport={'width':1360,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 try:
  q.goto(app.as_uri()+'#/biblioteca');picker=q.locator('[data-eg-catalog-picker="biblioteca"]');expect(picker).to_be_visible()
  picker.get_by_role('button',name='+ Novo exercício personalizado').click();form=picker.locator('form');form.get_by_placeholder('Ex.: Supino articulado convergente').fill('Exercício sintético Ção QA');form.get_by_label('Sinônimos (separados por vírgula)').fill('alias alfa qa, alias beta qa, alias gama qa, alias delta qa, alias epsilon qa');form.get_by_role('button',name='Salvar exercício').click();expect(q.get_by_text(re.compile('Exercício personalizado salvo'))).to_be_visible()
  custom=q.evaluate('async()=>{const x=(await __EG_PRO__.getAll("custom_exercises"))[0];return {id:x.id,name:x.name,muscle:x.primaryMuscle||x.muscle||"Geral",equipment:x.equipment||"Personalizado",aliases:x.synonyms.split(",").map(s=>s.trim()),secondaryMuscles:x.secondaryMuscle?[x.secondaryMuscle]:[]}}');oracle.append(custom)
  (out/'oracle.json').write_text(json.dumps(oracle,ensure_ascii=False))
  search=picker.locator('#eg-cat-search')
  # Nomes com múltiplas palavras para evitar expansão semântica de termos isolados.
  names=sorted({x['name'] for x in oracle[:-1] if len(norm(x['name']).split())>=2})
  chosen=[names[round(i*(len(names)-1)/89)] for i in range(90)];assert len(set(chosen))==90
  queries=[(norm(x).upper() if i%3==0 else x, 'catalogo') for i,x in enumerate(chosen)]+[(x,'personalizado') for x in custom['aliases']]+[(x,'sem_resultado') for x in ('zzzzx000','zzzzx001','zzzzx002','zzzzx003','zzzzx004')]
  for i,(term,kind) in enumerate(queries):
   expected=sorted(x['id'] for x in oracle if all(t in norm(' '.join([x['name'],x['muscle'],x['equipment'],*[str(z) for z in (x['aliases'] or [])],*[str(z) for z in (x['secondaryMuscles'] or [])]])) for t in norm(term).split()))
   t=time.perf_counter();search.fill(term)
   # O resultado esperado é calculado independentemente, incluindo todos os hits, não apenas o primeiro.
   more=picker.get_by_role('button',name=re.compile('Mostrar todos'))
   if more.count():more.click()
   actual=sorted(picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)'))
   latency=round((time.perf_counter()-t)*1000,3)
   step={'query':term,'kind':kind,'expected':expected,'observed':actual,'ms':latency,'match':expected==actual};r['queries'].append(step)
   if expected!=actual:print('MISMATCH',i,term,len(expected),len(actual),flush=True)
  # Limpar consulta e confirmar universo integral com o personalizado.
  search.fill('');more=picker.get_by_role('button',name=re.compile('Mostrar todos'))
  if more.count():more.click()
  actual=sorted(picker.locator('[data-catalog-id]').evaluate_all('(els)=>els.map(e=>e.dataset.catalogId)'));r['fullCatalog']={'expected':sorted(x['id'] for x in oracle),'observed':actual}
  times=sorted(x['ms'] for x in r['queries']);r['p50ms']=statistics.median(times);r['p95ms']=times[math.ceil(.95*len(times))-1];r['maxms']=max(times)
  print('p50/p95/max',r['p50ms'],r['p95ms'],r['maxms'],'matches',sum(x['match'] for x in r['queries']),flush=True)
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] or len(r['queries'])!=100 or not all(q['match'] for q in r['queries']) or r['fullCatalog']['expected']!=r['fullCatalog']['observed'] else 0)

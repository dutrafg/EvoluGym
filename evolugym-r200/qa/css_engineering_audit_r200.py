"""Auditoria CSSOM e referências locais, sem remoção especulativa de legado."""
import argparse,json,hashlib,re,collections
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);source=Path('source/r180_modules')
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page();q.goto(app.as_uri()+'#/home');expect(q.locator('.eg-pro-app')).to_be_visible()
 rules=q.evaluate('''()=>{let rows=[];function walk(rs,path){for(let i=0;i<rs.length;i++){let r=rs[i];if(r.selectorText&&r.style){rows.push({context:path,selector:r.selectorText,declarations:[...r.style].map(k=>[k,r.style.getPropertyValue(k),r.style.getPropertyPriority(k)])})}else if(r.cssRules)walk(r.cssRules,path+" > "+(r.conditionText||r.name||r.constructor.name))}}for(let i=0;i<document.styleSheets.length;i++){let ss=document.styleSheets[i];try{walk(ss.cssRules,"sheet "+i)}catch(e){rows.push({error:String(e)})}}return rows}''')
 b.close()
by=collections.defaultdict(list)
for row in rules:
 if 'selector' in row:by[(row['context'],row['selector'])].append(row['declarations'])
dups=[];conf=[]
for (ctx,sel),decl in by.items():
 if len(decl)>1:
  exact=len({json.dumps(x) for x in decl})<len(decl)
  vals=collections.defaultdict(set)
  for dec in decl:
   for k,v,priority in dec:vals[k].add((v,priority))
  conflicts={k:[list(x) for x in sorted(v)] for k,v in vals.items() if len(v)>1}
  dups.append({'context':ctx,'selector':sel,'count':len(decl),'exactDuplicate':exact,'conflicts':conflicts})
  if conflicts:conf.append({'context':ctx,'selector':sel,'properties':list(conflicts)})
# Lexical references of authored CSS classes and named functions; no claim that missing is dead.
css=(source/'01_styles_r113_r117.css').read_text();js='\n'.join(x.read_text() for x in source.glob('*.js'));base=Path('source/base_core_r165.html').read_text()
classes=sorted(set(re.findall(r'\.((?:eg|EG)-[A-Za-z0-9_-]+)',css)));unreferenced=[k for k in classes if k not in js and k not in base]
funcs=sorted(set(re.findall(r'\b(?:async\s+)?function\s+(egPro[A-Za-z0-9_]+)\s*\(',js)));single=[f for f in funcs if len(re.findall(r'\b'+re.escape(f)+r'\b',js+base))==1]
r['steps'].append({'step':'ENG-02','observed':{'cssRules':len(rules),'sameContextRepeatedSelectors':len(dups),'exactDuplicateGroups':sum(x['exactDuplicate'] for x in dups),'conflictingGroups':len(conf),'unreferencedClassesCandidates':unreferenced,'singleReferenceFunctionsCandidates':single,'authoredClasses':len(classes),'authoredFunctions':len(funcs),'notes':'CSSOM preserva cascata e contexto; repetições podem ser override intencional. Candidatos sem referência lexical não comprovam código morto (classes montadas, rotas, chamadas indiretas); não remover sem teste específico. Núcleo legado preservado licença e funções reutilizadas. Auditoria não altera fonte.'}})
(out/'cssom-rules.json').write_text(json.dumps(rules,ensure_ascii=False,indent=2));(out/'duplicate-selectors.json').write_text(json.dumps(dups,ensure_ascii=False,indent=2));(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(r['steps'][0]['observed'])

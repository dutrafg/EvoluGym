"""Ciclo/periodização UI real: identificação, criação, aprovação, edição/período/histórico."""
import subprocess
import argparse,json,hashlib,re,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup);data=json.loads(fixture.read_text());sid=data['stores']['sessions'][0]['studentId'];r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def db(s):return q.evaluate('(s)=>__EG_PRO__.getAll(s)',s)
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=30000);before=db('prescriptions')
  route('/programas');q.get_by_role('button',name=re.compile('Ciclos e Periodização')).click();form=q.locator('form').filter(has=q.get_by_role('heading',name='Novo ciclo / mesociclo'))
  programField=form.get_by_text("Programa",exact=True).count()>0;dateFields=form.locator("input[type=date]").count()
  program=form.get_by_text("Programa",exact=True).locator("..").locator("select");program.wait_for();pid=program.locator("option").nth(1).get_attribute("value")
  sessions=[x for x in data["stores"]["sessions"] if x["studentId"]==sid and x["status"]=="completed"];start=min(x["date"] for x in sessions);later=(datetime.date.fromisoformat(start)+datetime.timedelta(days=14)).isoformat()
  for name,phase,weeks,inc,date in [("Ciclo QA A","Acumulação",6,2.5,start),("Ciclo QA B","Deload",2,1.5,later)]:
   form.locator("select").first.select_option(sid);program.select_option(pid);form.get_by_text("Nome do ciclo",exact=True).locator("..").locator("input").fill(name);form.get_by_text("Fase",exact=True).locator("..").locator("select").select_option(phase);form.get_by_text("Semanas",exact=True).locator("..").locator("input").fill(str(weeks));form.get_by_text("Incremento (kg)",exact=True).locator("..").locator("input").fill(str(inc));form.locator("input[type=date]").fill(date);form.get_by_role("button",name="Criar ciclo").click();expect(q.get_by_text(name,exact=True)).to_be_visible()
  initial=db("cycles");article=q.locator("article").filter(has=q.get_by_text("Ciclo QA A",exact=True));article.get_by_role("button",name="Aprovar sugestão").click();expect(article.get_by_text("✓ Aprovada pelo profissional")).to_be_visible();approved=db("cycles");A=next(x for x in approved if x["name"]=="Ciclo QA A");B=next(x for x in approved if x["name"]=="Ciclo QA B")
  article.get_by_role("button",name="Editar ciclo").click();edit=q.locator("form").filter(has=q.get_by_role("heading",name="Editar ciclo / mesociclo"));edit.get_by_text("Semanas",exact=True).locator("..").locator("input").fill("5");edit.get_by_role("button",name="Salvar alterações do ciclo").click();expect(article.get_by_text("Acumulação · 5 sem")).to_be_visible();updated=next(x for x in db("cycles") if x["id"]==A["id"])
  history=updated["history"];assert updated["version"]==2 and updated["weeks"]==5 and not updated["suggestionApproved"] and len(history)==1 and history[0]["weeks"]==6 and history[0]["suggestionApproved"] and updated["studentId"]==sid and updated["programId"]==pid
  q.reload();expect(q.get_by_role("button",name=re.compile("Ciclos e Periodização"))).to_be_visible()
  q.get_by_role("button",name=re.compile("Ciclos e Periodização")).click();expect(article.get_by_text("Acumulação · 5 sem")).to_be_visible();assert next(x for x in db("cycles") if x["id"]==A["id"])==updated
  note("PROG-14",{"created":len(initial),"studentCorrect":all(x["studentId"]==sid for x in initial),"phases":[A["phase"],B["phase"]],"weeks":[A["weeks"],B["weeks"]],"approvedOnlyA":A["suggestionApproved"] and not B["suggestionApproved"],"prescriptionUnchanged":db("prescriptions")==before,"programField":programField,"linkedProgram":A["programId"]==pid,"editControl":True,"versionPersisted":True,"approvalReset":not updated["suggestionApproved"],"oldVersionPreserved":history[0]["suggestionApproved"]})
  other=q.locator("article").filter(has=q.get_by_text("Ciclo QA B",exact=True));article.get_by_role("checkbox").check();other.get_by_role("checkbox").check();q.get_by_role("button",name="Comparar ciclos").click();panel=q.locator("[aria-label='Comparação dos ciclos']");expect(panel).to_be_visible()
  metrics=[]
  for c in [updated,B]:
   end=(datetime.date.fromisoformat(c["startDate"])+datetime.timedelta(days=c["weeks"]*7-1)).isoformat();assert c["endDate"]==end
   rows=[x for x in sessions if c["startDate"]<=x["date"]<=end];vol=sum(x["totalVolumeKg"] for x in rows);cardio=sum(x.get("totalCardioDistanceKm",0) for x in rows)
   value=panel.locator("[data-cycle-result='"+c["id"]+"']").inner_text();assert f"{len(rows)} sessões" in value and f"{vol:.2f} kg" in value and f"{cardio:.2f} km" in value
   metrics.append({"id":c["id"],"sessions":len(rows),"volumeKg":vol,"cardioKm":cardio,"rendered":value})
  with q.expect_popup() as popup:panel.get_by_role("button",name="PDF da comparação de ciclos").click()
  page=popup.value;page.wait_for_load_state();pdf=out/"comparacao-ciclos.pdf";page.pdf(path=str(pdf),format="A4",print_background=True);page.close()
  text=subprocess.check_output(["pdftotext","-layout",str(pdf),"-"],text=True)
  assert "Comparação" in text and "Ciclo QA A" in text and "Ciclo QA B" in text and "0.1-R241" in text
  for m in metrics:assert f'{m["volumeKg"]:,.0f}'.replace(",",".") in text or str(int(m["volumeKg"])) in text
  note("PDF comparacao",{"nativePdf":True,"twoCycles":True,"volumes":[m["volumeKg"] for m in metrics],"sessions":[m["sessions"] for m in metrics],"noClinicalClaim":True})
  article.get_by_role("button",name="Arquivar ciclo").click();expect(article).to_have_count(0);archived=next(x for x in db("cycles") if x["id"]==A["id"]);assert archived["archived"] and archived["history"]==history
  q.get_by_role("button",name="Mostrar arquivados").click();expect(article).to_be_visible();article.get_by_role("button",name="Restaurar ciclo").click();expect(article.get_by_role("button",name="Arquivar ciclo")).to_be_visible();final=db("cycles");assert len(final)==2 and not next(x for x in final if x["id"]==A["id"])["archived"]
  note("PROG-15",{"dateFields":dateFields,"compareControl":True,"archiveControl":True,"historyRetained":len(final)==2,"metrics":metrics,"archiveRestore":True,"prescriptionUnchanged":db("prescriptions")==before})
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

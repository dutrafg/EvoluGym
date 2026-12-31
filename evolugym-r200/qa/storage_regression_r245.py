"""R245 — falhas reais de Web Storage em navegador isolado e integridade da cadeia."""
import os, sys, json, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

app=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
res={"sha256":hashlib.sha256(app.read_bytes()).hexdigest(),"steps":[],"errors":[]}
def step(name,detail):
    res["steps"].append({"name":name,"observed":detail})
    print(name,detail,flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("EG_CHROMIUM","/tmp/chromium"),args=["--no-sandbox"])
    q=b.new_page()
    q.on("pageerror",lambda e:res["errors"].append(str(e)))
    try:
        q.goto(app.as_uri()+"#/prescricao?student=sem_aluno")
        expect(q.locator("#eg-presc-name")).to_be_visible()
        expect(q.get_by_role("button",name="Salvar ficha",exact=True)).to_be_enabled()
        key="eg_pro_draft_sem_aluno"
        q.locator("#eg-presc-name").fill("Rascunho anterior QA")
        q.wait_for_function("(key)=>JSON.parse(localStorage.getItem(key)||'{}').name==='Rascunho anterior QA'",arg=key)
        old=q.evaluate("async()=>{return await __EG_PRO__.exportBackup()}")
        q.locator("#eg-presc-name").fill("Rascunho atual QA")
        q.wait_for_function("(key)=>JSON.parse(localStorage.getItem(key)||'{}').name==='Rascunho atual QA'",arg=key)
        q.evaluate("async()=>await __EG_PRO__.exportBackup()")
        current=q.evaluate("k=>localStorage.getItem(k)",key)
        # Falha precisamente na gravação do rascunho importado; não intercepta outras chaves.
        result=q.evaluate("""async ({key,old,current})=>{
          const set=Storage.prototype.setItem;let hits=0,error=null;
          Storage.prototype.setItem=function(k,v){if(k===key&&++hits===1)throw new DOMException('Quota QA','QuotaExceededError');return set.call(this,k,v)};
          try{await __EG_PRO__.importBackup(old)}catch(e){error=e.message}finally{Storage.prototype.setItem=set}
          return {error,hits,same:localStorage.getItem(key)===current,pending:(await __EG_PRO__.getAll("restore_journal",undefined,true)).some(r=>r.id==="pending"),
             draft:JSON.parse(await __EG_PRO__.exportBackup()).drafts.prescriptions[0]?.draft.name};
        }""",{"key":key,"old":old,"current":current})
        assert result["hits"]>=1 and "Rollback concluído" in result["error"] and result["same"] and not result["pending"] and result["draft"]=="Rascunho atual QA",result
        step("Restauração com falha em setItem preserva rascunho atual",result)
        result=q.evaluate("""async key=>{
          const raw=localStorage.getItem(key);localStorage.setItem(key,'{"truncado"');let error=null;
          try{await __EG_PRO__.exportBackup()}catch(e){error=e.message}
          const preserved=localStorage.getItem(key)==='{"truncado"';localStorage.setItem(key,raw);
          return {error,preserved};
        }""",key)
        assert result["error"] and result["preserved"],result
        step("Exportação recusa rascunho local corrompido",result)
        result=q.evaluate("""async key=>{
          const raw=localStorage.getItem(key);localStorage.removeItem(key);let error=null;
          try{await __EG_PRO__.exportBackup()}catch(e){error=e.message}finally{localStorage.setItem(key,raw)}
          return {error,stillDurable:(await __EG_PRO__.getAll("active_draft",undefined,true)).some(r=>r.id==='prescription:'+key&&r.raw===raw)};
        }""",key)
        assert result["error"] and result["stillDurable"],result
        step("Exportação recusa ausência de rascunho confirmado no IndexedDB",result)
        # Insere checkpoint sintético corrompido diretamente no IndexedDB de teste.
        q.evaluate("""async ()=>{
          const db=await __EG_PRO__.openDB();
          await new Promise((ok,fail)=>{const tx=db.transaction("backup_history","readwrite");
            tx.objectStore("backup_history").put({id:"qa-corrupt",createdAt:new Date().toISOString(),text:"{"});
            tx.oncomplete=ok;tx.onabort=()=>fail(tx.error);});db.close();
        }""")
        q.goto(app.as_uri()+"#/settings")
        q.get_by_role("button",name="Gerenciar módulos e backup",exact=True).click()
        q.get_by_role("button",name="Exportar backup incremental").click()
        expect(q.get_by_text("Backup incremental não gerado: Checkpoint qa-corrupt inválido.",exact=False)).to_be_visible()
        result=q.evaluate("""async ()=>({preserved:(await __EG_PRO__.getAll("backup_history",undefined,true)).some(r=>r.id==="qa-corrupt"&&r.text==="{"),
          integral:JSON.parse(await __EG_PRO__.exportBackup()).drafts.prescriptions.length})""")
        assert result["preserved"] and result["integral"]==1,result
        step("Checkpoint inválido não é omitido nem apagado",result)
        q.goto(app.as_uri()+"#/prescricao?student=sem_aluno")
        q.reload();q.get_by_role("button",name="Recuperar rascunho").click();expect(q.locator("#eg-presc-name")).to_have_value("Rascunho atual QA")
        step("Rascunho preservado após recarregar",True)
    except Exception as e:
        res["failure"]=str(e) or repr(e);print("FAIL",res["failure"],flush=True)
    finally:
        b.close()
        (out/"result.json").write_text(json.dumps(res,indent=2,ensure_ascii=False))
sys.exit(1 if res.get("failure") or res["errors"] else 0)

"""Mede e testa busca real de Configurações, incluindo limpar campo sem modificar dados."""
import argparse,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument("html");p.add_argument("--out",required=True);p.add_argument("--baseline",action="store_true");a=p.parse_args(); app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={"sha256":hashlib.sha256(app.read_bytes()).hexdigest(),"cases":[],"errors":[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path="/tmp/chromium",args=["--no-sandbox","--disable-dev-shm-usage"]);q=b.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
 q.on("pageerror",lambda e:r["errors"].append(str(e)))
 q.on("console",lambda m:r["errors"].append(m.text) if m.type=="error" else None)
 for w in (320,360,390,412,768,1024,1366):
  q.set_viewport_size({"width":w,"height":844});q.goto(app.as_uri()+"#/settings")
  loc=q.locator(".eg-cfg-search input");expect(loc).to_be_visible()
  loc.fill("backup");clear=q.locator(".eg-cfg-clear");expect(clear).to_be_visible()
  row=q.locator(".eg-cfg-search");sizes={"width":w,"input":loc.bounding_box(),"clear":clear.bounding_box(),"row":row.bounding_box(),"docWidth":q.evaluate("document.documentElement.scrollWidth")}
  sizes["touchOK"]=sizes["input"]["height"]>=44 and sizes["clear"]["height"]>=44 and sizes["clear"]["width"]>=44
  if w in (320,390,1366):q.screenshot(path=str(out/f"settings-{w}.png"))
  clear.click();expect(loc).to_have_value("");sizes["filterClearOK"]=True;r["cases"].append(sizes)
 b.close()
(out/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2))
assert not r["errors"],r["errors"]
assert all(c["docWidth"]<=c["width"]+1 for c in r["cases"]),r
if not a.baseline:assert all(c["touchOK"] for c in r["cases"]),r
print([(c["width"],round(c["input"]["height"]),round(c["clear"]["width"]),c["touchOK"]) for c in r["cases"]])

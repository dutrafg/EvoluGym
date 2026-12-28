"""Calculadora do Modo Aluno: unidades, configuração de inventário e contraexemplo guloso."""
import argparse,json,hashlib,re
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page()
 q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def plates():
  route('/aluno/'+sid);return q.get_by_role('heading',name=re.compile('Calculadora de Anilhas')).locator('../..')
 def setplates(values):
  route('/settings');q.reload();q.get_by_role('button',name=re.compile('Equipamentos')).click();q.locator('input').nth(1).fill(values);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
 def units(value):
  route('/settings');q.reload();q.get_by_role('button',name=re.compile('Unidades e idioma')).click();q.locator('select').filter(has=q.get_by_role('option',name='Quilogramas (kg)')).select_option(value);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
 try:
  route('/personal-local');q.get_by_role('button',name='+ Novo aluno').click();q.locator('#eg-new-stu-name').fill('Anilhas QA');q.get_by_role('button',name='Cadastrar aluno').click();expect(q.get_by_text('Aluno cadastrado com sucesso.')).to_be_visible();sid=q.locator('tbody tr').first.get_by_role('link',name='Perfil unificado').get_attribute('href').split('/')[-1]
  route('/prescricao?student='+sid);expect(q.get_by_role('button',name='Salvar ficha',exact=True)).to_be_enabled();q.get_by_role('button',name='Salvar ficha',exact=True).click();expect(q.get_by_text(re.compile('salva neste aparelho com sucesso'))).to_be_visible()
  section=plates();section.get_by_label('Carga alvo em kg').fill('60');expect(section).to_contain_text('1× 20kg');expect(section).to_contain_text('Total montado: 60 kg');note('kg',section.inner_text())
  units('lb');section=plates();section.get_by_label('Carga alvo em lb').fill('132.3');expect(section).to_contain_text('1× 44.1lb');expect(section).to_contain_text('Total montado: 132.3 lb');note('lb',section.inner_text())
  units('kg');setplates('15; 5');section=plates();section.get_by_label('Carga alvo em kg').fill('64');text=section.inner_text();assert 'Total montado: 60 kg' in text and 'dif. 4 kg' in text;note('impossível exato 64',text)
  setplates('12.5; 10');section=plates();section.get_by_label('Carga alvo em kg').fill('60');text=section.inner_text();note('contraexemplo composição exata 2×10 por lado',text)
  assert 'Total montado: 60 kg' in text and '2× 10kg' in text, 'Esperado 20 kg por lado = 2×10; observado '+text
 except Exception as e:r['failure']=(str(e) or repr(e));print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

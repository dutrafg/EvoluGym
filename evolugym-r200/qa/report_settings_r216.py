"""Identidade profissional, logotipo real, personalização e privacidade em PDFs nativos."""
import argparse,json,hashlib,re,subprocess,fitz
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--backup',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);fixture=Path(a.backup).resolve();d=json.loads(fixture.read_text());A=d['stores']['sessions'][0]['studentId'];B=next(x['student']['id'] for x in d['legacy']['rows'] if x['student']['name']=='Gabriel QA' and x['student']['id']!=A)
logo=out/'logo-qa.png';Image.new('RGB',(48,32),(197,144,36)).save(logo)
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'steps':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']);q=b.new_page(viewport={'width':1366,'height':900});q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
 def route(s):q.goto(app.as_uri()+'#'+s);expect(q.locator('.eg-pro-app')).to_be_visible()
 def note(k,v):r['steps'].append({'step':k,'observed':v});print(k,v,flush=True)
 def section(label):route('/settings');q.reload();q.get_by_role('button',name=re.compile('Perfil profissional|Prof. Áurea QA' if label=='Perfil profissional' else re.escape(label))).first.click();expect(q.get_by_role('heading',name=label,exact=True)).to_be_visible()
 def cfg():return q.evaluate('async()=>JSON.parse(await __EG_PRO__.exportBackup()).settings')
 def save():q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload()
 def prefs_unchanged():return q.evaluate('async()=>({p:await __EG_PRO__.getAll("prescriptions"),s:await __EG_PRO__.getAll("sessions")})')
 def report(sid,name):
  route('/alunos/'+sid);q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Mais',exact=True).click();q.get_by_label('Subseções de Mais').get_by_role('tab',name='Relatórios PDF',exact=True).click()
  with q.expect_popup() as po:q.get_by_role('button',name='Gerar PDF de Evolução (A4)').click()
  page=po.value;page.wait_for_load_state();file=out/(name+'.pdf');page.pdf(path=str(file),format='A4',print_background=True);txt=' '.join(subprocess.check_output(['pdftotext','-layout',str(file),'-'],text=True).split());body=page.locator('body').inner_text();style=page.locator('.pg-head').first.evaluate('(x)=>({border:getComputedStyle(x).borderBottomColor,color:getComputedStyle(x.querySelector(".kicker")).color,font:getComputedStyle(x).fontFamily})');img=page.locator('.pro-id img').first;dim=img.evaluate('(x)=>[x.naturalWidth,x.naturalHeight]') if img.count() else []
  result={'pdfText':txt,'body':body,'style':style,'logoDimensions':dim,'pwned':page.locator('#qa-malicious').count(),'pdfPages':len([x for x in subprocess.check_output(['pdftotext',str(file),'-'],text=True).split('\f') if x.strip()])};page.close();return result
 try:
  route('/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(fixture));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000);before=prefs_unchanged()
  base=report(A,'base')
  section('Perfil profissional');q.get_by_label('Nome profissional').fill('Prof. Áurea QA');q.get_by_label('CREF',exact=True).fill('123456-G/PR QA');q.get_by_label('Estabelecimento / Estúdio').fill('Estúdio QA');q.locator('input[type=file]').set_input_files(str(logo));expect(q.get_by_alt_text('Logotipo selecionado')).to_be_visible();save()
  section('Perfil profissional');expect(q.get_by_label('Nome profissional')).to_have_value('Prof. Áurea QA');expect(q.get_by_label('CREF',exact=True)).to_have_value('123456-G/PR QA');expect(q.get_by_label('Estabelecimento / Estúdio')).to_have_value('Estúdio QA');expect(q.get_by_alt_text('Logotipo selecionado')).to_be_visible()
  note('CFG-02',{'trainer':cfg()['trainer'],'cref':cfg()['cref'],'place':cfg()['place'],'logoPersisted':cfg()['pdfLogo'].startswith('data:image/png;base64,'),'dataUnchanged':prefs_unchanged()==before})
  route('/evolucao');q.get_by_label('Filtrar aluno na evolução').select_option(A);q.get_by_role('button',name='PDF Aderência',exact=True).click();modal=q.locator('[data-eg-pdf-preview-modal=true]');expect(modal).to_be_visible()
  with q.expect_download() as dl:modal.get_by_role('button',name='Baixar PDF',exact=True).click()
  np=out/'aderencia-com-logo.pdf';dl.value.save_as(np)
  with fitz.open(np) as doc:
   txt=' '.join(pg.get_text() for pg in doc);imgs=[im for pg in doc for im in pg.get_images()]
   assert all(x in txt for x in ['Prof. Áurea QA','123456-G/PR QA','Estúdio QA']) and any(im[2:4]==(48,32) for im in imgs), (txt[:250],imgs)
   note('PDF R216 binário profissional',{'logo':True,'identidade':True,'paginas':len(doc)})
  modal.get_by_role('button',name='Fechar',exact=True).click()

  section('Privacidade e segurança');privacy=q.get_by_role('checkbox',name=re.compile('Ocultar observações sensíveis'));privacy.uncheck();q.reload();section('Privacidade e segurança');expect(q.get_by_role('checkbox',name=re.compile('Ocultar observações sensíveis'))).not_to_be_checked()
  section('Relatórios e PDFs');style=q.get_by_label('Modelo do PDF');accent=q.get_by_label('Paleta de cores');style.select_option(index=1);accent.select_option(index=1);newStyle=style.input_value();newAccent=accent.input_value();mal='Parecer padrão QA <b id="qa-malicious">ação & saúde</b>'
  q.get_by_label(re.compile('Parecer técnico padrão')).fill(mal);save();section('Relatórios e PDFs');expect(q.get_by_label('Modelo do PDF')).to_have_value(newStyle);expect(q.get_by_label('Paleta de cores')).to_have_value(newAccent)
  visible=report(A,'personalizado-A');assert all(x in visible['body'] for x in ['Prof. Áurea QA','123456-G/PR QA','Estúdio QA']) and visible['logoDimensions']==[48,32]
  note('PDF-10',{'identityPresent':True,'logoDimensions':visible['logoDimensions'],'styleSaved':newStyle,'accentSaved':newAccent,'renderedStyleChanged':visible['style']!=base['style'],'renderedBlue':visible['style']['border']=='rgb(29, 78, 216)','classicFont':'Georgia' in visible['style']['font'],'pdfPages':visible['pdfPages'],'noteLiteral':mal in visible['body']})
  # Save a distinct individual opinion on A, then switch to B and back.
  unique='Parecer A QA <em id="qa-malicious">ação isolada & saúde</em>'
  q.get_by_label('Parecer individual do aluno').fill(unique);q.get_by_role('button',name='Salvar parecer individual').click();expect(q.get_by_text('Parecer individual salvo.',exact=True)).to_be_visible()
  q.reload();q.get_by_label('Seções principais do perfil do aluno').get_by_role('tab',name='Mais',exact=True).click();q.get_by_label('Subseções de Mais').get_by_role('tab',name='Relatórios PDF',exact=True).click();expect(q.get_by_label('Parecer individual do aluno')).to_have_value(unique)
  first=report(A,'individual-A');assert unique in first['body'] and mal not in first['body'];second=report(B,'personalizado-B');assert unique not in second['body'] and mal in second['body'];expect(q.get_by_label('Parecer individual do aluno')).to_have_value('')
  q.get_by_label('Parecer individual do aluno').fill('Parecer B QA');q.get_by_role('button',name='Salvar parecer individual').click();expect(q.get_by_text('Parecer individual salvo.',exact=True)).to_be_visible();q.get_by_role('button',name='Limpar parecer individual').click();expect(q.get_by_text('Parecer individual limpo.',exact=True)).to_be_visible();cleared=report(B,'individual-B-limpo');assert mal in cleared['body'] and 'Parecer B QA' not in cleared['body']
  first_again=report(A,'individual-A-retorno');assert unique in first_again['body'];note('PDF-11',{'literalHtml':unique in first['body'],'noHtmlExecution':first['pwned']==0 and second['pwned']==0,'individualNoteControl':True,'globalDefaultB':mal in second['body'],'AIsolated':unique not in second['body'],'BclearFallback':mal in cleared['body'],'reloadPreserved':True,'returnA':unique in first_again['body']})
  section('Privacidade e segurança');privacy=q.get_by_role('checkbox',name=re.compile('Ocultar observações sensíveis'));privacy.check();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible();q.reload();section('Privacidade e segurança');expect(q.get_by_role('checkbox',name=re.compile('Ocultar observações sensíveis'))).to_be_checked();private=report(A,'privado-A')
  note('CFG-09',{'logoStillVisible':private['logoDimensions']==[48,32],'noteVisibleWhenAllowed':mal in visible['body'],'noteHiddenWhenPrivate':mal not in private['body'] and unique not in private['body'],'privacyMessage':bool(re.search('omitidas conforme preferência de privacidade',private['body'])),'dataUnchanged':prefs_unchanged()==before})
 except Exception as e:r['failure']=repr(e);print('FAIL',e,flush=True);q.screenshot(path=str(out/'failure.png'))
 finally:b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)

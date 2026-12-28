"""Modo Aluno em resoluções e temas: ação real e prioridade DOM de execução."""
import argparse,json,hashlib,re
from pathlib import Path
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--backup',required=True);p.add_argument('--out',required=True);p.add_argument('--chromium',default='/tmp/chromium');a=p.parse_args();app=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);backup=Path(a.backup).resolve();sid=json.loads(backup.read_text())['stores']['sessions'][0]['studentId']
r={'hash':hashlib.sha256(app.read_bytes()).hexdigest(),'cases':[],'errors':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox'])
 for theme in ['light','dark']:
  for width,height in [(390,844),(768,1024),(1366,900)]:
   ctx=b.new_context(viewport={'width':width,'height':height},has_touch=width<1000);q=ctx.new_page();q.clock.set_fixed_time(datetime(2026,12,23,12,tzinfo=timezone.utc))
   q.on('pageerror',lambda e:r['errors'].append(str(e)));q.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
   try:
    q.goto(app.as_uri()+'#/settings');q.get_by_role('button',name='Gerenciar módulos e backup').click();q.locator('input[type=file][accept*="json"]').first.set_input_files(str(backup));expect(q.get_by_text(re.compile('Integridade do backup verificada'))).to_be_visible();q.get_by_role('button',name='Confirmar restauração integral').click();expect(q.get_by_text(re.compile('Backup integral restaurado'))).to_be_visible(timeout=25000)
    q.get_by_role('button',name=re.compile('Aparência e início')).click();q.get_by_label('Tema do aplicativo').select_option(theme);q.get_by_role('button',name='Salvar preferências').click();expect(q.get_by_text('Preferências salvas neste aparelho.',exact=True)).to_be_visible()
    q.set_viewport_size({'width':width,'height':height});q.goto(app.as_uri()+'#/aluno/'+sid);card=q.locator('.eg-focus-set-card').first;expect(card).to_be_visible()
    state=q.evaluate('''()=>{const e=document.querySelector('.eg-focus-set-card'), tools=document.querySelector('#eg-training-tools'); return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,executionBeforeTools:!!(e.compareDocumentPosition(tools)&4),theme:document.documentElement.dataset.egTheme}}''')
    assert state['executionBeforeTools'] and state['scrollWidth']<=width+2 and state['theme']==theme,state
    card.scroll_into_view_if_needed();card.get_by_label('Reps').fill('13');card.get_by_label(re.compile('Carga')).fill('25')
    btn=card.get_by_role('button',name='Concluir série');btn.tap() if width<1000 else btn.press('Enter')
    expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();q.screenshot(path=str(out/f'{theme}-{width}-executado.png'))
    q.get_by_role('link',name=re.compile('Descanso.*Ferramentas')).click();expect(q.get_by_role('heading',name='Descanso',exact=True)).to_be_in_viewport();card.scroll_into_view_if_needed();expect(card.get_by_role('button',name=re.compile('Concluída'))).to_be_visible();expect(card.get_by_label('Reps')).to_have_value('13');expect(card.get_by_label(re.compile('Carga'))).to_have_value('25');assert q.locator('.eg-session-banner').is_visible();state['returnedSeriesPreserved']=True
    q.get_by_role('button',name='Cancelar sessão').click();q.get_by_role('button',name='Confirmar cancelamento').click();expect(q.get_by_text('Rascunho de sessão descartado.',exact=True)).to_be_visible()
    assert len(q.evaluate('async()=>await __EG_PRO__.getAll("sessions")'))==26
    state.update({'mode':'touch' if width<1000 else 'keyboard','seriesCompleted':True,'toolsAccessible':True,'cancelPreservedHistory':True})
    r['cases'].append(state);print(state,flush=True)
   except Exception as e:r['cases'].append({'theme':theme,'width':width,'failure':(str(e) or repr(e))});q.screenshot(path=str(out/f'{theme}-{width}-failure.png'))
   finally:ctx.close()
 b.close()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r['errors'] or any('failure' in x for x in r['cases']) else 0)

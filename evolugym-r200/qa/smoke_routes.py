"""Smoke independente. Nunca utilizar contagem de textos/botões como prova de rota."""
import argparse, hashlib, json, re, time, sys
from pathlib import Path

ROUTES = {
    '/home': r'Dashboard', '/personal-local': r'Alunos',
    '/prescricao': r'Prescrição|Prescrição',
    '/programas': r'Programas|Periodização', '/treinos': r'Treinamento|Treinos',
    '/agenda': r'Agenda', '/evolucao': r'Evolução',
    '/biblioteca': r'Biblioteca|Exercícios', '/settings': r'Configurações|Ajustes',
    '/diagnostic': r'Diagnóstico'
}
ERROR_SCREEN = r'Não foi possível abrir a tela|Something went wrong|Erro inesperado'
def main():
    ap=argparse.ArgumentParser(); ap.add_argument('html'); ap.add_argument('--out',default='smoke-results.json'); ap.add_argument('--chromium',default=None); args=ap.parse_args()
    html=Path(args.html).resolve()
    report={'sha256':hashlib.sha256(html.read_bytes()).hexdigest(),'cases':[]}
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox'])
            ctx=browser.new_context(viewport={'width':1366,'height':800})
            page=ctx.new_page()
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
            for route, expected in ROUTES.items():
                start=time.monotonic(); before=len(errors)
                try:
                    page.goto(html.as_uri()+'#'+route,wait_until='load')
                    page.wait_for_selector('.eg-pro-app',timeout=10000)
                    page.wait_for_timeout(700)
                    visible=page.locator('h1:visible,h2:visible').all_text_contents()
                    text=page.locator('body').inner_text()
                    ok=any(re.search(expected,h,re.I) for h in visible) and not re.search(ERROR_SCREEN,text,re.I) and len(errors)==before
                    obs={'heading':visible,'errors':errors[before:],'errorScreen':bool(re.search(ERROR_SCREEN,text,re.I))}
                except Exception as e:
                    ok=False;obs={'exception':str(e)}
                report['cases'].append({'route':route,'status':'PASS' if ok else 'FAIL','expected':expected,'observed':obs,'durationMs':round((time.monotonic()-start)*1000)})
            browser.close()
        report['status']='PASS' if all(x['status']=='PASS' for x in report['cases']) else 'FAIL'
    except Exception as e:
        report['status']='BLOCKED'; report['reason']=str(e)
    Path(args.out).write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(report['status'], report.get('reason',''))
    return 0 if report['status']=='PASS' else 2
if __name__=='__main__': sys.exit(main())

"""Configuração explícita de massa para os fluxos que prescrevem apenas séries de trabalho.
Não altera fixtures restauradas nem a configuração padrão da aplicação. Não é prova de preferências.
Ativada exclusivamente pelo runner, excluindo testes de configuração/preferências.
"""
import os,json
from pathlib import Path
if os.environ.get("EG_QA_WORK_SETS_ONLY") == "1":
    from playwright.sync_api import Browser, BrowserType
    settings=Path(__file__).with_name("fixture-work-only-settings.json").read_text()
    init="try{const key='evolugym-personal-settings-v1';if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify("+settings+"));}catch{}"
    _page=Browser.new_page
    def page(self,*args,**kwargs):
        obj=_page(self,*args,**kwargs);obj.add_init_script(init);return obj
    Browser.new_page=page
    _context=Browser.new_context
    def context(self,*args,**kwargs):
        obj=_context(self,*args,**kwargs);obj.add_init_script(init);return obj
    Browser.new_context=context
    _persistent=BrowserType.launch_persistent_context
    def persistent(self,*args,**kwargs):
        obj=_persistent(self,*args,**kwargs);obj.add_init_script(init);return obj
    BrowserType.launch_persistent_context=persistent

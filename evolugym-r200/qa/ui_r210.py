"""Interações explícitas com controles recolhíveis da R210; nenhum estado interno é alterado."""
from playwright.sync_api import expect
def open_catalog(page,context):
    picker=page.locator('[data-eg-catalog-picker="'+context+'"]')
    if context=='prescricao' and not picker.is_visible():
        page.get_by_role('button',name='+ Exercício',exact=True).click()
    expect(picker).to_be_visible()
    return picker
def presc_action(page,name,exact=True):
    if name in ('+ Nova ficha','Salvar nova versão','PDF A4'):
        details=page.locator('.eg-presc-more-actions')
        if details.count() and details.get_attribute('open') is None:
            details.locator('summary').click()
    action=page.get_by_role('button',name=name,exact=exact)
    expect(action).to_be_visible()
    return action
def create_student(page,method='click'):
    """Fluxos canônicos de cadastro confirmam apenas o aviso de homônimo autorizado pela massa."""
    unknown=[]
    def on_dialog(dialog):
        if 'nome semelhante' in dialog.message:dialog.accept()
        else:unknown.append(dialog.message);dialog.dismiss()
    page.on('dialog',on_dialog)
    try:
        getattr(page.get_by_role('button',name='Cadastrar aluno'),method)()
        # O aviso pode depender de consulta persistente assíncrona.
        expect(page.get_by_text('Aluno cadastrado com sucesso.',exact=True)).to_be_visible()
        assert not unknown,unknown
    finally:page.remove_listener('dialog',on_dialog)

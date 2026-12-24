"""Capture o arquivo efetivo exposto pela interface; formatos legados continuam sendo impressão HTML."""
from pathlib import Path
from playwright.sync_api import expect
import subprocess
def capture_report(page,button,file,method='click'):
    file=Path(file)
    native='Aderência' in button.inner_text() or 'Performance' in button.inner_text()
    action=getattr(button,method)
    if native:
        action()
        modal=page.locator('[data-eg-pdf-preview-modal=true]')
        expect(modal).to_be_visible()
        body=modal.frame_locator('iframe').locator('body').inner_text()
        with page.expect_download() as d: modal.get_by_role('button',name='Baixar PDF',exact=True).click()
        d.value.save_as(file)
        assert file.read_bytes().startswith(b'%PDF-')
        modal.get_by_role('button',name='Fechar',exact=True).click()
    else:
        with page.expect_popup() as pop: action()
        report=pop.value;report.wait_for_load_state();body=report.locator('body').inner_text()
        report.pdf(path=str(file),format='A4',print_background=True);report.close()
    pdftext=subprocess.check_output(['pdftotext','-layout',str(file),'-'],text=True)
    assert file.read_bytes().startswith(b'%PDF-') and pdftext.strip()
    return body,pdftext

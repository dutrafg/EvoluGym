"""Controles negativos dos contratos, não contabilizados como E2E do aplicativo."""
import unittest, tempfile, json
from pathlib import Path
from runner_r193 import Case,gate,load_manifest
ROOT=Path(__file__).resolve().parent
MANIFEST=load_manifest(ROOT/'EVOLUGYM-MANIFESTO-309.json')
class TestGate(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.root=Path(self.tmp.name)
        self.build=self.root/'app.html';self.build.write_text('cópia sintética de teste do gate')
        self.spec={'BASE-01':MANIFEST['BASE-01']}
    def tearDown(self): self.tmp.cleanup()
    def record(self,expected=1,observed=1):
        c=Case('BASE-01',self.spec,self.build,self.root);c.step('Comparação de controle numérica');c.equal('valor de controle',expected,observed);return c.finish()
    def check(self,records):return gate(self.spec,records,self.build,self.root)
    def test_faltante(self):self.assertEqual(self.check([])['decision'],'NO-GO')
    def test_nulo(self):self.assertEqual(self.record(None,None)['status'],'FAIL')
    def test_falha(self):self.assertEqual(self.check([self.record(1,2)])['decision'],'NO-GO')
    def test_duplicado(self):
        r=self.record();self.assertEqual(self.check([r,r])['decision'],'NO-GO')
    def test_hash_errado(self):
        r=self.record();self.build.write_text('mutante');self.assertEqual(self.check([r])['decision'],'NO-GO')
    def test_evidencia_ausente(self):
        r=self.record();(self.root/r['evidencePaths'][0]).unlink();self.assertEqual(self.check([r])['decision'],'NO-GO')
    def test_evidencia_trocada(self):
        r=self.record();r['evidenceCaseId']='BASE-02';self.assertEqual(self.check([r])['decision'],'NO-GO')
    def test_pass_literal(self):
        r=self.record(2,3);r['status']='PASS';self.assertEqual(self.check([r])['decision'],'NO-GO')
    def test_forma_valida_sem_go_automatico(self):self.assertEqual(self.check([self.record()])['decision'],'REVISÃO_INDEPENDENTE_NECESSÁRIA')
    def test_manifesto(self):self.assertEqual(len(MANIFEST),309)
if __name__=='__main__':unittest.main(verbosity=2)

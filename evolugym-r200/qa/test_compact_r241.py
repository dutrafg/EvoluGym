"""Compara os literais JSON originais e compactados usando o decodificador JS real."""
from pathlib import Path
import sys, re, json, subprocess, tempfile, hashlib, unittest
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'source'))
from compact_json_r241 import PATTERN, DECODER, compress
class CompactTest(unittest.TestCase):
    def test_equivalencia(self):
        base=(ROOT/'source/base_core_r165.html').read_text()
        app=(ROOT/'output/R241-CANDIDATA.html').read_text()
        source=[m[1] for m in PATTERN.finditer(base) if len(m[1])>=10000 and '\\' not in m[1] and '${' not in m[1]]
        packed=re.findall(r'JSON\.parse\(egR241DecodeJson\("([A-Za-z0-9+/=]+)",(\d+)\)\)',app)
        self.assertEqual(len(source),5);self.assertEqual(len(packed),5)
        for raw,(encoded,n) in zip(source,packed):
            fixture=json.dumps([encoded,int(n),raw],ensure_ascii=False)
            result=subprocess.run(['node','-e',DECODER+'''const [payload,n,raw]=JSON.parse(require('fs').readFileSync(0,'utf8'));const actual=egR241DecodeJson(payload,n);if(actual!==raw)throw Error('Bytes divergentes');require('assert').deepStrictEqual(JSON.parse(actual),JSON.parse(raw));console.log(Buffer.byteLength(actual));'''],input=fixture,text=True,capture_output=True,check=True)
            print('JSON preservado:',result.stdout.strip(),'bytes')
    def test_codec_fronteiras(self):
        data=[b'',b'a',b'x'*300,bytes(range(128))*1000,('Água ⇢ 💪 '*3000).encode(),b'abc'*50000]
        for raw in data:
            # teste de textos UTF-8 válidos com redundância e limites de buffer
            inp=json.dumps([compress(raw),len(raw),raw.decode('utf8')])
            subprocess.run(['node','-e',DECODER+'''const [s,n,raw]=JSON.parse(require('fs').readFileSync(0,'utf8'));require('assert').strictEqual(egR241DecodeJson(s,n),raw);'''],input=inp,text=True,check=True)
    def test_rejeita_corrompido(self):
        subprocess.run(['node','-e',DECODER+'''const a=require('assert');a.throws(()=>egR241DecodeJson('gAAA',4));a.throws(()=>egR241DecodeJson('AA==',1));a.throws(()=>egR241DecodeJson('',1));'''],check=True)
    def test_tamanho(self):
        baseline=(ROOT/'source/base_core_r165.html').stat().st_size  # Template versionado, presente no repositório.
        actual=(ROOT/'output/R241-CANDIDATA.html').stat().st_size
        self.assertLessEqual(actual,baseline*1.10)
        print('Bytes atuais:',actual,'limite:',int(baseline*1.10))
if __name__=='__main__':unittest.main()

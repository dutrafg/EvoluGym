const {test}=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../source/r180_modules/14_edx_csv_r238.js'),'utf8');
const ctx=vm.createContext({});
vm.runInContext(src.slice(0,src.indexOf('// Chave por origem'))+'\nthis.validate=validateAndCleanMeasures;',ctx);
test('branco não vira zero',()=>{const x=ctx.validate({peakForceN:'   ',restingHrBpm:'\t',asymmetryPct:0,weightKg:80});assert.equal(x.ok,true);assert.equal(x.measures.peakForceN,undefined);assert.equal(x.measures.restingHrBpm,undefined);assert.equal(x.measures.asymmetryPct,0);assert.equal(x.measures.weightKg,80);});
test('número finito cujo arredondamento transborda é rejeitado',()=>{assert.equal(ctx.validate({peakForceN:1e308}).ok,false);assert.equal(ctx.validate({unknown:1e308}).ok,false);});
test('medidas comuns e decimais não mudam',()=>{const x=ctx.validate({peakForceN:'321.1234',weightKg:82,bodyFatPct:null});assert.equal(x.ok,true);assert.equal(x.measures.peakForceN,321.123);assert.equal(x.measures.weightKg,82);assert.equal(x.measures.bodyFatPct,undefined);});
test('nega valores e chaves inválidas',()=>{assert.equal(ctx.validate({weightKg:'foo'}).ok,false);assert.equal(ctx.validate({weightKg:2}).ok,false);assert.equal(ctx.validate(JSON.parse('{"__proto__":1}')).ok,false);});

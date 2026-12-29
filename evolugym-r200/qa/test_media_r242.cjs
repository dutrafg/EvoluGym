const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os');
const src=fs.readFileSync(path.join(__dirname,'../source/r180_modules/15_media_r242.js'),'utf8');
function setup({offline=false,failStorage=false}={}) {
  const rows=new Map();let calls=0;
  const cache={match:async u=>rows.has(u)?rows.get(u).clone():undefined,keys:async()=>[...rows.keys()],delete:async u=>rows.delete(u),put:async(u,r)=>{if(failStorage)throw Error('quota');rows.set(u,r.clone())}};
  const context=vm.createContext({URL,Response,Blob,location:{href:'https://example.com/index.html#/treino',protocol:'https:',hostname:'example.com'},document:{querySelector:()=>true},caches:{open:async()=>cache},fetch:async u=>{calls++;if(offline)throw Error('offline');return new Response('fixture-sintetica',{headers:{'content-type':u.endsWith('.mp4')?'video/mp4':'image/webp'}})}});
  vm.runInContext(src+'\nthis.api={id:egR242MediaId,path:egR242MediaPath,load:egR242GetMedia,enabled:egR242MediaEnabled,ids:EG_R242_MEDIA_IDS};',context);
  return {context,rows,api:context.api,get calls(){return calls}};
}
test('inventário de 6554 IDs, sem cruzamento com personalizados, nem path traversal',()=>{const {api}=setup();assert.equal(api.ids.size,6554);assert.equal(api.id({id:'0001'}),'0001');assert.equal(api.id({id:'0001',isCustom:true}),null);assert.equal(api.id({id:'0001',catalogId:null}),null);assert.equal(api.path('../0001','video'),null);assert.equal(api.path('0001','video'),'./catalogue/media/clip/0001.mp4');assert.equal(api.path('0001','image'),'./catalogue/media/still/0001.webp');assert.equal(api.path('0001','other'),null)});
test('carregamento só ao solicitar; cache reutilizado sem rede e bytes intactos',async()=>{const s=setup();assert.equal(s.calls,0);const a=await s.api.load('0001','video');assert.equal(a.offline,true);assert.equal(await a.blob.text(),'fixture-sintetica');s.context.fetch=async()=>{throw Error('offline')};const b=await s.api.load('0001','video');assert.equal(await b.blob.text(),'fixture-sintetica');assert.equal(s.calls,1)});
test('erro HTTP ou HTML nunca entra no cache',async()=>{const s=setup();s.context.fetch=async()=>new Response('404',{status:404});await assert.rejects(s.api.load('0001','video'));s.context.fetch=async()=>new Response('<html>',{headers:{'content-type':'text/html'}});await assert.rejects(s.api.load('0001','video'));assert.equal(s.rows.size,0)});
test('reprodução online continua com quota indisponível',async()=>{const s=setup({failStorage:true});const a=await s.api.load('0001','video');assert.equal(a.offline,false);assert.equal(a.blob.size,17)});
test('cache limitado a 48 entradas; sem crescimento indefinido',async()=>{const s=setup();for(const id of [...s.api.ids].slice(0,55))await s.api.load(id,'video');assert.equal(s.rows.size,48)});
test('portátil não ativa mídia de origem remota',()=>{const s=setup();s.context.location.protocol='file:';assert.equal(s.api.enabled(),false)});
test('staging preserva bytes e só inclui a estrutura autorizada',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eg-r242-'));
 try{
 const files=['index.html','sw.js','manifest.webmanifest','NOTICE.md','catalogue/media/NOTICE.md','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/icon.svg','catalogue/media/clip/0001.mp4','catalogue/media/still/0001.webp','private-fixture.json'];
 for(const f of files){const p=path.join(dir,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,'sintético '+f)}
 const {stage}=require('../../scripts/eg-r242-stage-pwa.cjs');
 assert.deepEqual(stage(dir,path.join(dir,'dist-pwa'),1),{clips:1,stills:1});
 assert.deepEqual(fs.readFileSync(path.join(dir,'dist-pwa/catalogue/media/clip/0001.mp4')),fs.readFileSync(path.join(dir,'catalogue/media/clip/0001.mp4')));
 assert.equal(fs.existsSync(path.join(dir,'dist-pwa/private-fixture.json')),false);
 assert.throws(()=>stage(dir,path.join(dir,'dist-pwa'),2),/Inventário incompleto/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

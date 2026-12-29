// R242: publica apenas a PWA e as mídias originais deste fork não comercial.
// Não baixa, transforma ou redistribui os arquivos fora da estrutura licenciada.
const fs=require('node:fs'), path=require('node:path');
function stage(root,dest,expected=6554) {
  root=path.resolve(root);dest=path.resolve(dest);
  if(dest!==path.join(root,'dist-pwa')) throw Error('Destino inválido.');
  if(fs.existsSync(dest))fs.rmSync(dest,{recursive:true,force:true});
  fs.mkdirSync(dest,{recursive:true});
  function copy(rel) {
    const input=path.join(root,rel), output=path.join(dest,rel);
    if(!fs.lstatSync(input).isFile())throw Error('Arquivo inválido: '+rel);
    fs.mkdirSync(path.dirname(output),{recursive:true});fs.copyFileSync(input,output);
  }
  for(const rel of ['index.html','sw.js','manifest.webmanifest','NOTICE.md','catalogue/media/NOTICE.md','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/icon.svg'])copy(rel);
  const sets={};
  for(const [folder,ext] of [['clip','mp4'],['still','webp']]){
    const rel='catalogue/media/'+folder;
    const entries=fs.readdirSync(path.join(root,rel),{withFileTypes:true}).filter(x=>x.isFile()&&new RegExp('^[0-9]{4,6}\\.'+ext+'$').test(x.name));
    if(entries.length!==expected)throw Error('Inventário incompleto '+folder+': '+entries.length);
    sets[folder]=new Set(entries.map(x=>x.name.split('.')[0]));
    for(const x of entries)copy(rel+'/'+x.name);
  }
  if([...sets.clip].some(id=>!sets.still.has(id)))throw Error('Inventário imagem/vídeo divergente.');
  return {clips:sets.clip.size,stills:sets.still.size};
}
module.exports={stage};
if(require.main===module)console.log('PWA R242 — mídias originais:',stage(process.cwd(),path.join(process.cwd(),'dist-pwa')));

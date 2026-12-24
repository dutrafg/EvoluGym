/* Transformação determinística das asserções legadas da R200.
 * Executar uma vez sobre a base R200 oficial: npm install acorn@8.15.0 acorn-walk@8.3.4.
 * O HTML gerado fica no código-fonte; a compilação Python continua sem dependências.
 * Apenas o runner histórico e as asserções sintéticas são modificados. */
const fs=require('node:fs');
const acorn=require('acorn'), walk=require('acorn-walk');
const file=process.argv[2], helper=fs.readFileSync(process.argv[3],'utf8');
if(!file||!helper)throw new Error('Informe HTML base e helper');
const html=fs.readFileSync(file,'utf8'), tag='<script type="module">';
const start=html.indexOf(tag)+tag.length,end=html.lastIndexOf('</script>');
const src=html.slice(start,end);
if(src.includes('egR205Observe'))throw new Error('Base já instrumentada');
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'module'});
const edits=[]; const targets=new Set(['D9','G7','g9','J7','c9','e9']);
const comparisons=new Set(['===','!==','==','!=','>','>=','<','<=']);
const raw=n=>src.slice(n.start,n.end);
function measured(n){
 if(n.type==='LogicalExpression')return '('+measured(n.left)+n.operator+measured(n.right)+')';
 if(n.type==='UnaryExpression'&&n.operator==='!')return '(!'+measured(n.argument)+')';
 if(n.type==='BinaryExpression'&&comparisons.has(n.operator))return 'egR205Compare('+[JSON.stringify(raw(n)),JSON.stringify(n.operator),'('+raw(n.left)+')','('+raw(n.right)+')'].join(',')+')';
 return 'egR205Observe('+JSON.stringify(raw(n))+',('+raw(n)+'))';
}
let nassert=0;
walk.simple(ast,{
 CallExpression(n){
  if(n.callee.type!=='Identifier'||!targets.has(n.callee.name))return;
  if(n.arguments.length!==1||n.arguments[0].type==='SpreadElement')throw Error('assertion shape');
  const a=n.arguments[0];
  edits.push([a.start,a.end,'egR205Assert('+JSON.stringify(raw(a))+','+measured(a)+')']);nassert++;
 },
 FunctionDeclaration(n){
  if(n.id?.name==='W7'){
   edits.push([n.start,n.end,helper+'\nasync function W7(e,t){return egR205RunLegacy(e,t)}']);
  }else if(['p9','U7'].includes(n.id?.name)){
   edits.push([n.start,n.end,'async function '+n.id.name+'(e){let rejeitado=false;try{await e()}catch{rejeitado=true}egR205RecordRejection(rejeitado);if(!rejeitado)throw Error(`EXPECTED_REJECTION`)}']);
  }
 }
});
if(nassert<148)throw Error('Número inesperado de asserções: '+nassert);
for(const [a,b,r] of edits.sort((a,b)=>b[0]-a[0])){ /* aplicado abaixo */ }
let patched=src;for(const [a,b,r] of edits.sort((a,b)=>b[0]-a[0]))patched=patched.slice(0,a)+r+patched.slice(b);
acorn.parse(patched,{ecmaVersion:'latest',sourceType:'module'});
fs.writeFileSync(file,html.slice(0,start)+patched+html.slice(end));
console.log('Asserções instrumentadas:',nassert,'alterações:',edits.length);

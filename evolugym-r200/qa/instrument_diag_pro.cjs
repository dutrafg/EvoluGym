const fs=require('fs'),acorn=require('acorn'),walk=require('acorn-walk');
const file=process.argv[2],s=fs.readFileSync(file,'utf8'),ast=acorn.parse(s,{ecmaVersion:'latest',sourceType:'module'});
const edits=[],cmp=new Set(['===','!==','==','!=','>','>=','<','<=']);
const raw=n=>s.slice(n.start,n.end);
function measured(n){
 if(n.type==='LogicalExpression')return '('+measured(n.left)+n.operator+measured(n.right)+')';
 if(n.type==='UnaryExpression'&&n.operator==='!')return '(!'+measured(n.argument)+')';
 if(n.type==='BinaryExpression'&&cmp.has(n.operator))return 'egR205Compare('+[JSON.stringify(raw(n)),JSON.stringify(n.operator),'('+raw(n.left)+')','('+raw(n.right)+')'].join(',')+')';
 return 'egR205Observe('+JSON.stringify(raw(n))+',('+raw(n)+'))';
}
walk.ancestor(ast,{IfStatement(n,anc){
 if(!anc.some(x=>x.type==='CallExpression'&&x.callee.type==='Identifier'&&x.callee.name==='runCheck'))return;
 const cons=n.consequent;
 if(cons.type!=='ThrowStatement'&&!(cons.type==='BlockStatement'&&cons.body.some(y=>y.type==='ThrowStatement')))return;
 const x=n.test;edits.push([x.start,x.end,'!egR205Assert('+JSON.stringify('Não deve ocorrer: '+raw(x))+',!'+measured(x)+')']);
}});
let out=s;for(const[a,b,r]of edits.sort((a,b)=>b[0]-a[0]))out=out.slice(0,a)+r+out.slice(b);acorn.parse(out,{ecmaVersion:'latest',sourceType:'module'});fs.writeFileSync(file,out);console.log('Condições Pro instrumentadas:',edits.length);

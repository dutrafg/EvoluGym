/* R201–R205: captura somente valores escalares seguros, de fixtures sintéticas.
   Não serializa objetos, identificadores, nomes, formulários ou dados do proprietário. */
let egR205LegacyContext=null;
let egR205LegacyQueue=Promise.resolve();
let egR205DiagnosticSignal=null;
function egR205SafeValue(v){
 if(v===null||typeof v==='boolean')return v;
 if(typeof v==='number')return Number.isFinite(v)?v:String(v);
 if(typeof v==='string'){
   // Enumerações não pessoais são úteis na evidência; demais strings não são exportadas.
   if(/^(kg|lb|km|mi|PASS|FAIL|WARN|SKIPPED|MANUAL|BLOCKED|fulfilled|rejected|legacy|complete|completed|cancelled|canceled|draft|active|archived|straight|drop|backoff|pyramid|restpause|superset|undefined|null|[0-9]{4}-[0-9]{2}-[0-9]{2})$/.test(v))return v;
   return {tipo:'texto',comprimento:v.length};
 }
 if(Array.isArray(v))return {tipo:'lista',quantidade:v.length};
 if(v===undefined)return 'undefined';
 return {tipo:typeof v};
}
function egR205Record(record){let c=egR205LegacyContext;if(!c)return;c.total++;if(c.assertions.length<300)c.assertions.push(record);}
function egR205Compare(expression,operator,actual,expected){
 let result;
 switch(operator){case '===':result=actual===expected;break;case '!==':result=actual!==expected;break;case '==':result=actual==expected;break;case '!=':result=actual!=expected;break;case '>':result=actual>expected;break;case '>=':result=actual>=expected;break;case '<':result=actual<expected;break;case '<=':result=actual<=expected;break;default:throw Error('Operador diagnóstico inválido');}
 egR205Record({tipo:'comparação',expressão:expression,operador:operator,esperado:egR205SafeValue(expected),observado:egR205SafeValue(actual),resultado:Boolean(result)});return result;
}
function egR205Observe(expression,value){egR205Record({tipo:'predicado',expressão:expression,observado:egR205SafeValue(value),resultado:Boolean(value)});return value;}
function egR205Assert(expression,value){egR205Record({tipo:'asserção',expressão:expression,esperado:true,observado:Boolean(value),resultado:Boolean(value)});return value;}
function egR205RecordRejection(value){egR205Record({tipo:'asserção',expressão:'Entrada inválida deve ser rejeitada',esperado:true,observado:value,resultado:value});}
async function egR205RunLegacy(id,fn){
 // Serializar para que duas execuções não misturem evidências nem alterem bancos temporários concorrentes.
 const old=egR205LegacyQueue;let release;egR205LegacyQueue=new Promise(r=>release=r);await old;
 const started=performance.now(),c={assertions:[],total:0};egR205LegacyContext=c;
 try{
  if(egR205DiagnosticSignal?.aborted)return {id,status:'SKIPPED',ms:0,detail:'Cancelado antes da verificação',assertions:[]};
  let error=null;try{await fn()}catch(e){error=['ASSERTION','EXPECTED_REJECTION'].includes(e?.message)?e.message:typeof e?.name==='string'&&/^[A-Za-z]+Error$/.test(e.name)?e.name:'EXCEPTION';}
  let assertions=c.assertions.filter(a=>a.tipo==='asserção');
  let status=error||assertions.some(a=>!a.resultado)?'FAIL':assertions.length?'PASS':'WARN';
  return {id,status,ms:Math.round(performance.now()-started),code:error,assertions:c.assertions,assertionCount:assertions.length,traceCount:c.total,expected:assertions.map(a=>a.expressão).join(' | '),detail:assertions.length?assertions.map(a=>a.expressão+' → '+String(a.observado)).join(' | '):'Nenhuma asserção executada; evidência insuficiente.',procedure:'Executar o teste sintético legado e avaliar as condições individuais'};
 }finally{egR205LegacyContext=null;release();}
}

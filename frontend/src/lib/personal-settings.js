import { numberField } from './personal-session.js'
export const DEFAULTS=Object.freeze({sets:3,reps:10,rest:90,warmupSets:1,trainer:'',cref:'',place:''})
const KEY='evolugym-personal-settings-v1'
/** Preserva o histórico; valida somente preferências de novas fichas e cabeçalho do PDF. */
export function validateSettings(value){
  const clean={}
  for(const [key,limit] of [['trainer',100],['cref',50],['place',100]]){
    const text=value?.[key];if(typeof text!=='string'||text.length>limit)throw new Error('Indique dados profissionais válidos.')
    clean[key]=text.trim()
  }
  for(const [key,min,max] of [['sets',1,20],['reps',1,100],['rest',0,900],['warmupSets',0,5]])clean[key]=numberField(value?.[key],min,max,true)
  return clean
}
export function readSettings(storage){
  try {const value=(storage??globalThis.localStorage)?.getItem(KEY);return value?validateSettings(JSON.parse(value)):{...DEFAULTS}}
  catch{return {...DEFAULTS}}
}
export function saveSettings(value,storage=globalThis.localStorage){
  const result=validateSettings(value);if(!storage)throw new Error('Armazenamento indisponível.')
  storage.setItem(KEY,JSON.stringify(result));return result
}

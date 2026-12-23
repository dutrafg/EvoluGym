// Catálogo editorial: nomes de academia no Brasil, IDs técnicos estáveis para não perder históricos.
import entries from './evolugym-catalogue.json' with { type: 'json' }

export const PERSONAL_CATALOGUE = Object.freeze(entries.map(e=>Object.freeze({...e,secondary:Object.freeze(e.secondary)})))
export const CATALOGUE_GROUPS = Object.freeze([...new Set(PERSONAL_CATALOGUE.map(e=>e.group))])
const byId=new Map(PERSONAL_CATALOGUE.map(e=>[e.id,e]))
/** Busca sem acentos e por qualquer palavra do nome, equipamento ou grupo muscular. */
export const normalizeExercise = value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,' ').trim()
const index=PERSONAL_CATALOGUE.map(entry=>({entry,text:normalizeExercise([entry.name,entry.group,entry.equipment,...entry.secondary].join(' '))}))
export function searchCatalogue(query='',group='') {
  const terms=normalizeExercise(query).split(' ').filter(Boolean)
  return index.filter(({entry,text})=>(!group||entry.group===group)&&terms.every(term=>text.includes(term))).map(({entry})=>entry)
}
export const catalogueEntry = id=>byId.get(id)
export const catalogueNames = ()=>Object.fromEntries(PERSONAL_CATALOGUE.map(e=>[e.id,e.name]))

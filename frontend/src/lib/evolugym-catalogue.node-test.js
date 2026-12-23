import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PERSONAL_CATALOGUE,CATALOGUE_GROUPS,catalogueEntry,normalizeExercise,searchCatalogue,catalogueNames} from './evolugym-catalogue.js'

test('500 IDs e nomes normalizados únicos',()=>{
  assert.equal(PERSONAL_CATALOGUE.length,500)
  assert.equal(new Set(PERSONAL_CATALOGUE.map(e=>e.id)).size,500)
  assert.equal(new Set(PERSONAL_CATALOGUE.map(e=>normalizeExercise(e.name))).size,500)
})
test('15 grupos e metadados completos',()=>{
  assert.equal(CATALOGUE_GROUPS.length,15)
  for(const e of PERSONAL_CATALOGUE) assert.ok(e.id&&e.name&&e.equipment&&e.group&&Array.isArray(e.secondary))
})
test('busca sem acento e em qualquer ordem',()=>assert.ok(searchCatalogue('halteres biceps').some(e=>e.id==='0294')))
test('cadeiras flexora e extensora não se confundem',()=>{assert.equal(catalogueEntry('0599').name,'Cadeira flexora');assert.equal(catalogueEntry('0585').name,'Cadeira extensora')})
test('agachamento taça e leg press preservam IDs',()=>{assert.equal(catalogueEntry('1760').name,'Agachamento taça com halter');assert.equal(catalogueEntry('2224').name,'Leg press 45°')})
test('filtro de grupo muscular',()=>{assert.equal(searchCatalogue('','Peitoral').length,50);assert.equal(searchCatalogue('','Costas').length,68)})
test('consulta sem resultado não retorna catálogo inteiro',()=>assert.equal(searchCatalogue('zxyw987').length,0))
test('nomes para PDF usam IDs originais',()=>assert.equal(catalogueNames()['0025'],'Supino reto com barra'))

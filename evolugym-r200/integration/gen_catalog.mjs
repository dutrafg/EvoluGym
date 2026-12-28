import fs from 'node:fs'
import {EXDB,EXALIAS} from './trainer/EvoluGym-Trainer/frontend/src/lib/exercises-data.js'
import names from './trainer/EvoluGym-Trainer/frontend/src/exercise-names/pt-BR.js'
import {PTBR_PERSONAL_DICTIONARY as dict} from './trainer/EvoluGym-Trainer/frontend/src/lib/ptbr-personal-dict.js'
const original=JSON.parse(fs.readFileSync('evidence/baseline/inventory.json')).catalog
const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase()
const eq={'assisted':'Máquina assistida','band':'Elástico','barbell':'Barra','body weight':'Peso corporal','bosu ball':'Bosu','cable':'Polia','dumbbell':'Halter','elliptical machine':'Elíptico','ez barbell':'Barra W','hammer':'Martelo','kettlebell':'Kettlebell','landmine':'Landmine','leverage machine':'Máquina','macebell':'Macebell','massage ball':'Bola','medicine ball':'Medicine ball','olympic barbell':'Barra','resistance band':'Elástico','roller':'Rolo','rope':'Corda','sandbag':'Saco de areia','skierg machine':'Ski ergômetro','sled machine':'Trenó','smith machine':'Smith','stability ball':'Bola suíça','stationary bike':'Bicicleta','stepmill machine':'Escada','suspension trainer':'Suspensão','tire':'Pneu','trap bar':'Barra hexagonal','upper body ergometer':'Ergômetro de braços','weight plate':'Anilha','weighted':'Com peso','wheel roller':'Roda abdominal'}
const muscle={'abdominals':'Abdômen','abs':'Abdômen','core':'Abdômen','lower abs':'Abdômen','obliques':'Abdômen','abductors':'Adutores e abdutores','adductors':'Adutores e abdutores','inner thighs':'Adutores e abdutores','groin':'Adutores e abdutores','biceps':'Bíceps','brachialis':'Bíceps','triceps':'Tríceps','chest':'Peitoral','upper chest':'Peitoral','pectorals':'Peitoral','front delts':'Ombros','side delts':'Ombros','rear delts':'Ombros','rotator cuff':'Ombros','lats':'Costas','latissimus dorsi':'Costas','upper back':'Costas','rhomboids':'Costas','lower back':'Lombar','spine':'Lombar','trapezius':'Trapézio','traps':'Trapézio','glutes':'Glúteos','quadriceps':'Quadríceps','quads':'Quadríceps','hamstrings':'Posteriores de coxa','calves':'Panturrilhas','soleus':'Panturrilhas','forearms':'Antebraços','grip muscles':'Antebraços','wrist extensors':'Antebraços','wrist flexors':'Antebraços','wrists':'Antebraços','cardiovascular system':'Cardiovascular'}
const allow=new Set(['strength','calisthenics','cardio','isometric','olympic','plyometrics'])
const ids=new Set(original.map(x=>EXALIAS[x.id]||x.id)),keys=new Set(original.map(e=>[norm(e.name),norm(e.equipment),norm(e.muscle)].join('|')))
const rows=[],stats={trainer:EXDB.length,curated:original.length,skippedId:0,skippedDup:0,skippedMode:0,skippedName:0}
for(const e of EXDB){
 if(ids.has(e.id)){stats.skippedId++;continue}
 if(!allow.has(e.cat)){stats.skippedMode++;continue}
 const n=dict[e.id]?.ptBR||names[e.id];if(!n){stats.skippedName++;continue}
 const group=e.cat==='cardio'?'Cardiovascular':muscle[e.tg]||muscle[e.mg]||'Outros',equipment=eq[e.eq]||'Outro'
 const name=n[0].toLocaleUpperCase('pt-BR')+n.slice(1),key=[norm(name),norm(equipment),norm(group)].join('|')
 if(keys.has(key)){stats.skippedDup++;continue}
 keys.add(key);ids.add(e.id)
 const secondary=[...new Set((e.sm||[]).map(x=>muscle[x]).filter(x=>x&&x!==group))]
 rows.push([e.id,name,group,equipment,e.cat,secondary,e.n])
}
stats.added=rows.length
fs.writeFileSync('candidate/source/r180_modules/13_catalogo_ampliado_r233.js','// R233 — metadados factuais do catálogo canônico Trainer R100, AGPL-3.0; sem imagens, animações, URLs ou instruções proprietárias.\n// IDs existentes e aliases históricos permanecem intocados.\nconst EG_PRO_TRAINER_CATALOG_ROWS='+JSON.stringify(rows)+';\n')
fs.writeFileSync('evidence/catalog-expansion.json',JSON.stringify(stats,null,2))
console.log(stats)

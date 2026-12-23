// Adaptador fino: os cálculos, formatos e PDF continuam sendo os originais do openGym.
import { searchCatalogue, catalogueEntry } from './evolugym-catalogue.js'
import ptNames from '../exercise-names/pt-BR.js'
import { builtinById, isCardio, isHold, isDistanceEx, isOneLimb, isAssisted, isBodyweightEq, defaultIncrement } from './exercises.ts'
import { exerciseNameText, todayISO, localTZ } from './format.ts'
import { buildSets, applyIntensifierPlan, sessionVolume } from './history.ts'
import { applyBackoff, applyBackoffReps } from './backoff.js'
import { buildCompletedWorkout, sessionPrs } from './finish-workout.ts'
import { reportData } from './report.js'
import { reportPrintHTML } from './report-print.js'
import { printDocument, esc } from './print-doc.js'
import { freshState } from '../store/useStore.js'
import { planFields, endPersonalRest, validReportPeriod, canFinishWorkout, isWorkSet } from './personal-session.js'

/** MVP de musculação bilateral por repetições; nunca trata cardio ou unilateral como série comum. */
export function personalExerciseAllowed(id) {
  const e = builtinById(id)
  return !!e && !isCardio(e) && !isHold(e) && !isDistanceEx(e) && !isOneLimb(e) && !isAssisted(e)
}

/** Pesquisa somente os 500 itens escolhidos, sem mídias ou exercícios de outros perfis. */
export function personalSearch(query) {
  if (!query.trim()) return []
  return searchCatalogue(query).filter(e => personalExerciseAllowed(e.id))
}
// ID antigo fora da seleção continua legível e válido para treino e backup.
export const personalExerciseName = id => catalogueEntry(id)?.name || ptNames[id] || exerciseNameText(builtinById(id)) || id

/** Converte a prescrição da tela em um slot original, sem duplicar algoritmos. */
export function personalSlot(input, options) {
  if (!personalExerciseAllowed(input.id)) throw new Error('Selecione um exercício compatível.')
  const cfg = planFields(input, options)
  return { ...cfg, id: input.id, ...(isBodyweightEq(input.id) ? { bodyweight: true } : {}) }
}

/** Parte dos defaults vazios do motor e injeta exclusivamente o histórico do aluno. */
function engineState(state) {
  return { ...freshState(), unit: 'kg', routines: state.routines, workouts: state.workouts.filter(canFinishWorkout),
    active: state.active, bodyweight: [], customEx: [], exWeights: {}, volumeWarmups: false }
}

/** Inicia uma sessão real com os construtores de séries do openGym. */
export function startPersonalWorkout(state, routine, now = Date.now()) {
  if (state.active || !routine?.ex?.length || !state.routines.some(r => r.id === routine.id))
    throw new Error('Finalize o treino atual ou escolha uma ficha válida.')
  const S = engineState(state)
  const entries = routine.ex.map(cfg => {
    if (!personalExerciseAllowed(cfg.id)) throw new Error('A ficha contém um exercício incompatível.')
    const step = defaultIncrement(cfg.id, 'kg') || 1
    let sets = buildSets(S, cfg, { rid: routine.id, useTarget: true, planReps: true, step })
    if (cfg.backoff) sets = applyBackoffReps(applyBackoff(sets, step, cfg.backoffPct), cfg.backoffReps)
    sets = applyIntensifierPlan(sets, cfg)
    return { id: cfg.id, rid: routine.id, target: { ...cfg }, sets }
  })
  return { ...state, active: { id: crypto.randomUUID(), d: todayISO(), name: routine.name,
    start: now, routineIds: [routine.id], entries, tz: localTZ(), personalRest: null } }
}

/** Finaliza somente o treino do aluno, usando PRs e volume calculados pelo motor original. */
export function finishPersonalWorkout(state, now = Date.now()) {
  if (!state.active) throw new Error('Nenhum treino em andamento.')
  if (!canFinishWorkout(state.active)) throw new Error('Registre ao menos uma série de trabalho antes de concluir.')
  const active = endPersonalRest(state.active, now)
  const S = engineState(state)
  const { prs } = sessionPrs(S, active.entries)
  const workout = buildCompletedWorkout(active, { end: now, prs })
  if (!canFinishWorkout(workout)) throw new Error('Registre ao menos uma série de trabalho antes de concluir.')
  for (const entry of workout.entries) { const sets=entry.sets.filter(isWorkSet); entry.topW=sets.length?Math.max(...sets.map(s=>s.w)):null }
  workout.vol = sessionVolume(workout, S)
  return { ...state, workouts: [...state.workouts, workout], active: null }
}

/** Calcula os indicadores do período usando o mesmo relatório do modo individual. */
export function recomputePersonalVolumes(state){
  const S=engineState(state)
  for(const workout of state.workouts)workout.vol=sessionVolume(workout,S)
}

export function personalReport(state, from, to) {
  validReportPeriod(from, to, todayISO())
  return reportData(engineState(state), { range: 'custom', from, to })
}

/** Gera o PDF pelo fluxo original de impressão, adicionando identificação e parecer escapados. */
export function personalReportHTML(state, student, fields) {
  if (state.studentId !== student.id) throw new Error('Identidade do relatório divergente.')
  const { from, to } = validReportPeriod(fields.from, fields.to, todayISO())
  const html = reportPrintHTML(engineState(state), { range: 'custom', from, to, owner: student.name, personalBrand:true })
  const details = '<section class="keep panel"><h3>Identificação profissional</h3><p>Personal: ' +
    esc(fields.trainer || '—') + ' · CREF: ' + esc(fields.cref || '—') + '</p><p>Estabelecimento: ' +
    esc(fields.place || '—') + '</p><h3>Parecer técnico</h3><p style="white-space:pre-wrap">' +
    esc(fields.note || '—') + '</p></section>'
  if(!html.includes('</header>'))throw new Error('Modelo de relatório incompatível.')
  return html.replace('</header>', ()=>'</header>' + details)
}

/** Solicita a caixa de impressão; não confirma que o usuário salvou um PDF. */
export function printPersonalReport(state, student, fields) {
  return printDocument(personalReportHTML(state, student, fields), 'EvoluGym - evolução - ' + student.name)
}

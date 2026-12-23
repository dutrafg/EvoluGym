// Estado e regras de edição do atendimento presencial, independentes do store individual.
export const PERSONAL_SCHEMA = 1

/** Estado vazio: um único proprietário e nenhum dado do perfil individual. */
export function emptyPersonalState(studentId) {
  return { schema: PERSONAL_SCHEMA, studentId, unit: 'kg', routines: [], workouts: [], active: null }
}

/** Recusa snapshots de outro aluno ou formato desconhecido. */
export function personalState(id, state) {
  if (state === null) return emptyPersonalState(id)
  if (state?.schema !== PERSONAL_SCHEMA || state.studentId !== id || state.unit !== 'kg' ||
      !Array.isArray(state.routines) || !Array.isArray(state.workouts) ||
      (state.active !== null && (!state.active || !Array.isArray(state.active.entries))))
    throw new Error('Estado de treinamento inválido ou pertencente a outro aluno.')
  return state
}

/** Normaliza valores de formulário, sem aceitar NaN, negativos ou campos em branco. */
export function numberField(value, min, max, integer = false) {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value.trim().replace(',', '.')) : NaN
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n)))
    throw new Error('Valor inválido. Verifique os campos numéricos.')
  return n
}

/** Valida uma prescrição de musculação, mantendo a representação de séries do openGym. */
export function planFields(input, {allowLegacyZeroDrop=false} = {}) {
  if (!['straight', 'drop', 'backoff'].includes(input.method)) throw new Error('Método inválido.')
  if(input.method==='backoff' && Number(input.sets)<2) throw new Error('Back-off set exige pelo menos duas séries.')
  const sets = numberField(input.sets, input.method === 'backoff' ? 2 : 1, 20, true)
  const reps = numberField(input.reps, 1, 100, true)
  const weight = numberField(input.weight, 0, 2000)
  const rest = numberField(input.rest, 0, 900, true)
  const warmupSets = numberField(input.warmupSets, 0, 5, true)
  const cfg = { sets, reps, weight, restSec: rest, warmupSets, mode: 'reps', prog: 'off' }
  if(input.method==='drop' && !allowLegacyZeroDrop && weight<=0) throw new Error('Drop-set exige carga inicial positiva.')
  if (input.method === 'drop') cfg.intensifier = { type: 'dropset', count: numberField(input.count, 1, 4, true), pct: numberField(input.pct, 5, 50), on: 'last' }
  if (input.method === 'backoff') {
    cfg.backoff = true
    cfg.backoffPct = 100 - numberField(input.pct, 5, 50)
    cfg.backoffReps = numberField(input.backReps, 1, 100, true)
    if (!(weight > 0)) throw new Error('Back-off set exige uma carga inicial positiva.')
  }
  return cfg
}

/** Registra o resultado real de uma série; as reduções pertencem à mesma série. */
export function recordedRow(row, draft, now = Date.now()) {
  const drops = (row.drops || []).map((_, i) => ({
    w: numberField(draft.drops?.[i]?.w, 0, 2000),
    r: numberField(draft.drops?.[i]?.r, 1, 100, true),
  }))
  return { ...row, w: numberField(draft.w, 0, 2000), r: numberField(draft.r, 1, 100, true),
    ...(drops.length ? { drops } : {}), done: true, at: row.done && row.at ? row.at : now }
}

/** Calcula o tempo restante a partir de um prazo persistido, inclusive após reabrir o app. */
export const restRemaining = (active, now = Date.now()) => Math.max(0, Math.ceil(((active?.personalRest?.until || 0) - now) / 1000))

/** Encerra o descanso e grava o intervalo medido no último registro. */
export function endPersonalRest(active, now = Date.now()) {
  const rest = active?.personalRest
  if (!rest) return active
  const entries = active.entries.map((entry, i) => i !== rest.entry ? entry : {
    ...entry, sets: entry.sets.map((row, j) => j !== rest.row ? row : {
      ...row, personalRestElapsedSec: Math.max(0, Math.round((now - rest.startedAt) / 1000)),
    }),
  })
  return { ...active, entries, personalRest: null }
}

/** Atualiza uma série e inicia descanso apenas na primeira conclusão, não em correções. */
export function recordPersonalSet(active, ei, si, draft, now = Date.now()) {
  const row = active?.entries?.[ei]?.sets?.[si]
  if (!row) throw new Error('Série não encontrada.')
  if (!row.done && active.personalRest) throw new Error('Encerre o descanso anterior antes de registrar outra série.')
  const done = recordedRow(row, draft, now)
  const sec = numberField(active.entries[ei].target.restSec ?? 90, 0, 900, true)
  const entries = active.entries.map((e, i) => i === ei ? {
    ...e, sets: e.sets.map((s, j) => j === si ? { ...done, personalRestPlannedSec: sec } : s),
  } : e)
  return { ...active, entries, personalRest: row.done ? active.personalRest : sec > 0 ? {
    entry: ei, row: si, startedAt: now, until: now + sec * 1000,
  } : null }
}

/** Verifica período real e limita o relatório para não travar com datas inválidas. */
export function validReportPeriod(from, to, today) {
  const valid = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s+'T00:00:00Z')) && new Date(s+'T00:00:00Z').toISOString().slice(0, 10) === s
  if (!valid(from) || !valid(to) || from > to || to > today || (Date.parse(to) - Date.parse(from)) / 86400000 > 366)
    throw new Error('Selecione um período válido de até 367 dias.')
  return { from, to }
}

/** Concluir somente quando há ao menos uma série confirmada nestes dados. */
export const isWorkRow = row=>!!row && row.phase!=='warmup' && !row.warmup
export const isWorkSet = row=>isWorkRow(row) && row.done===true
export function canFinishWorkout(active){return !!active?.entries?.some(e=>e.sets?.some(isWorkSet))}

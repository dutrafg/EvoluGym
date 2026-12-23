import { describe, expect, it } from 'vitest'
import { studentFields, saveStudentTraining } from './personal-local.js'

describe('cadastro local do Personal', () => {
  it('normaliza campos e ignora tentativa de alterar a identidade', () => {
    expect(studentFields({ name: ' Ana ', notes: ' Nota ', id: 'outra' })).toEqual({ name: 'Ana', notes: 'Nota' })
  })
  it.each(['', '   ', null, undefined, 123, 'x'.repeat(101)])('rejeita nome inválido: %s', name => {
    expect(() => studentFields({ name })).toThrow()
  })
  it('rejeita observações muito longas', () => {
    expect(() => studentFields({ name: 'Ana', notes: 'x'.repeat(1001) })).toThrow()
  })
  it('rejeita snapshots e revisões inválidos antes de acessar o banco', () => {
    for (const [rev, state] of [[-1, {}], [1.5, {}], [0, null], [0, []]]) {
      expect(() => saveStudentTraining('id', rev, state)).toThrow()
    }
  })
})

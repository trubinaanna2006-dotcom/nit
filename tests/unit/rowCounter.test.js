import { expect, it } from 'vitest'
import { canIncreaseRows, changeRows, parseRowGoal, rowProgress } from '../../src/rowCounter.js'

it.each([[0, 1, 1], [4, -1, 3], [0, -1, 0]])('счётчик %i при изменении %i даёт %i', (count, delta, expected) => {
  expect(changeRows(count, delta)).toBe(expected)
})

it.each([[0, 20, 0, true], [1, 20, 5, true], [20, 20, 100, false], [22, 20, 100, false], [22, null, null, true]])(
  'для %i рядов и цели %s показывает %s%% и доступность прибавления %s',
  (count, goal, progress, canIncrease) => {
    expect(rowProgress(count, goal)).toBe(progress)
    expect(canIncreaseRows(count, goal)).toBe(canIncrease)
  }
)

it('изменение и снятие цели меняют прогресс, сохраняя провязанные ряды', () => {
  const count = 5
  const raised = parseRowGoal(' 10 ')
  const lowered = parseRowGoal('4')
  const cleared = parseRowGoal('')
  expect(rowProgress(count, raised)).toBe(50)
  expect(rowProgress(count, lowered)).toBe(100)
  expect(canIncreaseRows(count, lowered)).toBe(false)
  expect(changeRows(count, -1)).toBe(4)
  expect(cleared).toBeNull()
  expect(canIncreaseRows(count, cleared)).toBe(true)
  expect(changeRows(count, 1)).toBe(6)
})

it.each(['0', '-1', '3.5', '2,5', '2e3', '9007199254740992'])('отклоняет цель %s', value => {
  expect(parseRowGoal(value)).toBeUndefined()
})

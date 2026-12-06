import { expect, it } from 'vitest'
import { analyzeComposition, careRecommendations } from '../../src/fiberCare.js'

const row = (fiber, percent, customName = '') => ({ fiber, percent, customName })

it.each([
  ['меринос и полиамид', [row('merino', '75'), row('polyamide', '25')], '5–10 минут', 'сухое полотенце'],
  ['акрил', [row('acrylic', '100')], '20–30 °C', 'Не отпаривайте'],
  ['шерсть и акрил', [row('wool', '80'), row('acrylic', '20')], '20–25 °C', 'Не отпаривайте'],
  ['хлопок', [row('cotton', '100')], 'лёгкими нажатиями', 'горизонтально'],
  ['вискоза', [row('viscose', '100')], 'Мокрая вискоза легко вытягивается', 'горизонтально'],
  ['шёлк', [row('silk', '100')], 'зависит от окраски и отделки', 'Если образец намочили'],
  ['мохер', [row('mohair', '100')], 'Трение может свалять ворс', 'не примять ворс'],
  ['четыре волокна', [row('linen', '20'), row('silk', '30'), row('wool', '25'), row('acrylic', '25')],
    'для шерсти и шёлка', 'разгладьте сгибы'],
  ['шерсть и лён', [row('wool', '70'), row('linen', '30')], '20–25 °C', 'Разгладьте влажные сгибы'],
  ['лён', [row('linen', '100')], 'воде комнатной температуры', 'разгладьте влажные сгибы'],
  ['неизвестное волокно', [row('other', '100', 'Неизвестная смесь')], 'по составу нельзя определить', 'Если образец намочили'],
])('%s: валидный состав даёт три инструкции без удалённых формулировок', (_name, rows, wash, dry) => {
  expect(analyzeComposition(rows)).toMatchObject({ complete: true, total: 100, difference: 0 })
  const advice = careRecommendations(rows)
  expect(advice).toEqual({ washing: expect.any(String), drying: expect.any(String), measuring: expect.any(String) })
  expect(advice.washing).toContain(wash)
  expect(advice.drying).toContain(dry)
  expect(advice.measuring).toContain('После полного высыхания измерьте ширину и высоту')
  const instructions = Object.values(advice).join(' ')
  expect(instructions).not.toMatch(/свяжите|связать|дополнительн[а-яё]*\s+образец|этикетк|ярлык|ускоренн|быстрая сушка|кратко погрузите связанный образец/iu)
})

it.each([
  [[row('wool', '25,5'), row('cotton', '74.5')], 100, 0, true],
  [[row('wool', '33.3333333334'), row('cotton', '66.6666666665')], 100, 0, true],
  [[row('wool', '90')], 90, 10, true],
  [[row('wool', '80'), row('cotton', '30')], 110, -10, true],
  [[row('wool', '101')], 101, -1, false],
  [[row('wool', '0')], 0, 100, false],
  [[row('wool', '-1')], 0, 100, false],
])('проверяет доли %j', (rows, total, difference, complete) => {
  expect(analyzeComposition(rows)).toMatchObject({ total, difference, complete })
})

it.each([
  [row('wool', '50'), row('wool', '50')],
  [row('silk', '50'), row('other', '50', ' ШЕЛК ')],
])('отмечает обе дублирующиеся строки (%j и %j)', (...rows) => {
  const { complete, errors } = analyzeComposition(rows)
  expect(complete).toBe(false)
  expect(errors.map(error => error.fiber)).toEqual([
    expect.stringContaining('уже указано'), expect.stringContaining('уже указано'),
  ])
})

it('не принимает незаполненную строку', () => {
  expect(analyzeComposition([row('', '')])).toMatchObject({
    complete: false,
    errors: [{ fiber: 'Укажите волокно.', percent: expect.stringContaining('больше 0') }],
  })
})

export const fields = [
  { key: 'stitches', label: 'Количество петель', whole: true },
  { key: 'width', label: 'Ширина образца, см' },
  { key: 'rows', label: 'Количество рядов', whole: true },
  { key: 'height', label: 'Высота образца, см' },
]

export const format = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: false,
})

export function parse(value, whole) {
  const pattern = whole ? /^\d+$/ : /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/
  const number = Number(value.replace(',', '.'))
  return pattern.test(value) && Number.isFinite(number) && number > 0
    && (!whole || Number.isSafeInteger(number)) ? number : null
}

function density(count, size) {
  if (count === null || size === null) return null
  const result = count / size * 10
  return Number.isFinite(result) && result > 0 ? result : null
}

export function sampleDensities(values) {
  const [stitches, width, rows, height] = fields.map(({ key, whole }) => (
    parse((values[key] ?? '').trim(), whole)
  ))
  return [density(stitches, width), density(rows, height)]
}

export function compareDensities(author, mine) {
  const comparable = author.map((value, index) => value !== null && mine[index] !== null)
  const [widthMatches, heightMatches] = author.map((value, index) => (
    comparable[index] && format.format(value) === format.format(mine[index])
  ))
  const bothMatch = widthMatches && heightMatches
  const widthDiffers = comparable[0] && !widthMatches
  const heightDiffers = comparable[1] && !heightMatches
  const denser = mine[0] > author[0]
  const moreRows = mine[1] > author[1]
  return { comparable, widthMatches, heightMatches, bothMatch, widthDiffers, heightDiffers, denser, moreRows }
}

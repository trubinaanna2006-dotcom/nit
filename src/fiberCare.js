export const fibers = {
  wool: { label: 'Шерсть' },
  merino: { label: 'Меринос' },
  cotton: { label: 'Хлопок' },
  linen: { label: 'Лён' },
  alpaca: { label: 'Альпака' },
  mohair: { label: 'Мохер' },
  silk: { label: 'Шёлк' },
  viscose: { label: 'Вискоза' },
  acrylic: { label: 'Акрил' },
  polyamide: { label: 'Полиамид' },
  polyester: { label: 'Полиэстер' },
  other: { label: 'Другое' },
}

export function analyzeComposition(rows) {
  const counts = new Map()
  let total = 0
  const fields = rows.map(({ fiber, customName, percent }) => {
    const name = fiber === 'other' ? customName.trim() : fibers[fiber]?.label
    const key = name?.normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g, ' ')
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
    const value = percent.trim()
    const amount = Number(value.replace(',', '.'))
    const positive = /^\d*[.,]?\d+$/.test(value) && Number.isFinite(amount) && amount > 0
    const validPercent = positive && amount <= 100
    if (positive) total += amount
    return { key, validPercent }
  })
  const errors = fields.map(({ key, validPercent }) => ({
    fiber: !key ? 'Укажите волокно.' : counts.get(key) > 1 ? 'Волокно уже указано. Измените существующую строку.' : '',
    percent: validPercent ? '' : 'Введите число больше 0 и до 100 включительно.',
  }))
  const complete = errors.every(({ fiber, percent }) => !fiber && !percent)
  const difference = 100 - total
  const balanced = Math.abs(difference) <= 1e-9
  return { errors, complete, total: balanced ? 100 : total, difference: balanced ? 0 : difference }
}

const measuring = 'После полного высыхания измерьте ширину и высоту образца в сантиметрах, не растягивая полотно. Внесите размеры в поля „Мой образец“ ниже. Количество петель и рядов возьмите из записей, сделанных при вязании.'

const woolWashing = 'Налейте в ёмкость прохладную воду (20–25 °C). Добавьте немного жидкого средства для шерсти без отбеливателей и ферментов, размешайте. Опустите образец на 5–10 минут, затем осторожно сжимайте его руками. Не трите и не выкручивайте. Прополощите водой примерно той же температуры.'
const woolDrying = 'Разложите влажный образец на полотенце, сверните вместе с ним в рулон и аккуратно прижмите, чтобы убрать лишнюю влагу. Затем разверните, переложите на сухое полотенце, расправьте без растягивания и оставьте до полного высыхания. Не сушите на батарее или горячим феном.'
const baseCareRules = [
  {
    fibers: ['wool', 'merino'],
    washing: woolWashing,
    drying: woolDrying,
  },
  {
    fibers: ['acrylic', 'polyamide', 'polyester'],
    washing: 'Налейте прохладную воду (20–30 °C) и разведите в ней немного жидкого средства для деликатных тканей. Погрузите образец и несколько раз мягко сожмите его руками без трения и выкручивания. Прополощите в чистой воде примерно той же температуры. Избегайте горячей воды.',
    drying: 'Сверните образец вместе с полотенцем в рулон и прижмите ладонями. Разверните, разложите образец горизонтально на сухом полотенце и выровняйте края без натяжения. Оставьте сохнуть при комнатной температуре вдали от батареи и горячего фена.',
  },
  {
    fibers: ['linen'],
    washing: 'Разведите немного жидкого средства для деликатных тканей в воде комнатной температуры. Промойте образец руками лёгкими нажатиями без трения и выкручивания. Прополощите чистой водой примерно той же температуры.',
    drying: 'Положите образец на полотенце, сверните в рулон и прижмите, чтобы убрать лишнюю воду. Переложите на сухое полотенце, разгладьте влажные сгибы ладонью и сушите горизонтально без натяжения, вдали от батареи и горячего воздуха.',
  },
  {
    fibers: ['cotton'],
    washing: 'Налейте воду комнатной температуры или слегка тёплую (20–30 °C). Размешайте немного жидкого средства для деликатных тканей. Постирайте образец вручную лёгкими нажатиями, без интенсивного трения и выкручивания. Прополощите чистой водой примерно той же температуры.',
    drying: 'Разложите образец на полотенце, сверните в рулон и прижмите, чтобы полотенце впитало лишнюю воду. Переложите на сухое полотенце и расправьте края без натяжения. Оставьте сохнуть горизонтально при комнатной температуре. Не кладите на батарею и не сушите горячим феном.',
  },
]

function sensitiveCare(selected) {
  const unknown = selected.size === 0 || [...selected].some(fiber => fiber === 'other' || !Object.hasOwn(fibers, fiber))
  const silk = selected.has('silk')
  const viscose = selected.has('viscose')
  const pile = selected.has('mohair') || selected.has('alpaca')
  if (!unknown && !silk && !viscose && !pile) return null

  const animalFiber = pile || selected.has('wool') || selected.has('merino')
  const detergent = silk && animalFiber ? 'для шерсти и шёлка' : silk ? 'для шёлка' : animalFiber ? 'для шерсти' : 'для деликатных тканей'
  const context = [
    unknown && 'Неизвестное волокно может изменить цвет или форму при намокании, поэтому по составу нельзя определить, подходит ли ему стирка.',
    silk && 'Реакция шёлка на воду зависит от окраски и отделки: он может полинять или потерять блеск.',
    viscose && 'Мокрая вискоза легко вытягивается.',
    pile && 'Трение может свалять ворс, а мокрое полотно легко растянуть.',
  ].filter(Boolean)
  const preparation = unknown || silk
    ? 'Если решите провести влажное ВТО, налейте прохладную воду без нагрева.'
    : 'Налейте прохладную воду.'
  const handling = [
    'Опустите образец в воду и несколько раз осторожно сожмите его ладонями, не растягивая полотно.',
    'Без замачивания, трения и выкручивания.',
    'Прополощите в чистой воде той же температуры, затем поднимите образец, поддерживая его снизу обеими руками.',
  ]
  const shape = selected.has('linen')
    ? 'Переложите на сухое полотенце, разгладьте сгибы ладонью и расправьте края без натяжения.'
    : 'Переложите на сухое полотенце и расправьте без натяжения.'
  return {
    washing: [...context, preparation, 'Размешайте в воде немного жидкого средства ' + detergent + '.', ...handling].join(' '),
    drying: [
      unknown || silk ? 'Если образец намочили, перенесите его на полотенце, поддерживая снизу.' : 'Перенесите влажный образец на полотенце, поддерживая снизу.',
      pile ? 'Сверните полотенце с образцом в свободный рулон и слегка прижмите ладонями, чтобы убрать воду и не примять ворс.' : 'Сверните полотенце с образцом в свободный рулон и слегка прижмите ладонями, чтобы убрать лишнюю воду.',
      shape,
      'Оставьте сохнуть горизонтально при комнатной температуре вдали от нагрева. Не подвешивайте мокрое полотно.',
    ].join(' '),
  }
}

export function careRecommendations(rows) {
  const selected = new Set(rows.map(({ fiber }) => fiber))
  const sensitive = sensitiveCare(selected)
  const base = sensitive ?? baseCareRules.find(rule => rule.fibers.some(fiber => selected.has(fiber)))
  const linen = baseCareRules.find(rule => rule.fibers.includes('linen'))
  const smoothLinen = !sensitive && base !== linen && selected.has('linen')
  const drying = smoothLinen ? base.drying + ' Разгладьте влажные сгибы ладонью, пока образец лежит на полотенце.' : base.drying
  return {
    washing: base.washing,
    drying: selected.has('acrylic') ? drying + ' Не отпаривайте образец.' : drying,
    measuring,
  }
}

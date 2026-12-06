import { CheckCircle, Info, Lightbulb } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useState } from 'react'
import FiberCare from './FiberCare.jsx'

const fields = [
  { key: 'stitches', label: 'Количество петель', whole: true },
  { key: 'width', label: 'Ширина образца, см' },
  { key: 'rows', label: 'Количество рядов', whole: true },
  { key: 'height', label: 'Высота образца, см' },
]

const format = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: false,
})

function parse(value, whole) {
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

function sampleDensities(values) {
  const [stitches, width, rows, height] = fields.map(({ key, whole }) => (
    parse((values[key] ?? '').trim(), whole)
  ))
  return [density(stitches, width), density(rows, height)]
}

function SampleFields({ group, values, pair, onChange }) {
  return (
    <div className="density-fields">
      {pair.map(field => {
        const value = values[field.key] ?? ''
        const invalid = Boolean(value.trim()) && parse(value.trim(), field.whole) === null
        const errorId = group + '-' + field.key + '-error'
        return (
          <div key={field.key}>
            <Label htmlFor={group + '-' + field.key}>{field.label}</Label>
              <Input
                id={group + '-' + field.key}
                autoComplete="off"
                inputMode={field.whole ? 'numeric' : 'decimal'}
                value={value}
                onChange={event => onChange(group, field, event.target.value)}
                aria-invalid={invalid}
                aria-describedby={invalid ? errorId : undefined}
              />
            {invalid && (
              <p id={errorId} className="error" role="alert">
                {field.whole ? 'Введите положительное целое число.' : 'Введите положительное число, например 8,5.'}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

function Feedback({ title, success, children }) {
  const Icon = success ? CheckCircle : Lightbulb
  return (
    <div className={'detail-feedback ' + (success ? 'detail-success' : 'detail-advice')}>
      <Icon size={18} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        {children}
      </div>
    </div>
  )
}

export default function DensityCalculator({ sample, authorSample, onSave, composition, onSaveComposition }) {
  const [values, setValues] = useState({ sample: sample ?? {}, authorSample: authorSample ?? {} })
  const [saveError, setSaveError] = useState(false)
  const author = sampleDensities(values.authorSample)
  const mine = sampleDensities(values.sample)
  const comparable = author.map((value, index) => value !== null && mine[index] !== null)
  const [widthMatches, heightMatches] = author.map((value, index) => (
    comparable[index] && format.format(value) === format.format(mine[index])
  ))
  const bothMatch = widthMatches && heightMatches
  const widthDiffers = comparable[0] && !widthMatches
  const heightDiffers = comparable[1] && !heightMatches
  const denser = mine[0] > author[0]
  const moreRows = mine[1] > author[1]

  function change(group, field, raw) {
    setValues(previous => ({
      ...previous,
      [group]: { ...previous[group], [field.key]: raw },
    }))
    const value = raw.trim()
    if (value && parse(value, field.whole) === null) return
    try {
      onSave(group, field.key, value)
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }

  return (
    <section className="detail-density">
      <Card className="detail-panel density-card">
        <h2 id="density-title">Сравнение плотности</h2>
        <p className="density-note">
          <Info size={16} aria-hidden="true" />
          Измеряйте образец после ВТО (стирки и высыхания). Уточните, как автор измерял плотность, чтобы сравнение было корректным.
        </p>
        <FiberCare composition={composition} onSave={onSaveComposition} />
        {['Петли / ширина', 'Ряды / высота'].map((title, index) => {
          const pair = fields.slice(index * 2, index * 2 + 2)
          return (
            <section className="density-section" key={title}>
              <h3>{title}</h3>
              <div className="density-columns">
                {[
                  { group: 'authorSample', label: 'По описанию автора', result: author[index] },
                  { group: 'sample', label: 'Мой образец', result: mine[index] },
                ].map(({ group, label, result }) => (
                  <div className="density-sample" key={group}>
                    <h4>{label}</h4>
                    <SampleFields group={group} values={values[group]} pair={pair} onChange={change} />
                    {result !== null && (
                      <p className="density-result">На 10 см: <strong>{format.format(result)} {index === 0 ? 'п.' : 'р.'}</strong></p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )
        })}
        {comparable.some(Boolean) && (
          <div className="density-conclusions" aria-label="Выводы и рекомендации">
            {bothMatch && (
              <Feedback key="both-match" success title="Вы попали в плотность!">
                <p>Плотность по петлям и рядам совпадает с описанием автора.</p>
              </Feedback>
            )}
            {!bothMatch && widthMatches && (
              <Feedback key="width-match" success title="Вы попали в плотность по ширине!">
                <p>Плотность по петлям совпадает с описанием автора.</p>
              </Feedback>
            )}
            {!bothMatch && heightMatches && (
              <Feedback key="height-match" success title="Вы попали в плотность по высоте!">
                <p>Плотность по рядам совпадает с описанием автора.</p>
              </Feedback>
            )}
            {(widthDiffers || heightDiffers) && (
              <Feedback key={widthDiffers && heightDiffers ? 'both-differ' : widthDiffers ? 'width-differs' : 'height-differs'} title={'Плотность не совпадает ' + (
                widthDiffers && heightDiffers ? 'по ширине и высоте' : widthDiffers ? 'по ширине' : 'по высоте'
              )}>
                {widthDiffers && <p>По ширине: изделие получится {denser ? 'уже' : 'шире'} при том же количестве петель.</p>}
                {heightDiffers && <p>По высоте: изделие получится {moreRows ? 'короче' : 'длиннее'} при том же количестве рядов.</p>}
                <p><strong>Что попробовать</strong></p>
                {widthDiffers && <p>Попробуйте спицы на 0,25–0,5 мм {denser ? 'толще' : 'тоньше'} и свяжите новый образец. Совпадение не гарантировано.</p>}
                {heightDiffers && <p>Если конструкция позволяет, ориентируйтесь на длину в сантиметрах и скорректируйте число рядов.</p>}
              </Feedback>
            )}
          </div>
        )}
        {saveError && <p className="error" role="alert">Не удалось сохранить параметры в браузере.</p>}
      </Card>
    </section>
  )
}

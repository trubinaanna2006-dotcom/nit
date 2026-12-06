import { useId, useState } from 'react'
import { ChevronDown, Droplets, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { analyzeComposition, careRecommendations, fibers } from './fiberCare.js'
import './FiberCare.css'

const blank = { fiber: '', customName: '', percent: '' }
const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 10 })

function CareAdvice({ rows }) {
  const { washing, drying, measuring } = careRecommendations(rows)
  return (
    <div className="fiber-advice">
      <h4>Как постирать образец</h4>
      <p>{washing}</p>
      <h4>Как высушить образец</h4>
      <p>{drying}</p>
      <h4>Как измерить плотность образца</h4>
      <p>{measuring}</p>
    </div>
  )
}

export default function FiberCare({ composition, onSave }) {
  const prefix = useId()
  const [rows, setRows] = useState(() => (
    (composition?.length ? composition : [blank]).map(row => ({ ...row, id: crypto.randomUUID() }))
  ))
  const [edited, setEdited] = useState(Boolean(composition?.length))
  const [saveError, setSaveError] = useState(false)
  const { errors, complete, total, difference } = analyzeComposition(rows)
  const showErrors = edited && (rows.length > 1 || Boolean(rows[0].fiber || rows[0].percent.trim()))

  function update(next) {
    setRows(next)
    setEdited(true)
    try {
      onSave(next.map(({ fiber, customName, percent }) => ({ fiber, customName, percent })))
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }

  function change(id, patch) {
    update(rows.map(row => row.id === id ? { ...row, ...patch } : row))
  }

  return (
    <details className="fiber-care">
      <summary>
        <Droplets size={18} aria-hidden="true" />
        <span>Как провести ВТО моего образца?</span>
        <ChevronDown className="fiber-chevron" size={18} aria-hidden="true" />
      </summary>
      <p className="fiber-note">Укажите состав пряжи — получите рекомендации по обработке образца перед измерением плотности.</p>
      <div className="fiber-rows" role="group" aria-label="Состав пряжи">
        {rows.map((row, index) => {
          const id = prefix + row.id
          const { fiber, percent } = errors[index]
          const fiberError = showErrors && fiber
          const percentError = showErrors && percent
          const custom = row.fiber === 'other'
          return (
            <div className="fiber-row" key={row.id} role="group" aria-label={`Волокно ${index + 1}`}>
              <div>
                <Label htmlFor={id}>Волокно</Label>
                <NativeSelect id={id} value={row.fiber} onChange={event => change(row.id, { fiber: event.target.value, customName: '' })}
                  aria-invalid={!custom && Boolean(fiberError)} aria-describedby={!custom && fiberError ? id + '-fiber-error' : undefined}>
                  <NativeSelectOption value="">Выберите</NativeSelectOption>
                  {Object.entries(fibers).map(([key, { label }]) => <NativeSelectOption key={key} value={key}>{label}</NativeSelectOption>)}
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor={id + '-percent'}>Доля, %</Label>
                <Input id={id + '-percent'} value={row.percent} inputMode="decimal" onChange={event => change(row.id, { percent: event.target.value })}
                  aria-invalid={Boolean(percentError)} aria-describedby={percentError ? id + '-percent-error' : undefined} />
              </div>
              {rows.length > 1 && (
                <Button className="fiber-remove" variant="outline" size="icon" type="button"
                  aria-label={`Удалить волокно ${index + 1}`} onClick={() => update(rows.filter(item => item.id !== row.id))}>
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
              {custom && (
                <div className="fiber-custom">
                  <Label htmlFor={id + '-custom'}>Название волокна</Label>
                  <Input id={id + '-custom'} value={row.customName} onChange={event => change(row.id, { customName: event.target.value })}
                    aria-invalid={Boolean(fiberError)} aria-describedby={fiberError ? id + '-fiber-error' : undefined} />
                </div>
              )}
              {fiberError && <p className="error fiber-field-error" id={id + '-fiber-error'}>{fiberError === 'Укажите волокно.' && custom ? 'Введите название волокна.' : fiberError}</p>}
              {percentError && <p className="error fiber-field-error" id={id + '-percent-error'}>{percentError}</p>}
            </div>
          )
        })}
      </div>
      <Button className="fiber-add" variant="outline" type="button" onClick={() => update([...rows, { ...blank, id: crypto.randomUUID() }])}>
        <Plus aria-hidden="true" />Добавить волокно
      </Button>
      <div className="fiber-total" aria-live="polite">
        <strong>{format.format(total)}% из 100%</strong>
        {showErrors && difference > 0 && <p>Осталось распределить {format.format(difference)}%.</p>}
        {showErrors && difference < 0 && <p className="error">Превышение на {format.format(-difference)}%.</p>}
        {showErrors && (!complete || difference !== 0) && <p>Укажите волокна без повторов и доведите сумму долей до 100%.</p>}
      </div>
      {saveError && <p className="error" role="alert">Не удалось сохранить состав в браузере.</p>}
      {complete && difference === 0 && <CareAdvice rows={rows} />}
    </details>
  )
}

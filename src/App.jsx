import { Pencil, Trash2 } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import './ProjectDetail.css'
import './Motion.css'
import { prefersReducedMotion, useScreenTransition, useSplashCompletion } from './motion.js'
import { useState } from 'react'
import { Login, Profile, sessionKey } from './Account.jsx'
import DensityCalculator from './DensityCalculator.jsx'
import Projects, { Brand, ProjectForm } from './Projects.jsx'

const rowPlural = new Intl.PluralRules('ru')
const rowForms = { one: 'ряд', few: 'ряда', many: 'рядов', other: 'рядов' }

function rowAmount(count) {
  return count + ' ' + rowForms[rowPlural.select(count)]
}

const storageKey = 'nit.projects'
const types = ['Носки', 'Шапка', 'Свитер', 'Шарф', 'Другое']

function readProjects() {
  try {
    const projects = JSON.parse(localStorage.getItem(storageKey))
    return Array.isArray(projects) ? projects : []
  } catch {
    return []
  }
}

function parameters(project) {
  return [
    project.type,
    project.yarn && 'Пряжа: ' + project.yarn,
    project.needles && 'Спицы: ' + project.needles + ' мм',
  ].filter(Boolean).join(' · ')
}

export default function App() {
  const [signedIn, setSignedIn] = useState(() => {
    try {
      return localStorage.getItem(sessionKey) === 'active'
    } catch {
      return false
    }
  })

  const [showSplash, setShowSplash] = useState(() => !prefersReducedMotion())
  const splashRef = useSplashCompletion(setShowSplash)
  const [screenRef, transition] = useScreenTransition()

  return (
    <>
      <div ref={screenRef} inert={showSplash}>
        {signedIn
          ? <ProjectWorkspace onLogout={() => transition(() => setSignedIn(false))} />
          : <Login onLogin={() => transition(() => setSignedIn(true))} />}
      </div>
      {showSplash && <div ref={splashRef} className="nit-splash" aria-hidden="true"><Brand /></div>}
    </>
  )
}

function ProjectWorkspace({ onLogout }) {
  const [projects, setProjects] = useState(readProjects)
  const [selected, setSelected] = useState(null)
  const [contentRef, transition] = useScreenTransition()

  function selectProject(project) {
    if (selected?.id === project?.id) {
      setSelected(project)
      return
    }
    transition(() => {
      setSelected(project)
      setCounterError(false)
      setGoalError('')
    })
  }
  const [errors, setErrors] = useState({})
  const [counterError, setCounterError] = useState(false)
  const [goalError, setGoalError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const counterProject = projects.find(project => project.id === selected?.id)
  const rowCount = counterProject?.rowCount ?? 0
  const rowGoal = counterProject?.rowGoal ?? null

  function saveRowGoal(event) {
    const value = event.currentTarget.value.trim()
    const goal = value === '' ? null : Number(value)
    if (value !== '' && (!/^\d+$/.test(value) || !Number.isSafeInteger(goal) || goal <= 0)) {
      setGoalError('Введите положительное целое число или оставьте поле пустым.')
      return
    }
    try {
      const nextProjects = readProjects().map(project => (
        project.id === selected.id ? { ...project, rowGoal: goal } : project
      ))
      localStorage.setItem(storageKey, JSON.stringify(nextProjects))
      setProjects(nextProjects)
      setGoalError('')
    } catch {
      setGoalError('Не удалось сохранить цель в браузере.')
    }
  }

  function changeRowCount(delta) {
    const nextProjects = readProjects().map(project => (
      project.id === selected.id
        && !(delta > 0 && project.rowGoal != null && (project.rowCount ?? 0) >= project.rowGoal)
        ? { ...project, rowCount: Math.max(0, (project.rowCount ?? 0) + delta) }
        : project
    ))
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextProjects))
      setProjects(nextProjects)
      setCounterError(false)
    } catch {
      setCounterError(true)
    }
  }

  function saveSampleField(group, key, value) {
    const nextProjects = readProjects().map(project => (
      project.id === selected.id
        ? { ...project, [group]: { ...project[group], [key]: value } }
        : project
    ))
    localStorage.setItem(storageKey, JSON.stringify(nextProjects))
    setProjects(nextProjects)
  }

  function saveComposition(fiberComposition) {
    const nextProjects = readProjects().map(project => (
      project.id === selected.id ? { ...project, fiberComposition } : project
    ))
    localStorage.setItem(storageKey, JSON.stringify(nextProjects))
    setProjects(nextProjects)
  }

  function changeFormOpen(open) {
    if (open) setErrors({})
    setFormOpen(open)
  }

  function saveProject(event, projectId) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = data.get('name').trim()
    const needles = data.get('needles').trim()
    const size = Number(needles.replace(',', '.'))
    const nextErrors = {}
    if (!name) nextErrors.name = 'Введите название изделия.'
    if (needles && (!/^\d+(?:[.,]\d+)?$/.test(needles) || !Number.isFinite(size) || size <= 0)) {
      nextErrors.needles = 'Введите положительное число, например 3,5.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    const details = {
      name,
      type: data.get('type'),
      yarn: data.get('yarn').trim(),
      needles,
    }
    const stored = readProjects()
    const existing = projectId ? stored.find(project => project.id === projectId) : null
    if (projectId && !existing) {
      setErrors({ storage: 'Проект не найден. Изменения не сохранены.' })
      return
    }
    const project = { ...(existing ?? { id: crypto.randomUUID() }), ...details }
    const nextProjects = existing
      ? stored.map(item => item.id === projectId ? project : item)
      : [project, ...stored]
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextProjects))
    } catch {
      setErrors({ storage: 'Не удалось сохранить проект в браузере. Попробуйте ещё раз.' })
      return
    }
    setFormOpen(false)
    setEditOpen(false)
    setProjects(nextProjects)
    selectProject(project)
  }

  function requestDelete(project) {
    setDeleteError('')
    setDeleteTarget(project)
  }

  function deleteProject(event) {
    event.preventDefault()
    const nextProjects = readProjects().filter(project => project.id !== deleteTarget.id)
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextProjects))
    } catch {
      setDeleteError('Не удалось удалить проект в браузере.')
      return
    }
    setProjects(nextProjects)
    setDeleteTarget(null)
    if (selected?.id === deleteTarget.id) selectProject(null)
  }

  return (
    <main className={selected ? 'project-detail' : 'cozy-projects'}>
      <Brand><Profile onLogout={onLogout} /></Brand>
      {selected ? (
        <section ref={contentRef}>
          <Button variant="outline" className="detail-pill" onClick={() => selectProject(null)}>К списку проектов</Button>
          <div className="project-title-actions">
            <h1>{selected.name}</h1>
            <Dialog open={editOpen} onOpenChange={open => {
              if (open) setErrors({})
              setEditOpen(open)
            }}>
              <DialogTrigger asChild>
                <Button variant="outline" className="detail-pill"><Pencil aria-hidden="true" />Редактировать</Button>
              </DialogTrigger>
              <ProjectForm project={selected} onSubmit={event => saveProject(event, selected.id)} errors={errors} types={types} />
            </Dialog>
          </div>
          {parameters(selected) && <p>{parameters(selected)}</p>}
          <div className="detail-layout">
            <Card className="detail-panel detail-counter">
              <h2>Счётчик рядов</h2>
              <div className="detail-controls">
                <Button className="detail-round" onClick={() => changeRowCount(-1)} disabled={rowCount === 0} aria-label="Убавить один ряд">−</Button>
                <output aria-label="Провязано рядов" aria-live="polite">{rowCount}{rowGoal !== null && ' / ' + rowGoal}</output>
                <Button className="detail-round" onClick={() => changeRowCount(1)} disabled={rowGoal !== null && rowCount >= rowGoal} aria-label="Добавить один ряд">+</Button>
              </div>
              {rowGoal !== null && (
                <>
                  <Progress className="detail-progress" aria-label="Прогресс по рядам" aria-valuenow={Math.min(100, rowCount / rowGoal * 100)} value={Math.min(100, rowCount / rowGoal * 100)} />
                  <div aria-live="polite">
                    <p>{rowCount < rowGoal
                      ? 'Осталось ' + rowAmount(rowGoal - rowCount)
                      : rowCount === rowGoal
                        ? 'Все ряды провязаны!'
                        : 'План превышен на ' + rowAmount(rowCount - rowGoal)}</p>
                  </div>
                </>
              )}
              <div className="detail-goal" key={selected.id}>
                <Label htmlFor="detail-goal">Целевое количество рядов</Label>
                <Input id="detail-goal" aria-invalid={Boolean(goalError)} name="goal" inputMode="numeric" defaultValue={rowGoal ?? ''} onChange={saveRowGoal} aria-describedby={goalError ? 'goal-error' : undefined} />
                {goalError && <p id="goal-error" className="error" role="alert">{goalError}</p>}
              </div>
              {counterError && <p className="error" role="alert">Не удалось сохранить счётчик в браузере.</p>}
            </Card>
            <DensityCalculator key={selected.id} sample={selected.sample} authorSample={selected.authorSample} onSave={saveSampleField} composition={counterProject?.fiberComposition} onSaveComposition={saveComposition} />
          </div>
          <Button variant="outline" className="detail-pill project-delete-action" onClick={() => requestDelete(selected)}>
            <Trash2 aria-hidden="true" />Удалить проект
          </Button>
        </section>
      ) : (
        <Projects
          projects={projects}
          parameters={parameters}
          onSelect={selectProject}
          contentRef={contentRef}
          open={formOpen}
          onOpenChange={changeFormOpen}
          onCreate={saveProject}
          onDelete={requestDelete}
          errors={errors}
          types={types}
        />
      )}
      <Dialog open={deleteTarget !== null} onOpenChange={open => { if (!open) setDeleteTarget(null) }}>
        <DialogContent className="cozy-dialog" showCloseButton={false}>
          <DialogTitle className="cozy-dialog-title">Удалить проект?</DialogTitle>
          <DialogDescription>Проект „{deleteTarget?.name}“ и все его данные будут удалены без возможности восстановления.</DialogDescription>
          <form onSubmit={deleteProject}>
            {deleteError && <p className="cozy-error" role="alert">{deleteError}</p>}
            <div className="cozy-actions">
              <DialogClose asChild>
                <Button className="cozy-secondary" variant="outline" type="button">Отмена</Button>
              </DialogClose>
              <Button className="cozy-danger" variant="destructive" type="submit">Удалить</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  )
}

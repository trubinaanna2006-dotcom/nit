import { canIncreaseRows, changeRows, parseRowGoal, rowProgress } from './rowCounter.js'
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
import { AuthStatus, Login, Profile } from './Account.jsx'
import { getSupabaseClient } from './supabase.js'
import { useAuth } from './useAuth.js'
import { useCloudProjects } from './useCloudProjects.js'
import { result } from './cloudProjects.js'
import DensityCalculator from './DensityCalculator.jsx'
import Projects, { Brand, ProjectForm } from './Projects.jsx'

const rowPlural = new Intl.PluralRules('ru')
const rowForms = { one: 'ряд', few: 'ряда', many: 'рядов', other: 'рядов' }

function rowAmount(count) {
  return count + ' ' + rowForms[rowPlural.select(count)]
}

const types = ['Носки', 'Шапка', 'Свитер', 'Шарф', 'Другое']

function parameters(project) {
  return [
    project.type,
    project.yarn && 'Пряжа: ' + project.yarn,
    project.needles && 'Спицы: ' + project.needles + ' мм',
  ].filter(Boolean).join(' · ')
}

function configuredClient() {
  try {
    return getSupabaseClient()
  } catch {
    return null
  }
}

export default function App() {
  const [client] = useState(configuredClient)
  const auth = useAuth(client)
  const [showSplash, setShowSplash] = useState(() => !prefersReducedMotion())
  const splashRef = useSplashCompletion(setShowSplash)

  let screen
  const screenKey = auth.recovery ? 'recovery' : auth.session?.user.id ?? 'guest'
  if (!client) screen = <AuthStatus error message="Не удалось подключить Supabase. Проверьте настройки приложения." />
  else if (auth.loading) screen = <AuthStatus message="Проверяем сессию…" />
  else if (auth.session && !auth.recovery) {
    screen = <ProjectWorkspace key={auth.session.user.id} client={client} user={auth.session.user} notice={auth.notice} />
  } else {
    screen = <Login client={client} recovery={auth.recovery} notice={auth.notice} onPasswordSaved={auth.finishRecovery} />
  }

  return (
    <>
      <div key={screenKey} className={auth.session || auth.notice ? 'nit-auth-enter' : undefined} inert={showSplash}>{screen}</div>
      {showSplash && <div ref={splashRef} className="nit-splash" aria-hidden="true"><Brand /></div>}
    </>
  )
}

function ProjectWorkspace({ client, user, notice }) {
  const cloud = useCloudProjects(client, user.id)
  const { projects, loadState, saveState } = cloud
  const [selected, setSelected] = useState(null)
  const [contentRef, transition] = useScreenTransition()
  const [mutating, setMutating] = useState(false)
  const pendingWrites = saveState === 'saving' || saveState === 'error'

  async function logout() {
    if (pendingWrites || mutating) throw new Error('Дождитесь сохранения или повторите его перед выходом.')
    try {
      await result(client.auth.signOut({ scope: 'local' }))
    } catch {
      throw new Error('Не удалось выйти. Проверьте соединение и попробуйте снова.')
    }
  }

  function selectProject(project) {
    if (selected?.id === project?.id) {
      setSelected(project)
      return
    }
    transition(() => {
      setSelected(project)
      setGoalError('')
    })
  }
  const [errors, setErrors] = useState({})
  const [goalError, setGoalError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const counterProject = projects.find(project => project.id === selected?.id)
  const rowCount = counterProject?.rowCount ?? 0
  const rowGoal = counterProject?.rowGoal ?? null
  const progress = rowProgress(rowCount, rowGoal)

  function saveRowGoal(event) {
    const goal = parseRowGoal(event.currentTarget.value)
    if (goal === undefined) {
      setGoalError('Введите положительное целое число или оставьте поле пустым.')
      return
    }
    cloud.change(selected.id, () => ({ rowGoal: goal }))
    setGoalError('')
  }

  function changeRowCount(delta) {
    cloud.change(selected.id, project => {
      if (delta > 0 && !canIncreaseRows(project.rowCount, project.rowGoal)) return null
      return { rowCount: changeRows(project.rowCount, delta) }
    })
  }

  function saveSampleField(group, key, value) {
    cloud.change(selected.id, project => ({ [group]: { ...project[group], [key]: value } }))
  }

  function saveComposition(fiberComposition) {
    cloud.change(selected.id, () => ({ fiberComposition }))
  }

  function changeFormOpen(open) {
    if (mutating) return
    if (open) setErrors({})
    setFormOpen(open)
  }

  async function saveProject(event, projectId) {
    event.preventDefault()
    if (mutating) return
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
    setMutating(true)
    try {
      const project = await cloud.save(details, projectId)
      if (!project) return
      setFormOpen(false)
      setEditOpen(false)
      selectProject(project)
    } catch {
      setErrors({ storage: 'Не удалось сохранить проект. Проверьте соединение и попробуйте снова.' })
    } finally {
      setMutating(false)
    }
  }

  function requestDelete(project) {
    setDeleteError('')
    setDeleteTarget(project)
  }

  async function deleteProject(event) {
    event.preventDefault()
    if (mutating) return
    if (pendingWrites) {
      setDeleteError('Дождитесь сохранения или повторите его перед удалением.')
      return
    }
    setMutating(true)
    try {
      await cloud.remove(deleteTarget.id)
      setDeleteTarget(null)
      if (selected?.id === deleteTarget.id) selectProject(null)
    } catch {
      setDeleteError('Не удалось удалить проект. Проверьте соединение и попробуйте снова.')
    } finally {
      setMutating(false)
    }
  }

  return (
    <main className={selected ? 'project-detail' : 'cozy-projects'}>
      <Brand><Profile client={client} user={user} onLogout={logout} /></Brand>
      {notice && <p role="status">{notice}</p>}
      {saveState === 'saving' && <p role="status">Сохраняем изменения…</p>}
      {saveState === 'saved' && <p role="status">Изменения сохранены.</p>}
      {saveState === 'error' && (
        <div>
          <p role="alert">Изменения пока не сохранены. Не закрывайте страницу и повторите сохранение после восстановления связи.</p>
          <Button variant="outline" onClick={cloud.retry}>Повторить сохранение</Button>
        </div>
      )}
      {loadState === 'loading' ? <p role="status">Загружаем проекты…</p> : loadState === 'error' ? (
        <div><p role="alert">Не удалось загрузить проекты. Проверьте соединение.</p>
          <Button variant="outline" onClick={cloud.reload}>Повторить загрузку</Button>
        </div>
      ) : selected ? (
        <section ref={contentRef}>
          <Button variant="outline" className="detail-pill" onClick={() => selectProject(null)}>К списку проектов</Button>
          <div className="project-title-actions">
            <h1>{selected.name}</h1>
            <Dialog open={editOpen} onOpenChange={open => {
              if (mutating) return
              if (open) setErrors({})
              setEditOpen(open)
            }}>
              <DialogTrigger asChild>
                <Button variant="outline" className="detail-pill"><Pencil aria-hidden="true" />Редактировать</Button>
              </DialogTrigger>
              <ProjectForm project={selected} onSubmit={event => saveProject(event, selected.id)} errors={errors} types={types} busy={mutating} />
            </Dialog>
          </div>
          {parameters(selected) && <p>{parameters(selected)}</p>}
          <div className="detail-layout">
            <Card className="detail-panel detail-counter">
              <h2>Счётчик рядов</h2>
              <div className="detail-controls">
                <Button className="detail-round" onClick={() => changeRowCount(-1)} disabled={rowCount === 0} aria-label="Убавить один ряд">−</Button>
                <output aria-label="Провязано рядов" aria-live="polite">{rowCount}{rowGoal !== null && ' / ' + rowGoal}</output>
                <Button className="detail-round" onClick={() => changeRowCount(1)} disabled={!canIncreaseRows(rowCount, rowGoal)} aria-label="Добавить один ряд">+</Button>
              </div>
              {rowGoal !== null && (
                <>
                  <Progress className="detail-progress" aria-label="Прогресс по рядам" aria-valuenow={progress} value={progress} />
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
          busy={mutating}
          types={types}
        />
      )}
      <Dialog open={deleteTarget !== null} onOpenChange={open => { if (!open && !mutating) setDeleteTarget(null) }}>
        <DialogContent className="cozy-dialog" showCloseButton={false}>
          <DialogTitle className="cozy-dialog-title">Удалить проект?</DialogTitle>
          <DialogDescription>Проект „{deleteTarget?.name}“ и все его данные будут удалены без возможности восстановления.</DialogDescription>
          <form onSubmit={deleteProject}>
            {deleteError && <p className="cozy-error" role="alert">{deleteError}</p>}
            <div className="cozy-actions">
              <DialogClose asChild>
                <Button className="cozy-secondary" variant="outline" type="button">Отмена</Button>
              </DialogClose>
              <Button className="cozy-danger" variant="destructive" type="submit" disabled={mutating}>{mutating ? 'Удаляем…' : 'Удалить'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  )
}

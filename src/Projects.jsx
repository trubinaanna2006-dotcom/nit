import { rowProgress } from './rowCounter.js'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Progress } from '@/components/ui/progress'
import './Projects.css'

function Yarn({ className }) {
  return (
    <svg className={className} viewBox="0 0 180 120" fill="none" aria-hidden="true">
      <path d="M11 81C3 50 32 22 66 24c36-7 70 9 75 37 10 26-14 51-52 52-34 8-70-5-78-32Z" fill="var(--surface-inset)" />
      <path d="M151 54c4 9 8 12 17 13-8 3-12 6-13 15-4-8-8-11-16-12 7-4 10-8 12-16Z" fill="var(--lime)" />
      <path d="m147 90 7-3m4 9 8-2M48 19l4-6m7 7 5-4" stroke="var(--foreground)" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 94c-12-22 3-52 31-59 29-8 56 5 63 28 9 27-10 46-42 49-26 3-44-3-52-18Z" fill="#E87943" />
      <path d="m87 42 46-29m-27 39 50-23" stroke="#213A30" strokeWidth="3" strokeLinecap="round" />
      <circle cx="134" cy="12" r="5" fill="#213A30" />
      <circle cx="157" cy="28" r="5" fill="#213A30" />
      <path d="M36 54c19-10 49-5 70 9M28 67c27-10 61-5 84 12M26 81c28-9 61-4 83 13M35 96c22-7 45-3 62 7m20-13c22-7 14 24 34 20 9-2 13-9 19-7" stroke="#213A30" strokeWidth="2" strokeLinecap="round" />
      <path d="m22 36 6 6m-16 3 9 2m125 20 6-8" stroke="#E87943" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Brand({ children }) {
  return <header className="nit-brand"><Yarn className="nit-brand-mark" />Нить{children}</header>
}

export default function Projects({ projects, parameters, onSelect, open, onOpenChange, onCreate, errors, types, busy, onDelete, contentRef }) {
  const empty = projects.length === 0
  const createButton = (
    <DialogTrigger asChild>
      <Button className="cozy-primary" type="button">Создать проект</Button>
    </DialogTrigger>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <section ref={contentRef} aria-labelledby="projects-title">
        <div className="cozy-heading">
          <h1 id="projects-title">Мои проекты</h1>
          {!empty && createButton}
        </div>
        {empty ? (
          <Card className="cozy-card cozy-empty">
            <h2>У вас пока нет проектов</h2>
            <p>Создайте первый проект для своего изделия.</p>
            {createButton}
          </Card>
        ) : (
          <ul className="cozy-grid">
            {projects.map(project => {
              const details = parameters(project)
              const rows = project.rowCount ?? 0
              const goal = project.rowGoal ?? null
              return (
                <li key={project.id}>
                  <Card className="cozy-card cozy-project">
                    <button className="cozy-project-open" type="button" onClick={() => onSelect(project)}>
                      <strong>{project.name}</strong>
                      {details && <span>{details}</span>}
                      <span className="cozy-project-rows">Провязано рядов: {rows}{goal !== null && ' / ' + goal}</span>
                    </button>
                    <Button variant="ghost" type="button" className="project-delete-icon" title="Удалить проект" aria-label={`Удалить проект «${project.name}»`} onClick={() => onDelete(project)}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                    {goal !== null && (
                      <Progress
                        className="cozy-project-progress"
                        value={rowProgress(rows, goal)}
                        aria-label={`Прогресс проекта «${project.name}»`}
                      />
                    )}
                  </Card>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <ProjectForm onSubmit={onCreate} errors={errors} types={types} busy={busy} />
    </Dialog>
  )
}

export function ProjectForm({ project, onSubmit, errors, types, busy }) {
  return (
    <DialogContent className="cozy-dialog" showCloseButton={false} aria-describedby={undefined}>
      <DialogTitle className="cozy-dialog-title">{project ? "Редактировать проект" : "Создать проект"}</DialogTitle>
      <form className="cozy-form" onSubmit={onSubmit} noValidate>
        <div>
          <Label htmlFor="project-name">Название изделия (обязательно)</Label>
          <Input id="project-name" name="name" disabled={busy} defaultValue={project?.name ?? ''} required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} />
          {errors.name && <p className="cozy-error" id="name-error" role="alert">{errors.name}</p>}
        </div>
        <div>
          <Label htmlFor="project-type">Тип изделия</Label>
          <NativeSelect id="project-type" name="type" disabled={busy} defaultValue={project?.type ?? ''}>
            <NativeSelectOption value="">Не выбран</NativeSelectOption>
            {types.map(type => <NativeSelectOption key={type}>{type}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="project-yarn">Пряжа</Label>
          <Input id="project-yarn" name="yarn" disabled={busy} defaultValue={project?.yarn ?? ''} />
        </div>
        <div>
          <Label htmlFor="project-needles">Размер спиц, мм</Label>
          <Input id="project-needles" name="needles" disabled={busy} defaultValue={project?.needles ?? ''} inputMode="decimal" aria-invalid={Boolean(errors.needles)} aria-describedby={errors.needles ? 'needles-error' : undefined} />
          {errors.needles && <p className="cozy-error" id="needles-error" role="alert">{errors.needles}</p>}
        </div>
        {errors.storage && <p className="cozy-error" role="alert">{errors.storage}</p>}
        <div className="cozy-actions">
          <Button className="cozy-primary" type="submit" disabled={busy}>{busy ? "Сохраняем…" : project ? "Сохранить изменения" : "Сохранить"}</Button>
          <DialogClose asChild>
            <Button className="cozy-secondary" variant="outline" type="button">Отмена</Button>
          </DialogClose>
        </div>
      </form>
    </DialogContent>
  )
}

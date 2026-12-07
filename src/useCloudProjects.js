import { useEffect, useRef, useState } from 'react'
import { projectPayload, readProject, result } from './cloudProjects.js'

export function useCloudProjects(client, ownerId) {
  const [projects, setProjects] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [saveState, setSaveState] = useState('idle')
  const [attempt, setAttempt] = useState(0)
  const current = useRef([])
  const lifetime = useRef(null)
  const pending = useRef(new Map())
  const running = useRef(false)

  function replace(next) {
    current.current = next
    setProjects(next)
  }

  useEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    result(client.from('projects').select('*').eq('owner_id', ownerId)
      .order('created_at', { ascending: false }).abortSignal(controller.signal))
      .then(rows => {
        if (controller.signal.aborted) return
        replace(rows.map(readProject))
        setLoadState('ready')
      })
      .catch(() => { if (!controller.signal.aborted) setLoadState('error') })
    return () => controller.abort()
  }, [client, ownerId, attempt])

  useEffect(() => {
    if (saveState !== 'saving' && saveState !== 'error') return
    const warn = event => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saveState])

  const table = () => client.from('projects')
  const scoped = (query, id) => query.eq('id', id).eq('owner_id', ownerId)
    .abortSignal(lifetime.current.signal)

  async function flush() {
    if (running.current || !pending.current.size) return
    const { signal } = lifetime.current
    running.current = true
    setSaveState('saving')
    try {
      while (pending.current.size && !signal.aborted) {
        const [id, patch] = pending.current.entries().next().value
        pending.current.delete(id)
        try {
          await result(scoped(table().update(projectPayload(patch)), id).select('id').single())
        } catch {
          pending.current.set(id, { ...patch, ...pending.current.get(id) })
          if (!signal.aborted) setSaveState('error')
          return
        }
      }
      if (!signal.aborted) setSaveState('saved')
    } finally {
      running.current = false
    }
  }

  function change(id, makePatch) {
    const project = current.current.find(item => item.id === id)
    if (!project) return
    const patch = makePatch(project)
    if (!patch) return
    replace(current.current.map(item => item.id === id ? { ...item, ...patch } : item))
    pending.current.set(id, { ...pending.current.get(id), ...patch })
    void flush()
  }

  async function save(details, id) {
    const { signal } = lifetime.current
    const request = id
      ? scoped(table().update(details), id)
      : table().insert({ ...details, owner_id: ownerId }).abortSignal(signal)
    const project = readProject(await result(request.select('*').single()))
    if (signal.aborted) return null
    // Keep local autosave fields when metadata and autosave requests overlap.
    const existing = current.current.find(item => item.id === project.id)
    const saved = existing ? { ...existing, ...details, updated_at: project.updated_at } : project
    replace(existing ? current.current.map(item => item.id === project.id ? saved : item) : [saved, ...current.current])
    return saved
  }

  async function remove(id) {
    const { signal } = lifetime.current
    await result(scoped(table().delete(), id).select('id').single())
    if (!signal.aborted) replace(current.current.filter(item => item.id !== id))
  }

  return { projects, loadState, saveState, change, save, remove, retry: flush,
    reload: () => { setLoadState('loading'); setAttempt(value => value + 1) } }
}

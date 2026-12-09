import { useEffect, useState } from 'react'
import { UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Brand } from './Projects.jsx'
import { result } from './cloudProjects.js'
import { useScreenTransition } from './motion.js'
import './Account.css'

const screens = {
  login: ['Вход', 'Войти'],
  register: ['Регистрация', 'Зарегистрироваться'],
  recover: ['Восстановление пароля', 'Отправить ссылку'],
  password: ['Новый пароль', 'Сохранить пароль'],
}

const authErrors = {
  invalid_credentials: 'Неверный email или пароль.',
  email_not_confirmed: 'Подтвердите электронную почту и войдите снова.',
  weak_password: 'Выберите более надёжный пароль.',
  same_password: 'Новый пароль должен отличаться от предыдущего.',
  over_email_send_rate_limit: 'Слишком много запросов. Попробуйте позже.',
  over_request_rate_limit: 'Слишком много запросов. Попробуйте позже.',
  email_address_invalid: 'Укажите действительный email.',
  session_not_found: 'Сессия завершена. Запросите новую ссылку.',
}

function redirectUrl(recovery = false) {
  const url = new URL(location.pathname, location.origin)
  if (recovery) url.searchParams.set('recovery', '1')
  return url.href
}

export function AuthStatus({ message, error = false }) {
  return (
    <main className="nit-login">
      <Brand />
      <Card className="cozy-dialog nit-login-card">
        <p role={error ? 'alert' : 'status'}>{message}</p>
      </Card>
    </main>
  )
}

export function Login({ client, recovery, onPasswordSaved, notice }) {
  const [mode, setMode] = useState('login')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [screenRef, transition] = useScreenTransition()
  const screen = recovery ? 'password' : mode
  const [title, action] = screens[screen]
  const needsConfirmation = screen === 'register' || recovery

  function navigate(next) {
    transition(() => {
      setMode(next)
      setError('')
      setMessage('')
    })
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const email = form.get('email')?.trim()
    const password = form.get('password')
    const displayName = form.get('displayName')?.trim()
    setError('')
    setMessage('')
    if (screen === 'register' && !displayName) return setError('Введите имя.')
    if (!recovery && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Введите корректный email.')
    if (screen !== 'recover' && !password) return setError('Введите пароль.')
    if (needsConfirmation && password !== form.get('confirm')) return setError('Пароли не совпадают.')
    setBusy(true)
    try {
      if (screen === 'login') await result(client.auth.signInWithPassword({ email, password }))
      if (screen === 'register') {
        const { session } = await result(client.auth.signUp({
          email, password, options: { data: { display_name: displayName }, emailRedirectTo: redirectUrl() },
        }))
        if (!session) setMessage('Если регистрация доступна для этого адреса, мы отправили письмо. Откройте ссылку из письма, чтобы подтвердить почту.')
      }
      if (screen === 'recover') {
        await result(client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl(true) }))
        setMessage('Если для этого адреса есть аккаунт, на него придёт письмо со ссылкой для восстановления.')
      }
      if (recovery) {
        await result(client.auth.updateUser({ password }))
        onPasswordSaved()
      }
    } catch (failure) {
      setError(authErrors[failure.code] ?? 'Не удалось выполнить запрос. Проверьте соединение и попробуйте снова.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="nit-login">
      <Brand />
      <Card ref={screenRef} className="cozy-dialog nit-login-card">
        <h1 className="cozy-dialog-title">{title}</h1>
        <form key={screen} className="cozy-form" onSubmit={submit} onInput={() => setError('')} noValidate>
          {screen === 'register' && (
            <div><Label htmlFor="account-name">Имя</Label><Input id="account-name" name="displayName" autoComplete="name" required /></div>
          )}
          {!recovery && (
            <div><Label htmlFor="login-email">Email</Label><Input id="login-email" name="email" type="email" autoComplete="username" required /></div>
          )}
          {screen !== 'recover' && (
            <div>
              <Label htmlFor="login-password">{recovery ? 'Новый пароль' : 'Пароль'}</Label>
              <Input id="login-password" name="password" type="password" autoComplete={needsConfirmation ? 'new-password' : 'current-password'} required />
              {screen === 'login' && (
                <div className="nit-auth-forgot">
                  <Button className="nit-auth-action" variant="link" type="button" disabled={busy} onClick={() => navigate('recover')}>Забыли пароль?</Button>
                </div>
              )}
            </div>
          )}
          {needsConfirmation && (
            <div><Label htmlFor="confirm-password">Повторите пароль</Label><Input id="confirm-password" name="confirm" type="password" autoComplete="new-password" required /></div>
          )}
          {error && <p className="cozy-error" role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          {!error && !message && notice && <p role="status">{notice}</p>}
          <Button className="cozy-primary" type="submit" disabled={busy}>{busy ? 'Отправляем…' : action}</Button>
        </form>
        {!recovery && (
          <div className="nit-auth-actions">
            {screen === 'login' ? (
              <>
                <span>Нет аккаунта?</span>
                <Button className="nit-auth-action" variant="link" type="button" disabled={busy} onClick={() => navigate('register')}>Зарегистрироваться</Button>
              </>
            ) : (
              <>
                {screen === 'register' && <span>Уже есть аккаунт?</span>}
                <Button className="nit-auth-action" variant="link" type="button" disabled={busy} onClick={() => navigate('login')}>
                  {screen === 'register' ? 'Войти' : 'Вернуться ко входу'}
                </Button>
              </>
            )}
          </div>
        )}
      </Card>
    </main>
  )
}

function confirmProfileSave(row, id, name) {
  if (row?.id !== id || row.display_name !== name) throw new Error('Сохранение профиля не подтверждено.')
}

export function Profile({ client, user, onLogout }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [profile, setProfile] = useState(undefined)
  const [email, setEmail] = useState('')

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    Promise.all([
      result(client.auth.getUser()),
      result(client.from('profiles').select('display_name').eq('id', user.id)
        .abortSignal(controller.signal).maybeSingle()),
    ])
      .then(([verified, data]) => {
        if (controller.signal.aborted) return
        if (verified.user?.id !== user.id) throw new Error('Сессия изменилась.')
        setEmail(verified.user.email ?? '')
        setProfile(data)
      })
      .catch(() => { if (!controller.signal.aborted) setError('Не удалось загрузить профиль. Откройте его снова.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [client, open, user.id])

  function changeOpen(nextOpen) {
    if (busy) return
    setError('')
    if (nextOpen) {
      setLoading(true)
      setEmail('')
      setProfile(undefined)
    }
    setOpen(nextOpen)
  }

  async function save(event) {
    event.preventDefault()
    if (busy || profile === undefined) return
    const display_name = new FormData(event.currentTarget).get('displayName').trim()
    setBusy(true)
    setError('')
    try {
      const table = client.from('profiles')
      if (!profile) {
        const { data, error: insertError } = await table.insert({ id: user.id, display_name })
          .select('id,display_name').single()
        if (!insertError) {
          confirmProfileSave(data, user.id, display_name)
          setOpen(false)
          return
        }
        // Another tab can create the profile between opening the dialog and saving.
        if (insertError.code !== '23505') throw insertError
      }
      const updated = await result(table.update({ display_name }).eq('id', user.id)
        .select('id,display_name').single())
      confirmProfileSave(updated, user.id, display_name)
      setOpen(false)
    } catch {
      setError('Не удалось сохранить имя. Проверьте соединение и попробуйте снова.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    if (busy) return
    setBusy(true)
    try {
      await onLogout()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button className="nit-profile-button" type="button" variant="outline" size="icon" aria-label="Мой профиль" title="Мой профиль">
          <UserRound aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="cozy-dialog" showCloseButton={false} aria-describedby={undefined}>
        <DialogTitle className="cozy-dialog-title">Мой профиль</DialogTitle>
        <form className="cozy-form" onSubmit={save}>
          <div>
            <Label htmlFor="profile-email">Email</Label>
            <Input id="profile-email" type="email" value={email} readOnly />
          </div>
          {loading && <p role="status">Загружаем профиль…</p>}
          {profile !== undefined && (
            <div>
              <Label htmlFor="profile-name">Отображаемое имя</Label>
              <Input id="profile-name" name="displayName" disabled={busy} defaultValue={profile?.display_name ?? user.user_metadata?.display_name ?? ''} />
            </div>
          )}
          {error && <p className="cozy-error" role="alert">{error}</p>}
          <div className="cozy-actions">
            <Button className="cozy-primary" type="submit" disabled={busy || profile === undefined}>Сохранить</Button>
            <DialogClose asChild>
              <Button className="cozy-secondary" variant="outline" type="button" disabled={busy}>Отмена</Button>
            </DialogClose>
            <Button className="cozy-secondary" variant="outline" type="button" disabled={busy} onClick={logout}>Выйти</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

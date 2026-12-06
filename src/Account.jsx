import { useState } from 'react'
import { UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Brand } from './Projects.jsx'
import './Account.css'

const demoEmail = 'demo@nit.local'
const demoPassword = 'demo123'
const profileKey = 'nit.demoProfile'
export const sessionKey = 'nit.demoSession'

function readName() {
  try {
    const profile = JSON.parse(localStorage.getItem(profileKey))
    return typeof profile?.displayName === 'string' ? profile.displayName : ''
  } catch {
    return ''
  }
}

export function Login({ onLogin }) {
  const [error, setError] = useState('')

  function signIn(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const email = data.get('email').trim().toLowerCase()
    const password = data.get('password')
    if (!email || !password) {
      setError('Введите email и пароль.')
      return
    }
    if (email !== demoEmail || password !== demoPassword) {
      setError('Неверный email или пароль. Проверьте демонстрационные данные.')
      return
    }
    try {
      localStorage.setItem(sessionKey, 'active')
    } catch {
      setError('Не удалось сохранить сессию в браузере.')
      return
    }
    onLogin()
  }

  return (
    <main className="nit-login">
      <Brand />
      <Card className="cozy-dialog nit-login-card">
        <h1 className="cozy-dialog-title">Вход</h1>
        <form className="cozy-form" onSubmit={signIn} onInput={() => setError('')} noValidate>
          <div>
            <Label htmlFor="login-email">Email</Label>
            <Input id="login-email" name="email" type="email" autoComplete="username" required />
          </div>
          <div>
            <Label htmlFor="login-password">Пароль</Label>
            <Input id="login-password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {error && <p className="cozy-error" role="alert">{error}</p>}
          <Button className="cozy-primary" type="submit">Войти</Button>
        </form>
        <p className="nit-demo-hint">Демодоступ<br />Email: {demoEmail}<br />Пароль: {demoPassword}</p>
      </Card>
    </main>
  )
}

export function Profile({ onLogout }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')

  function changeOpen(nextOpen) {
    setError('')
    setOpen(nextOpen)
  }

  function save(event) {
    event.preventDefault()
    const displayName = new FormData(event.currentTarget).get('displayName').trim()
    try {
      localStorage.setItem(profileKey, JSON.stringify({ displayName }))
    } catch {
      setError('Не удалось сохранить имя в браузере.')
      return
    }
    changeOpen(false)
  }

  function logout() {
    try {
      localStorage.removeItem(sessionKey)
    } catch {
      setError('Не удалось завершить сессию в браузере.')
      return
    }
    changeOpen(false)
    onLogout()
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
            <Input id="profile-email" type="email" value={demoEmail} readOnly />
          </div>
          <div>
            <Label htmlFor="profile-name">Отображаемое имя</Label>
            <Input id="profile-name" name="displayName" defaultValue={readName()} />
          </div>
          {error && <p className="cozy-error" role="alert">{error}</p>}
          <div className="cozy-actions">
            <Button className="cozy-primary" type="submit">Сохранить</Button>
            <DialogClose asChild>
              <Button className="cozy-secondary" type="button" variant="outline">Отмена</Button>
            </DialogClose>
            <Button className="cozy-secondary" type="button" variant="outline" onClick={logout}>Выйти</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

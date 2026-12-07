import { useEffect, useRef, useState } from 'react'

const recoveryKey = 'nit.passwordRecovery'

function storedRecovery() {
  try {
    return sessionStorage.getItem(recoveryKey)
  } catch {
    return null
  }
}

function storeRecovery(id) {
  try {
    if (id) sessionStorage.setItem(recoveryKey, id)
    else sessionStorage.removeItem(recoveryKey)
  } catch {
    // Recovery still works in this page when browser storage is restricted.
  }
}

export function useAuth(client) {
  const recoveryUser = useRef(storedRecovery())
  const [recoveryCallback] = useState(() => {
    const fragment = new URLSearchParams(location.hash.slice(1))
    return fragment.get('type') === 'recovery' && fragment.has('access_token')
  })
  const [auth, setAuth] = useState({ loading: true, session: null, recovery: false })
  useEffect(() => {
    if (!client) return
    const recoveryLink = new URLSearchParams(location.search).has('recovery')
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      // The SDK clears the validated fragment before dispatching PASSWORD_RECOVERY.
      if (event === 'INITIAL_SESSION' && session && recoveryCallback && !location.hash && !recoveryUser.current) return
      if (event === 'PASSWORD_RECOVERY' && session) {
        recoveryUser.current = session.user.id
        storeRecovery(recoveryUser.current)
      }
      if (!session) {
        recoveryUser.current = null
        storeRecovery(null)
      }
      const recovery = Boolean(session && recoveryUser.current === session.user.id)
      setAuth(previous => ({
        loading: false, session, recovery,
        notice: event === 'SIGNED_OUT' && previous.session && !previous.recovery
          ? 'Сессия завершена. Войдите снова.'
          : recoveryLink && !session && event === 'INITIAL_SESSION'
            ? 'Ссылка восстановления недействительна или истекла. Запросите новую.'
            : event === 'SIGNED_IN' ? null : previous.notice,
      }))
    })
    return () => subscription.unsubscribe()
  }, [client, recoveryCallback])

  function finishRecovery() {
    recoveryUser.current = null
    storeRecovery(null)
    const url = new URL(location.href)
    url.searchParams.delete('recovery')
    history.replaceState(null, '', url)
    setAuth(previous => ({ ...previous, recovery: false, notice: 'Пароль обновлён.' }))
  }

  return { ...auth, finishRecovery }
}

import { useLayoutEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function useScreenTransition() {
  const screenRef = useRef(null)
  const leaving = useRef(false)

  async function transition(update) {
    if (leaving.current) return
    const screen = screenRef.current
    if (!screen || prefersReducedMotion() || document.hidden) {
      update()
      return
    }

    leaving.current = true
    screen.inert = true
    screen.dataset.screenMotion = 'out'
    const exit = screen.getAnimations().find(animation => animation.animationName === 'nit-screen-out')
    try {
      if (exit) await exit.finished
    } catch {
      // The animation can be canceled when the motion preference changes.
    }

    if (screen.isConnected) {
      flushSync(update)
      screen.inert = false
      delete screen.dataset.screenMotion
      const nextScreen = screenRef.current
      if (nextScreen) {
        nextScreen.dataset.screenMotion = 'in'
        const enter = nextScreen.getAnimations().find(animation => animation.animationName === 'nit-screen-in')
        if (enter) {
          enter.finished.catch(() => {}).then(() => {
            if (!leaving.current) delete nextScreen.dataset.screenMotion
          })
        } else {
          delete nextScreen.dataset.screenMotion
        }
      }
    }
    leaving.current = false
  }

  return [screenRef, transition]
}

export function useSplashCompletion(onComplete) {
  const splashRef = useRef(null)
  useLayoutEffect(() => {
    const splash = splashRef.current
    if (!splash) return
    const animation = splash.getAnimations().find(item => item.animationName === 'nit-splash-out')
    let mounted = true
    Promise.allSettled(animation ? [animation.finished] : []).then(() => {
      if (mounted) onComplete(false)
    })
    return () => { mounted = false }
  }, [onComplete])
  return splashRef
}

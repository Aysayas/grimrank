import { useSyncExternalStore } from 'react'

// shortcut: pathname-only router for a handful of flat routes; switch to a router library when routes get params or nesting
const subscribe = (cb: () => void) => {
  window.addEventListener('popstate', cb)
  return () => window.removeEventListener('popstate', cb)
}

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname)

export function navigate(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

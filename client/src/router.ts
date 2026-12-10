/* Minimal path router — no router library needed for 6 initial pages.
   useSyncExternalStore instead of popstate events: a child effect calling
   navigate() during mount must be seen by the parent immediately (child
   effects run BEFORE parent effects, so a synchronous popstate dispatch
   would be missed by a listener registered in the parent's effect). */

let listeners = new Set<() => void>()

function notify() { listeners.forEach(l => l()) }

window.addEventListener('popstate', notify)

export function navigate(path: string, replace = false) {
  if (replace) window.history.replaceState({}, '', path)
  else window.history.pushState({}, '', path)
  notify()
}

import { useSyncExternalStore } from 'react'

export function usePath(): string {
  return useSyncExternalStore(
    cb => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => window.location.pathname,
    () => window.location.pathname,
  )
}

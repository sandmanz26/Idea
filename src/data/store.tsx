import * as React from 'react'
import type { Activity, AppState } from './types'
import { createMockState, STATE_VERSION } from './mock'
import { nowISO } from '@/lib/date'
import { uid } from '@/lib/format'

const KEY = 'readyday.demo.state'

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (parsed.version === STATE_VERSION) return parsed
    }
  } catch {
    /* storage unavailable — fall back to fresh mock */
  }
  return createMockState()
}

type Mutator = (draft: AppState) => void

interface StoreValue {
  state: AppState
  mutate: (fn: Mutator, activity?: Omit<Activity, 'id' | 'at' | 'actor'> & { actor?: string }) => void
  reset: () => void
  /** Reverts the most recent mutation. Returns false when there is nothing to undo. */
  undo: () => boolean
}

const StoreContext = React.createContext<StoreValue | null>(null)

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AppState>(load)

  React.useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }, [state])

  // keep tabs in sync (vendor link opened in another tab updates the operator view)
  React.useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue))
        } catch {
          /* ignore */
        }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const history = React.useRef<AppState[]>([])

  const mutate = React.useCallback<StoreValue['mutate']>((fn, activity) => {
    setState((prev) => {
      if (history.current.at(-1) !== prev) history.current = [...history.current.slice(-19), prev]
      const draft = structuredClone(prev)
      fn(draft)
      if (activity) {
        const me = draft.users.find((u) => u.id === draft.currentUserId)
        draft.activity.unshift({ id: uid('a'), at: nowISO(), actor: activity.actor ?? me?.name ?? 'Someone', ...activity })
      }
      return draft
    })
  }, [])

  const reset = React.useCallback(() => {
    history.current = []
    setState(createMockState())
  }, [])

  const undo = React.useCallback(() => {
    const prev = history.current.pop()
    if (!prev) return false
    setState(prev)
    return true
  }, [])

  const value = React.useMemo(() => ({ state, mutate, reset, undo }), [state, mutate, reset, undo])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = React.useContext(StoreContext)
  if (!ctx) throw new Error('useStore outside StoreProvider')
  return ctx
}

export function useAppState() {
  return useStore().state
}

export function useMe() {
  const s = useAppState()
  return s.users.find((u) => u.id === s.currentUserId)!
}

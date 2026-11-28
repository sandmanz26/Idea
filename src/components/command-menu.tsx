import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { CalendarDays, CircleDot, CornerDownLeft, Forward, Inbox, LayoutList, Plus, Search, Settings, Store, Wallet, type LucideIcon } from 'lucide-react'
import { useAppState, useMe } from '@/data/store'
import { CATEGORY_LABEL, daysToEvent, eventDate, getVenue, visibleEvents } from '@/data/selectors'
import { Monogram } from './brand'
import { fmtDate, hLabel } from '@/lib/date'
import { cn } from '@/lib/utils'

type Item = { id: string; group: string; label: string; hint?: string; icon?: LucideIcon; couple?: string; keywords: string; run: () => void }

const CommandContext = React.createContext<{ open: () => void }>({ open: () => {} })
export const useCommandMenu = () => React.useContext(CommandContext)

export function CommandMenuProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
      if (e.key === '/' && !/input|textarea|select/i.test((e.target as HTMLElement).tagName)) {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const ctx = React.useMemo(() => ({ open: () => setOpen(true) }), [])
  return (
    <CommandContext.Provider value={ctx}>
      {children}
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-x-3 top-[10vh] z-50 mx-auto max-w-xl overflow-hidden rounded-2xl border bg-popover shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]"
          >
            <DialogPrimitive.Title className="sr-only">Search</DialogPrimitive.Title>
            {open && <Palette onClose={() => setOpen(false)} />}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </CommandContext.Provider>
  )
}

function Palette({ onClose }: { onClose: () => void }) {
  const s = useAppState()
  const me = useMe()
  const navigate = useNavigate()
  const [q, setQ] = React.useState('')
  const [active, setActive] = React.useState(0)
  const listRef = React.useRef<HTMLDivElement>(null)
  const go = (path: string) => () => {
    navigate(path)
    onClose()
  }

  const items: Item[] = React.useMemo(() => {
    const events = visibleEvents(s)
      .filter((e) => daysToEvent(e) >= -14)
      .sort((a, b) => eventDate(a).localeCompare(eventDate(b)))
      .map<Item>((e) => ({
        id: `e:${e.id}`,
        group: 'Events',
        label: e.couple,
        couple: e.couple,
        hint: `${daysToEvent(e) >= 0 ? hLabel(daysToEvent(e)) : 'done'} · ${fmtDate(eventDate(e))} · ${getVenue(s, e.venueId)?.name}`,
        keywords: `${e.couple} ${e.code} ${getVenue(s, e.venueId)?.name} ${e.tradition}`,
        run: go(`/events/${e.id}`),
      }))
    const vendors = s.vendors.map<Item>((v) => ({
      id: `v:${v.id}`,
      group: 'Vendors',
      label: v.name,
      icon: Store,
      hint: `${CATEGORY_LABEL[v.category].en} · ${v.contactName}`,
      keywords: `${v.name} ${v.contactName} ${CATEGORY_LABEL[v.category].en} ${CATEGORY_LABEL[v.category].id}`,
      run: go(`/vendors?v=${v.id}`),
    }))
    const actions: Item[] = [
      { id: 'a:new', group: 'Actions', label: 'New event', icon: Plus, keywords: 'new create event acara baru tambah', run: go('/events/new') },
      { id: 'a:fwd', group: 'Actions', label: 'Forward a message to inbox', icon: Forward, keywords: 'forward paste message whatsapp inbox teruskan pesan', run: go('/inbox') },
    ]
    const pages: Item[] = [
      { id: 'p:today', group: 'Go to', label: 'This week', icon: CircleDot, keywords: 'today week feed blockers minggu ini', run: go('/') },
      { id: 'p:cal', group: 'Go to', label: 'Calendar', icon: CalendarDays, keywords: 'calendar kalender', run: go('/calendar') },
      { id: 'p:events', group: 'Go to', label: 'Events', icon: LayoutList, keywords: 'events acara', run: go('/events') },
      { id: 'p:inbox', group: 'Go to', label: 'Inbox', icon: Inbox, keywords: 'inbox', run: go('/inbox') },
      ...(me.role === 'owner' ? [{ id: 'p:money', group: 'Go to', label: 'Money', icon: Wallet, keywords: 'money cash uang kas', run: go('/money') }] : []),
      { id: 'p:vendors', group: 'Go to', label: 'Vendors', icon: Store, keywords: 'vendors', run: go('/vendors') },
      { id: 'p:settings', group: 'Go to', label: 'Settings', icon: Settings, keywords: 'settings pengaturan', run: go('/settings') },
    ]
    return [...actions, ...events, ...pages, ...vendors]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, me.role])

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  const results = terms.length
    ? items
        .filter((i) => terms.every((t) => `${i.label} ${i.keywords}`.toLowerCase().includes(t)))
        .map((i) => {
          const l = i.label.toLowerCase()
          const score = terms.reduce((acc, t) => acc + (l.startsWith(t) ? 3 : l.split(/[\s&]+/).some((w) => w.startsWith(t)) ? 2 : l.includes(t) ? 1 : 0), 0)
          return { i, score }
        })
        .sort((a, b) => b.score - a.score)
        .map((x) => x.i)
        .slice(0, 12)
        // keep groups together, ordered by their best match
        .reduce<Item[][]>((groups, it) => {
          const g = groups.find((x) => x[0].group === it.group)
          if (g) g.push(it)
          else groups.push([it])
          return groups
        }, [])
        .flat()
    : items.filter((i) => i.group !== 'Vendors').slice(0, 11)

  React.useEffect(() => setActive(0), [q])
  React.useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(results.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      results[active]?.run()
    }
  }

  let lastGroup = ''
  return (
    <div onKeyDown={onKeyDown}>
      <div className="flex items-center gap-3 border-b px-4">
        <Search className="size-4 text-muted-foreground" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search events, vendors, actions…"
          className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/70"
          role="combobox"
          aria-expanded
          aria-controls="cmd-list"
          aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
        />
        <kbd className="hidden rounded border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">esc</kbd>
      </div>
      <div ref={listRef} id="cmd-list" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">
        {results.length === 0 && <div className="px-3 py-10 text-center text-sm text-muted-foreground">No matches for “{q}”.</div>}
        {results.map((item, i) => {
          const header = item.group !== lastGroup ? item.group : null
          lastGroup = item.group
          const Icon = item.icon
          return (
            <React.Fragment key={item.id}>
              {header && <div className="px-3 pt-3 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{header}</div>}
              <button
                id={`cmd-${item.id}`}
                data-index={i}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setActive(i)}
                onClick={item.run}
                className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left', i === active && 'bg-accent')}
              >
                {item.couple ? (
                  <Monogram couple={item.couple} className="size-7 text-[11px]" />
                ) : (
                  Icon && (
                    <span className="flex size-7 items-center justify-center rounded-full bg-secondary">
                      <Icon className="size-3.5" />
                    </span>
                  )
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{item.label}</span>
                  {item.hint && <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>}
                </span>
                {i === active && <CornerDownLeft className="size-3.5 text-muted-foreground" />}
              </button>
            </React.Fragment>
          )
        })}
      </div>
      <div className="hidden items-center gap-4 border-t px-4 py-2 text-[11px] text-muted-foreground sm:flex">
        <span>↑↓ to move</span>
        <span>↵ to open</span>
        <span className="ml-auto">⌘K or / anywhere</span>
      </div>
    </div>
  )
}

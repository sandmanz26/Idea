import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles, History, CheckCircle2, AlarmClock, ChevronDown, Layers, ListOrdered, PartyPopper, Wallet } from 'lucide-react'
import { useAppState, useMe } from '@/data/store'
import { computeBlockers, snoozedBlockers, areaStatus, type Blocker } from '@/data/blockers'
import { useActions } from '@/data/actions'
import { Button } from '@/components/ui/button'
import { daysToEvent, eventDate, getVenue, upcomingEvents, cashPosition } from '@/data/selectors'
import { BlockerList, BlockerRow } from '@/components/blocker-row'
import { FeatureIntro, IntroButton } from '@/components/feature-intro'
import { Empty, Monogram, SectionTitle, TriState } from '@/components/brand'
import { d, daysUntil, fmtDateLong, hLabel, relTime, relDay, fmtWeekday, parseISODate, toISODate } from '@/lib/date'
import { idr } from '@/lib/format'
import { cn } from '@/lib/utils'

type Tab = 'today' | 'week' | 'later' | 'snoozed'
type View = 'priority' | 'event'

function usePref<T extends string>(key: string, initial: T) {
  const [v, setV] = React.useState<T>(() => {
    try {
      return (localStorage.getItem(key) as T) || initial
    } catch {
      return initial
    }
  })
  const set = (next: T) => {
    setV(next)
    try {
      localStorage.setItem(key, next)
    } catch {
      /* ignore */
    }
  }
  return [v, set] as const
}

export function TodayPage() {
  const s = useAppState()
  const me = useMe()
  const all = React.useMemo(() => computeBlockers(s), [s])
  const snoozed = React.useMemo(() => snoozedBlockers(s), [s])
  const [tab, setTab] = React.useState<Tab>('today')
  const [view, setView] = usePref<View>('readyday.feed.view', 'priority')
  const [eventFilter, setEventFilter] = React.useState<string>('all')

  const isToday = (b: Blocker) => b.severity === 'critical' || daysUntil(b.due) <= 0
  const lists: Record<Tab, Blocker[]> = {
    today: all.filter(isToday),
    week: all.filter((b) => !isToday(b) && daysUntil(b.due) <= 7),
    later: all.filter((b) => !isToday(b) && daysUntil(b.due) > 7),
    snoozed,
  }
  const current = lists[tab].filter((b) => eventFilter === 'all' || b.eventId === eventFilter)

  const events = upcomingEvents(s)
  const nextBig = events.find((e) => daysToEvent(e) <= 7)
  const hour = new Date().getHours()
  const greet = hour < 11 ? 'Good morning' : hour < 15 ? 'Good afternoon' : 'Good evening'
  const todayCount = lists.today.length
  const doneToday = s.activity.filter((a) => a.actor === me.name && toISODate(new Date(a.at)) === d(0)).length
  const crit = lists.today.filter((b) => b.severity === 'critical').length

  return (
    <div className="space-y-8">
      <header>
        <div className="mb-1 flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
          <span>
            {greet}, {me.name.split(' ')[0]} · {fmtDateLong(d(0))}
          </span>
          <IntroButton id="today" />
        </div>
        <h1 className="font-display text-[34px] leading-[1.05] text-balance md:text-[44px]">
          {todayCount === 0 ? (
            'Nothing needs you today.'
          ) : (
            <>
              <span className="tabular">{todayCount}</span> thing{todayCount > 1 ? 's' : ''} need{todayCount === 1 ? 's' : ''} you today
              {nextBig && <span className="text-muted-foreground"> before {new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(parseISODate(eventDate(nextBig)))}</span>}
            </>
          )}
        </h1>
        <TodayProgress done={doneToday} left={todayCount} critical={crit} />
      </header>

      <FeatureIntro id="today" />

      <Digest blockers={all} />

      <WeekStrip />

      <section aria-label="Open items">
        {/* sticky control bar: what to look at, and how */}
        <div className="sticky top-14 z-20 -mx-4 mb-3 border-b bg-background/90 px-4 pt-2 pb-3 backdrop-blur md:top-0 md:mx-0 md:border-b-0 md:px-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border bg-card p-1">
              {(
                [
                  ['today', 'Today'],
                  ['week', 'This week'],
                  ['later', 'Later'],
                  ['snoozed', 'Snoozed'],
                ] as [Tab, string][]
              ).map(([k, label]) =>
                k === 'snoozed' && !lists.snoozed.length ? null : (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                    className={cn('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] transition-colors', tab === k ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}
                  >
                    {k === 'snoozed' && <AlarmClock className="size-3.5" />}
                    {label}
                    <span className={cn('tabular text-[11px]', tab === k ? 'opacity-70' : 'opacity-60')}>{lists[k].length}</span>
                  </button>
                ),
              )}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                aria-label="Filter by event"
                className="h-9 max-w-[160px] rounded-full border bg-card px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                <option value="all">All events</option>
                {events
                  .filter((e) => all.some((b) => b.eventId === e.id))
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.couple} · {hLabel(daysToEvent(e))}
                    </option>
                  ))}
              </select>
              <div className="flex rounded-full border bg-card p-0.5" role="group" aria-label="Group by">
                <button
                  onClick={() => setView('priority')}
                  aria-pressed={view === 'priority'}
                  title="Sort by priority"
                  className={cn('inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px]', view === 'priority' ? 'bg-foreground text-background' : 'text-muted-foreground')}
                >
                  <ListOrdered className="size-3.5" />
                  <span className="hidden sm:inline">Priority</span>
                </button>
                <button
                  onClick={() => setView('event')}
                  aria-pressed={view === 'event'}
                  title="Group by event"
                  className={cn('inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px]', view === 'event' ? 'bg-foreground text-background' : 'text-muted-foreground')}
                >
                  <Layers className="size-3.5" />
                  <span className="hidden sm:inline">By event</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {tab === 'snoozed' ? (
          <SnoozedList items={current} />
        ) : current.length === 0 ? (
          <AllClear tab={tab} onNext={tab === 'today' && lists.week.length ? () => setTab('week') : undefined} />
        ) : view === 'event' ? (
          <GroupedByEvent items={current} />
        ) : (
          <ByPriority items={current} />
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <Changes />
        <EventsGlance blockers={all} />
      </div>
    </div>
  )
}

function TodayProgress({ done, left, critical }: { done: number; left: number; critical: number }) {
  const total = done + left
  const pctDone = total ? (done / total) * 100 : 100
  return (
    <div className="mt-4 flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={Math.round(pctDone)} aria-valuemin={0} aria-valuemax={100} aria-label="Today's progress">
        <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${pctDone}%` }} />
      </div>
      <div className="shrink-0 text-[12px] text-muted-foreground tabular">
        <span className="text-foreground">{done}</span> done · {left} left
        {critical > 0 && <span className="text-critical"> · {critical} critical</span>}
      </div>
    </div>
  )
}

/** Priority view: critical & important first; info collapsed so the list stays short. */
function ByPriority({ items }: { items: Blocker[] }) {
  const [showInfo, setShowInfo] = React.useState(false)
  const main = items.filter((b) => b.severity !== 'info')
  const info = items.filter((b) => b.severity === 'info')
  return (
    <div className="space-y-3">
      {main.length > 0 && <BlockerList items={main} />}
      {info.length > 0 &&
        (showInfo || main.length === 0 ? (
          <BlockerList items={info} />
        ) : (
          <button onClick={() => setShowInfo(true)} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-3 text-[13px] text-muted-foreground hover:text-foreground">
            <ChevronDown className="size-4" /> Show {info.length} info item{info.length > 1 ? 's' : ''}
          </button>
        ))}
    </div>
  )
}

/** Event view: one card per wedding, nearest first. Portfolio items (cash) on top. */
function GroupedByEvent({ items }: { items: Blocker[] }) {
  const s = useAppState()
  const groups = new Map<string, Blocker[]>()
  for (const b of items) groups.set(b.eventId ?? '_portfolio', [...(groups.get(b.eventId ?? '_portfolio') ?? []), b])
  const ordered = [...groups.entries()].sort(([a], [b]) => {
    if (a === '_portfolio') return -1
    if (b === '_portfolio') return 1
    return daysToEvent(s.events.find((e) => e.id === a)!) - daysToEvent(s.events.find((e) => e.id === b)!)
  })
  return (
    <div className="space-y-4">
      {ordered.map(([id, list]) => (
        <EventGroup key={id} id={id} items={list} />
      ))}
    </div>
  )
}

function EventGroup({ id, items }: { id: string; items: Blocker[] }) {
  const s = useAppState()
  const e = s.events.find((x) => x.id === id)
  const [open, setOpen] = React.useState(true)
  const crit = items.filter((b) => b.severity === 'critical').length
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 border-b bg-muted/30 px-4 py-3 text-left hover:bg-muted/60">
        {e ? <Monogram couple={e.couple} className="size-8 text-[13px]" /> : <span className="flex size-8 items-center justify-center rounded-full border bg-card"><Wallet className="size-4 text-muted-foreground" /></span>}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{e ? e.couple : 'Across all events'}</div>
          <div className="text-[12px] text-muted-foreground">
            {e ? `${fmtWeekday(eventDate(e))} · ${getVenue(s, e.venueId)?.name}` : 'Cash and portfolio'}
          </div>
        </div>
        {e && <span className="font-display text-xl leading-none tabular">{hLabel(daysToEvent(e))}</span>}
        <span className={cn('rounded-full px-2 py-0.5 text-[11px] tabular', crit ? 'bg-critical-soft text-critical' : 'bg-secondary text-muted-foreground')}>{items.length}</span>
        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', !open && '-rotate-90')} />
      </button>
      {open && (
        <div className="divide-y">
          {items.map((b) => (
            <BlockerRow key={b.key} blocker={b} showEvent={false} />
          ))}
          {e && (
            <Link to={`/events/${e.id}`} className="flex items-center justify-center gap-1 py-2.5 text-[12px] text-muted-foreground hover:text-foreground">
              Open {e.couple} <ArrowRight className="size-3" />
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

function AllClear({ tab, onNext }: { tab: Tab; onNext?: () => void }) {
  const copy = {
    today: ['You’re clear for today', 'Every vendor, payment and change that needed you today is handled.'],
    week: ['Nothing else this week', 'Nothing more is due in the next 7 days.'],
    later: ['Nothing further out', 'No items beyond this week yet.'],
    snoozed: ['Nothing snoozed', ''],
  }[tab]
  return (
    <Empty icon={PartyPopper} title={copy[0]} body={copy[1]}>
      {onNext && (
        <Button size="sm" variant="outline" onClick={onNext} className="mt-2">
          Get ahead on this week <ArrowRight />
        </Button>
      )}
    </Empty>
  )
}

function SnoozedList({ items }: { items: Blocker[] }) {
  const s = useAppState()
  const { unsnooze } = useActions()
  if (!items.length) return <Empty icon={AlarmClock} title="Nothing snoozed" />
  return (
    <div className="divide-y rounded-xl border bg-card">
      {items.map((b) => {
        const e = b.eventId ? s.events.find((x) => x.id === b.eventId) : undefined
        const until = s.snoozed?.[b.key]
        return (
          <div key={b.key} className="flex items-center gap-3 px-4 py-3">
            <AlarmClock className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm">{b.title}</div>
              <div className="text-xs text-muted-foreground">
                {e ? `${e.couple} · ` : ''}back {until ? relDay(until) : 'soon'}
              </div>
            </div>
            <Button size="sm" variant="ghost" onClick={() => unsnooze(b.key)}>
              Wake now
            </Button>
          </div>
        )
      })}
    </div>
  )
}

function Digest({ blockers }: { blockers: Blocker[] }) {
  const s = useAppState()
  const me = useMe()
  const crit = blockers.filter((b) => b.severity === 'critical')
  // the nearest event with a non-money critical item is the one to watch
  const watchTop = crit
    .filter((b) => b.eventId && b.area !== 'money')
    .sort((a, b) => daysToEvent(s.events.find((e) => e.id === a.eventId)!) - daysToEvent(s.events.find((e) => e.id === b.eventId)!))[0]
  const watch = watchTop ? s.events.find((e) => e.id === watchTop.eventId) : undefined
  const cp = cashPosition(s)
  const overdue = s.receivables.filter((r) => !r.paidDate && daysUntil(r.dueDate) < 0)
  const pending = s.inbox.filter((i) => i.status === 'pending').length

  const lines: React.ReactNode[] = []
  if (watch)
    lines.push(
      <>
        <Link to={`/events/${watch.id}`} className="font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">
          {watch.couple}
        </Link>{' '}
        ({hLabel(daysToEvent(watch))}) is the one to watch{watchTop ? <> — {watchTop.title}.</> : '.'}
      </>,
    )
  if (me.role === 'owner' && cp.w7.projectedNoOverdue < 0)
    lines.push(
      <>
        Cash is tight this week: {idr(cp.w7.dueOut, { compact: true })} goes out to vendors
        {overdue.length ? <>, and {idr(overdue.reduce((a, r) => a + r.amount, 0), { compact: true })} is still overdue from clients</> : null}.
      </>,
    )
  if (pending) lines.push(<>{pending} forwarded message{pending > 1 ? 's' : ''} in your inbox can fill details for you.</>)
  if (!lines.length) lines.push(<>All events are on track. Enjoy the quiet.</>)

  return (
    <section className="rounded-2xl border bg-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="size-3.5" /> Daily digest · {s.settings.digestTime}
        </span>
        <span>Auto-summary from open items</span>
      </div>
      <div className="space-y-2 text-[15px] leading-relaxed text-pretty">
        {lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
    </section>
  )
}

function WeekStrip() {
  const s = useAppState()
  const events = upcomingEvents(s)
  const days = Array.from({ length: 7 }, (_, i) => d(i))
  return (
    <section>
      <SectionTitle action={<Link to="/calendar" className="text-[13px] text-muted-foreground hover:text-foreground">Calendar →</Link>}>Next 7 days</SectionTitle>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((day, i) => {
          const on = events.filter((e) => e.subEvents.some((x) => x.date === day) || e.setupDate === day)
          const collision = on.length > 1
          const label = new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(new Date(day + 'T00:00'))
          return (
            <div key={day} className={cn('flex min-h-[92px] flex-col rounded-xl border bg-card p-2', i === 0 && 'border-foreground/40')}>
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] text-muted-foreground">{label}</span>
                <span className="text-sm tabular">{Number(day.slice(8))}</span>
              </div>
              <div className="mt-auto space-y-1">
                {on.map((e) => {
                  const isSetup = e.setupDate === day && !e.subEvents.some((x) => x.date === day)
                  return (
                    <Link
                      key={e.id}
                      to={`/events/${e.id}`}
                      title={`${e.couple}${isSetup ? ' (setup)' : ''}`}
                      className={cn('block truncate rounded-md px-1.5 py-1 text-[10.5px] leading-tight', isSetup ? 'border border-dashed text-muted-foreground' : 'bg-foreground text-background')}
                    >
                      {e.couple.split(' & ')[0]}
                      <span className="hidden sm:inline"> & {e.couple.split(' & ')[1]}</span>
                    </Link>
                  )
                })}
                {collision && <div className="text-[10px] font-medium text-important">● {on.length} at once</div>}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Changes() {
  const s = useAppState()
  const items = s.activity.filter((a) => Date.now() - new Date(a.at).getTime() < 36 * 3600_000).slice(0, 8)
  return (
    <section>
      <SectionTitle>Changed since yesterday</SectionTitle>
      <div className="rounded-xl border bg-card">
        {items.length === 0 && <div className="p-5 text-sm text-muted-foreground">No changes.</div>}
        <ol className="divide-y">
          {items.map((a) => {
            const e = a.eventId ? s.events.find((x) => x.id === a.eventId) : undefined
            return (
              <li key={a.id} className="flex gap-3 px-4 py-3">
                <History className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1 text-[13px]">
                  <div className="text-pretty">{a.text}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {e ? `${e.couple} · ` : ''}
                    {a.actor} · {relTime(a.at)}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

function EventsGlance({ blockers }: { blockers: Blocker[] }) {
  const s = useAppState()
  const events = upcomingEvents(s).filter((e) => daysToEvent(e) <= 35)
  return (
    <section>
      <SectionTitle action={<Link to="/events" className="text-[13px] text-muted-foreground hover:text-foreground">All →</Link>}>Upcoming events</SectionTitle>
      <div className="divide-y rounded-xl border bg-card">
        {events.map((e) => {
          const bl = blockers.filter((b) => b.eventId === e.id)
          const areas = (['vendors', 'money', 'scope', 'timeline'] as const).map((a) => [a, areaStatus(bl, a)] as const)
          const worst = areas.find(([, v]) => v === 'at-risk') ?? areas.find(([, v]) => v === 'needs-attention')
          return (
            <Link key={e.id} to={`/events/${e.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/50">
              <Monogram couple={e.couple} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{e.couple}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {fmtWeekday(eventDate(e))} · {getVenue(s, e.venueId)?.name}
                </div>
                <div className="mt-1.5">{worst ? <TriState value={worst[1]} label={cap(worst[0])} /> : <span className="inline-flex items-center gap-1 text-[11px] text-ok"><CheckCircle2 className="size-3" /> All areas on track</span>}</div>
              </div>
              <div className="text-right">
                <div className="font-display text-2xl leading-none tabular">{hLabel(daysToEvent(e))}</div>
                <div className="mt-1 text-[11px] text-muted-foreground">{bl.length} open</div>
              </div>
              <ArrowRight className="size-4 text-muted-foreground" />
            </Link>
          )
        })}
      </div>
    </section>
  )
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

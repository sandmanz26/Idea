import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles, History, CheckCircle2 } from 'lucide-react'
import { useAppState, useMe } from '@/data/store'
import { computeBlockers, areaStatus, type Blocker } from '@/data/blockers'
import { daysToEvent, eventDate, getVenue, upcomingEvents, cashPosition } from '@/data/selectors'
import { BlockerList } from '@/components/blocker-row'
import { FeatureIntro, IntroButton } from '@/components/feature-intro'
import { Empty, Monogram, SectionTitle, TriState } from '@/components/brand'
import { d, daysUntil, fmtDateLong, hLabel, relTime, fmtWeekday, parseISODate } from '@/lib/date'
import { idr } from '@/lib/format'
import { cn } from '@/lib/utils'

export function TodayPage() {
  const s = useAppState()
  const me = useMe()
  const all = React.useMemo(() => computeBlockers(s), [s])
  const [filter, setFilter] = React.useState<string>('all')

  const filtered = all.filter((b) => (filter === 'all' ? true : filter === 'critical' ? b.severity === 'critical' : b.eventId === filter))
  const todayList = filtered.filter((b) => b.severity === 'critical' || daysUntil(b.due) <= 0)
  const weekList = filtered.filter((b) => !todayList.includes(b) && daysUntil(b.due) <= 7)
  const later = filtered.filter((b) => !todayList.includes(b) && !weekList.includes(b))

  const events = upcomingEvents(s)
  const nextSat = events.find((e) => daysToEvent(e) <= 7)
  const hour = new Date().getHours()
  const greet = hour < 11 ? 'Good morning' : hour < 15 ? 'Good afternoon' : 'Good evening'
  const todayCount = all.filter((b) => b.severity === 'critical' || daysUntil(b.due) <= 0).length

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
              {nextSat && <span className="text-muted-foreground"> before {new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(parseISODate(eventDate(nextSat)))}</span>}
            </>
          )}
        </h1>
      </header>

      <FeatureIntro id="today" />

      <Digest blockers={all} />

      <WeekStrip />

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
          All <span className="tabular opacity-60">{all.length}</span>
        </Chip>
        <Chip active={filter === 'critical'} onClick={() => setFilter('critical')}>
          Critical only <span className="tabular opacity-60">{all.filter((b) => b.severity === 'critical').length}</span>
        </Chip>
        {events
          .filter((e) => all.some((b) => b.eventId === e.id))
          .map((e) => (
            <Chip key={e.id} active={filter === e.id} onClick={() => setFilter(e.id)}>
              {e.couple} <span className="opacity-60">{hLabel(daysToEvent(e))}</span>
            </Chip>
          ))}
      </div>

      <Section title="Needs you today" items={todayList} empty="You're clear for today." />
      <Section title="This week" items={weekList} empty="Nothing else due in the next 7 days." />
      {later.length > 0 && <Section title="Later" items={later} />}

      <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <Changes />
        <EventsGlance blockers={all} />
      </div>
    </div>
  )
}

function Section({ title, items, empty }: { title: string; items: Blocker[]; empty?: string }) {
  return (
    <section>
      <SectionTitle count={items.length}>{title}</SectionTitle>
      {items.length ? <BlockerList items={items} /> : <Empty title={empty ?? 'All clear'} />}
    </section>
  )
}

function Chip({ active, children, onClick }: { active?: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn('inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] transition-colors', active ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-accent')}
    >
      {children}
    </button>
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

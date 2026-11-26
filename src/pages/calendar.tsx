import * as React from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react'
import { useAppState } from '@/data/store'
import { daysToEvent, eventDate, getVenue, visibleEvents } from '@/data/selectors'
import { PageHeader, SectionTitle } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { d, hLabel, toISODate, fmtWeekday } from '@/lib/date'
import { cn } from '@/lib/utils'

export function CalendarPage() {
  const s = useAppState()
  const [offset, setOffset] = React.useState(0)
  const base = new Date()
  const month = new Date(base.getFullYear(), base.getMonth() + offset, 1)
  const start = new Date(month)
  start.setDate(1 - ((month.getDay() + 6) % 7)) // Monday-first
  const cells = Array.from({ length: 42 }, (_, i) => {
    const x = new Date(start)
    x.setDate(start.getDate() + i)
    return toISODate(x)
  })
  const events = visibleEvents(s)
  type Item = { e: (typeof events)[number]; kind: 'event' | 'setup'; label: string }
  const on = (day: string): Item[] =>
    events.flatMap((e): Item[] => {
      const subs = e.subEvents.filter((x) => x.date === day)
      if (subs.length) return [{ e, kind: 'event', label: subs.map((x) => x.name).join(' · ') }]
      if (e.setupDate === day) return [{ e, kind: 'setup', label: 'Setup' }]
      return []
    })

  const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(month)
  const collisions = cells
    .filter((c) => c.slice(0, 7) === toISODate(month).slice(0, 7))
    .map((c) => ({ day: c, items: on(c) }))
    .filter((x) => x.items.length > 1)
  const agenda = events.filter((e) => daysToEvent(e) >= 0).sort((a, b) => eventDate(a).localeCompare(eventDate(b)))

  return (
    <div className="space-y-8">
      <PageHeader intro="calendar" title="Calendar" eyebrow="Every event and setup day, with collisions marked">
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="outline" onClick={() => setOffset((o) => o - 1)} aria-label="Previous month">
            <ChevronLeft />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setOffset(0)}>
            Today
          </Button>
          <Button size="icon-sm" variant="outline" onClick={() => setOffset((o) => o + 1)} aria-label="Next month">
            <ChevronRight />
          </Button>
        </div>
      </PageHeader>

      <section>
        <div className="mb-3 flex items-baseline justify-between px-1">
          <h2 className="font-display text-2xl">{monthLabel}</h2>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-foreground" /> Event
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm border border-dashed border-foreground" /> Setup
            </span>
          </div>
        </div>
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="grid grid-cols-7 border-b text-center text-[11px] text-muted-foreground">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => (
              <div key={x} className="py-2">
                {x}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((c, i) => {
              const items = on(c)
              const inMonth = c.slice(0, 7) === toISODate(month).slice(0, 7)
              const isToday = c === d(0)
              return (
                <div key={c} className={cn('min-h-[76px] border-b p-1.5 sm:min-h-[104px]', i % 7 !== 6 && 'border-r', !inMonth && 'bg-muted/40 text-muted-foreground')}>
                  <div className="mb-1 flex items-center justify-between">
                    <span className={cn('inline-flex size-6 items-center justify-center rounded-full text-xs tabular', isToday && 'bg-foreground text-background')}>{Number(c.slice(8))}</span>
                    {items.length > 1 && <AlertTriangle className="size-3.5 text-important" aria-label="Collision" />}
                  </div>
                  <div className="space-y-1">
                    {items.map(({ e, kind }) => (
                      <Link
                        key={e.id + kind}
                        to={`/events/${e.id}`}
                        className={cn('block truncate rounded px-1 py-0.5 text-[10px] leading-tight sm:text-[11px]', kind === 'event' ? 'bg-foreground text-background' : 'border border-dashed text-muted-foreground')}
                      >
                        {e.couple}
                      </Link>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {collisions.length > 0 && (
        <section>
          <SectionTitle count={collisions.length}>Collisions this month</SectionTitle>
          <div className="divide-y rounded-xl border bg-card">
            {collisions.map((c) => (
              <div key={c.day} className="flex gap-3 px-4 py-3">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-important" />
                <div className="text-sm">
                  <div className="font-medium">{fmtWeekday(c.day)}</div>
                  <div className="text-muted-foreground">
                    {c.items.map((x) => `${x.e.couple} (${x.kind === 'setup' ? 'setup' : x.label})`).join(' + ')}. Check crew split and shared stock; one lead per site.
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionTitle>Agenda</SectionTitle>
        <div className="divide-y rounded-xl border bg-card">
          {agenda.map((e) => (
            <Link key={e.id} to={`/events/${e.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-accent/40">
              <div className="w-14 text-center">
                <div className="text-[11px] text-muted-foreground uppercase">{new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(eventDate(e) + 'T00:00'))}</div>
                <div className="font-display text-2xl leading-none tabular">{Number(eventDate(e).slice(8))}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{e.couple}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {e.subEvents.map((x) => x.name).join(' · ')} — {getVenue(s, e.venueId)?.name}
                </div>
              </div>
              <span className="text-sm text-muted-foreground tabular">{hLabel(daysToEvent(e))}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

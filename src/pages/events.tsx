import * as React from 'react'
import { Link } from 'react-router-dom'
import { Plus, ArrowRight } from 'lucide-react'
import { useAppState } from '@/data/store'
import { computeBlockers, areaStatus } from '@/data/blockers'
import { daysToEvent, eventDate, eventLastDate, eventVendors, getUser, getVenue, visibleEvents, cardFilled } from '@/data/selectors'
import { Monogram, PageHeader, SectionTitle, SEVERITY } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { daysUntil, fmtWeekday, hLabel } from '@/lib/date'
import { cn } from '@/lib/utils'

export function EventsPage() {
  const s = useAppState()
  const blockers = React.useMemo(() => computeBlockers(s), [s])
  const events = visibleEvents(s).sort((a, b) => eventDate(a).localeCompare(eventDate(b)))
  const upcoming = events.filter((e) => daysUntil(eventLastDate(e)) >= 0)
  const past = events.filter((e) => daysUntil(eventLastDate(e)) < 0)

  const groups = [
    { title: 'Next 14 days', items: upcoming.filter((e) => daysToEvent(e) <= 14) },
    { title: 'Next 60 days', items: upcoming.filter((e) => daysToEvent(e) > 14 && daysToEvent(e) <= 60) },
    { title: 'Booked ahead', items: upcoming.filter((e) => daysToEvent(e) > 60) },
    { title: 'Delivered', items: past },
  ]

  return (
    <div>
      <PageHeader intro="events" title="Events" eyebrow={`${upcoming.length} upcoming`}>
        <Button asChild>
          <Link to="/events/new">
            <Plus /> New event
          </Link>
        </Button>
      </PageHeader>
      <div className="space-y-8">
        {groups
          .filter((g) => g.items.length)
          .map((g) => (
            <section key={g.title}>
              <SectionTitle count={g.items.length}>{g.title}</SectionTitle>
              <div className="divide-y rounded-xl border bg-card">
                {g.items.map((e) => {
                  const bl = blockers.filter((b) => b.eventId === e.id)
                  const crit = bl.filter((b) => b.severity === 'critical').length
                  const imp = bl.filter((b) => b.severity === 'important').length
                  const vs = eventVendors(s, e.id)
                  const ready = vs.filter((x) => x.status === 'confirmed' && (x.vendor.inHouse || cardFilled(x.card) === 6)).length
                  const days = daysToEvent(e)
                  return (
                    <Link key={e.id} to={`/events/${e.id}`} className={cn('flex items-center gap-4 px-4 py-4 transition-colors hover:bg-accent/40', days < 0 && 'opacity-70')}>
                      <Monogram couple={e.couple} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="truncate text-[15px] font-medium">{e.couple}</span>
                          <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">{e.code}</span>
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {fmtWeekday(eventDate(e))} · {getVenue(s, e.venueId)?.name} · {e.guestEstimate} pax · {getUser(s, e.leadId)?.name.split(' ')[0]}
                        </div>
                        {days >= 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                            <span>
                              Vendors <span className="text-foreground tabular">{ready}/{vs.length}</span> ready
                            </span>
                            {crit > 0 && <Dot sev="critical" n={crit} />}
                            {imp > 0 && <Dot sev="important" n={imp} />}
                            {crit + imp === 0 && <span className="text-ok">On track</span>}
                            <span className="hidden sm:inline">
                              {(['vendors', 'money', 'scope', 'timeline'] as const)
                                .filter((a) => areaStatus(bl, a) !== 'on-track')
                                .join(' · ')}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="font-display text-2xl leading-none tabular">{days >= 0 ? hLabel(days) : '✓'}</div>
                      </div>
                      <ArrowRight className="hidden size-4 text-muted-foreground sm:block" />
                    </Link>
                  )
                })}
              </div>
            </section>
          ))}
      </div>
    </div>
  )
}

function Dot({ sev, n }: { sev: 'critical' | 'important'; n: number }) {
  const S = SEVERITY[sev]
  return (
    <span className={cn('inline-flex items-center gap-1', S.text)}>
      <S.icon className="size-3" /> {n} {S.label.toLowerCase()}
    </span>
  )
}

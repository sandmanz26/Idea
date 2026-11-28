import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock } from 'lucide-react'
import type { Blocker } from '@/data/blockers'
import { dueLabel } from '@/data/blockers'
import { useAppState } from '@/data/store'
import { eventDate, getEvent, getUser } from '@/data/selectors'
import { SEVERITY, SeverityIcon } from './brand'
import { BlockerActions } from './blocker-actions'
import { daysUntil, hLabel } from '@/lib/date'
import { cn } from '@/lib/utils'

export function BlockerRow({ blocker, showEvent = true }: { blocker: Blocker; showEvent?: boolean }) {
  const s = useAppState()
  const e = blocker.eventId ? getEvent(s, blocker.eventId) : undefined
  const owner = blocker.ownerId ? getUser(s, blocker.ownerId) : undefined
  const overdue = daysUntil(blocker.due) < 0
  const sev = SEVERITY[blocker.severity]

  return (
    <div className="group relative flex gap-3 px-4 py-4 animate-in fade-in-0 duration-300 sm:px-5">
      <span className={cn('absolute top-4 bottom-4 left-0 w-[3px] rounded-r-full', sev.dot, blocker.severity === 'info' && 'opacity-40')} aria-hidden />
      <SeverityIcon severity={blocker.severity} className="mt-0.5 hidden sm:inline-flex" />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
          <span className={cn('font-medium', sev.text)}>{sev.label}</span>
          {showEvent && <span aria-hidden>·</span>}
          {showEvent && e ? (
            <Link to={`/events/${e.id}`} className="inline-flex items-center gap-0.5 font-medium text-foreground hover:underline">
              {e.couple}
              <span className="font-normal text-muted-foreground"> · {hLabel(daysUntil(eventDate(e)))}</span>
            </Link>
          ) : !e && showEvent ? (
            <span className="font-medium text-foreground">Portfolio</span>
          ) : null}
          <span aria-hidden>·</span>
          <span className={cn('inline-flex items-center gap-1', overdue && 'text-critical')}>
            <Clock className="size-3" />
            {dueLabel(blocker)}
          </span>
        </div>
        <div className="text-[15px] leading-snug font-medium text-pretty">{blocker.title}</div>
        <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground text-pretty">{blocker.detail}</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <BlockerActions blocker={blocker} />
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            {blocker.escalation && <span className="hidden md:inline">{blocker.escalation}</span>}
            {owner && (
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-secondary text-[10px] font-medium text-foreground" title={`Owner: ${owner.name}`}>
                {owner.initials}
              </span>
            )}
            {!showEvent && blocker.rule && <span className="hidden sm:inline">{blocker.rule}</span>}
            {showEvent && e && (
              <Link to={`/events/${e.id}`} className="hidden items-center gap-0.5 hover:text-foreground sm:inline-flex">
                Open <ArrowUpRight className="size-3" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function BlockerList({ items, showEvent = true }: { items: Blocker[]; showEvent?: boolean }) {
  return (
    <div className="divide-y overflow-hidden rounded-xl border bg-card">
      {items.map((b) => (
        <BlockerRow key={b.key} blocker={b} showEvent={showEvent} />
      ))}
    </div>
  )
}

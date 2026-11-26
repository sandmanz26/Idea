import * as React from 'react'
import { useParams } from 'react-router-dom'
import { Check, CheckCircle2, Circle } from 'lucide-react'
import { useAppState } from '@/data/store'
import { useActions } from '@/data/actions'
import { daysToEvent, eventDate, getVenue } from '@/data/selectors'
import type { Lang } from '@/data/types'
import { PublicFrame } from './public-vendor'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { locale, makeT } from '@/lib/i18n'
import { fmtDateLong, parseISODate } from '@/lib/date'
import { idr } from '@/lib/format'
import { cn } from '@/lib/utils'

/*
 * White-label client page. Calm by design: milestones, approvals and the
 * payment schedule. Never shows vendors' status, internal flags or margins.
 */
export function PublicClientPage() {
  const { token } = useParams()
  const s = useAppState()
  const a = useActions()
  const [lang, setLang] = React.useState<Lang>('id')
  const [confirm, setConfirm] = React.useState<{ id: string; approve: boolean } | null>(null)
  const t = makeT(lang)
  const loc = locale(lang)
  const e = s.events.find((x) => x.clientToken === token)

  if (!e)
    return (
      <PublicFrame org="ReadyDay" lang={lang} setLang={setLang}>
        <p className="py-20 text-center text-muted-foreground">{t('notFound')}</p>
      </PublicFrame>
    )

  const venue = getVenue(s, e.venueId)!
  const days = daysToEvent(e)
  const pending = s.changeOrders.filter((c) => c.eventId === e.id && c.status === 'sent')
  const decided = s.changeOrders.filter((c) => c.eventId === e.id && (c.status === 'approved' || c.status === 'declined'))
  const pays = s.receivables.filter((r) => r.eventId === e.id).sort((x, y) => x.dueDate.localeCompare(y.dueDate))
  const short = (iso: string) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(parseISODate(iso))
  const doneCount = e.milestones.filter((m) => m.done).length
  const co = confirm ? s.changeOrders.find((c) => c.id === confirm.id) : undefined

  return (
    <PublicFrame org={s.org.shortName} lang={lang} setLang={setLang} intro="client-page">
      <section className="py-6 text-center">
        <div className="mb-3 text-[11px] tracking-[0.2em] text-muted-foreground uppercase">The wedding of</div>
        <h1 className="font-display text-[52px] leading-[0.95] text-balance">{e.couple}</h1>
        <div className="mt-4 text-sm text-muted-foreground">{fmtDateLong(eventDate(e), loc)}</div>
        <div className="text-sm text-muted-foreground">{venue.name}</div>
        {days >= 0 && (
          <div className="mt-6 inline-flex items-baseline gap-2 rounded-full border bg-card px-5 py-2">
            <span className="font-display text-3xl tabular">{days}</span>
            <span className="text-sm text-muted-foreground">{t('daysToGo')}</span>
          </div>
        )}
      </section>

      {pending.length > 0 && (
        <section className="mt-2 rounded-2xl border bg-card p-4">
          <h2 className="mb-1 text-[15px] font-medium">{t('approvals')}</h2>
          <p className="mb-3 text-xs text-muted-foreground">{t('extraNote')}</p>
          <div className="space-y-3">
            {pending.map((c) => (
              <div key={c.id} className="rounded-xl bg-muted/60 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium">{c.title}</div>
                  <div className="shrink-0 text-sm tabular">{idr(c.price)}</div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => setConfirm({ id: c.id, approve: false })}>
                    {t('decline')}
                  </Button>
                  <Button onClick={() => setConfirm({ id: c.id, approve: true })}>{t('approve')}</Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-4 rounded-2xl border bg-card p-4">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-[15px] font-medium">{t('progress')}</h2>
          <span className="text-xs text-muted-foreground tabular">
            {doneCount}/{e.milestones.length}
          </span>
        </div>
        <ol className="relative">
          {e.milestones.map((m, i) => (
            <li key={m.id} className="relative flex gap-3 pb-5 last:pb-0">
              {i < e.milestones.length - 1 && <span className={cn('absolute top-6 bottom-0 left-[11px] w-px', m.done ? 'bg-foreground/40' : 'bg-border')} />}
              <span className={cn('relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border', m.done ? 'border-foreground bg-foreground text-background' : 'bg-card')}>
                {m.done ? <Check className="size-3.5" /> : <span className="size-1.5 rounded-full bg-border" />}
              </span>
              <div className="pt-0.5">
                <div className={cn('text-sm', !m.done && 'text-muted-foreground')}>{m.label[lang]}</div>
                {m.date && <div className="text-[11px] text-muted-foreground">{short(m.date)}</div>}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{t('calm')}</p>
      </section>

      <section className="mt-4 rounded-2xl border bg-card p-4">
        <h2 className="mb-3 text-[15px] font-medium">{t('programme')}</h2>
        <ul className="space-y-2 text-sm">
          {e.subEvents.map((x) => (
            <li key={x.id} className="flex justify-between gap-3">
              <span>{x.name}</span>
              <span className="text-muted-foreground tabular">
                {short(x.date)} · {x.start}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-2xl border bg-card p-4">
        <h2 className="mb-3 text-[15px] font-medium">{t('schedule')}</h2>
        <div className="divide-y">
          {pays.map((r) => (
            <div key={r.id} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <div>{r.label}</div>
                <div className="text-xs text-muted-foreground">{r.paidDate ? `${t('paid')} · ${short(r.paidDate)}` : `${t('due')} ${short(r.dueDate)}`}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular">{idr(r.amount)}</span>
                {r.paidDate ? <CheckCircle2 className="size-4 text-ok" /> : <Circle className="size-4 text-muted-foreground" />}
              </div>
            </div>
          ))}
        </div>
        {decided.length > 0 && (
          <div className="mt-3 border-t pt-3 text-xs text-muted-foreground">
            {decided.map((c) => (
              <div key={c.id} className="flex justify-between py-0.5">
                <span>{c.title}</span>
                <span>{c.status === 'approved' ? t('approved') : t('declined')}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        {t('preparedBy')} {s.org.name}
      </p>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm?.approve ? t('approve') : t('decline')}?</DialogTitle>
            <DialogDescription>
              {co?.title} · {co && idr(co.price)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              ←
            </Button>
            <Button
              variant={confirm?.approve ? 'default' : 'outline'}
              onClick={() => {
                if (confirm) a.clientDecide(confirm.id, confirm.approve)
                setConfirm(null)
              }}
            >
              {confirm?.approve ? t('approve') : t('decline')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PublicFrame>
  )
}

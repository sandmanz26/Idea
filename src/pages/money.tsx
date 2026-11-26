import * as React from 'react'
import { Link } from 'react-router-dom'
import { AlertOctagon, CheckCircle2, Lock, Pencil, Table2, LineChart } from 'lucide-react'
import { useAppState, useMe } from '@/data/store'
import { useActions } from '@/data/actions'
import { cashPosition, cashSeries, daysToEvent, eventMoney, HELD_HORIZON_DAYS, getEvent, visibleEvents } from '@/data/selectors'
import { Empty, PageHeader, SectionTitle } from '@/components/brand'
import { CashChart } from '@/components/cash-chart'
import { Stat } from '@/pages/event'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { d, daysUntil, fmtDate, hLabel, relDay, relTime } from '@/lib/date'
import { idr } from '@/lib/format'
import { cn } from '@/lib/utils'

export function MoneyPage() {
  const s = useAppState()
  const me = useMe()
  const a = useActions()
  const [edit, setEdit] = React.useState(false)
  const [bal, setBal] = React.useState('')
  const [view, setView] = React.useState<'chart' | 'table'>('chart')
  const [allOut, setAllOut] = React.useState(false)

  if (me.role !== 'owner') return <Empty icon={Lock} title="Owner only" body="The cash view shows margins and cash across all events, so only the owner sees it." />

  const cp = cashPosition(s)
  const series = cashSeries(s, 90)
  const low30 = series.slice(0, 31).reduce((m, p) => (p.balance < m.balance ? p : m), series[0])
  const using = Math.max(0, cp.held - low30.balance)

  const windows = [cp.w7, cp.w30, cp.w60]
  const upcomingOut = s.obligations.filter((o) => !o.paidDate && o.dueDate <= d(30)).sort((x, y) => x.dueDate.localeCompare(y.dueDate))
  const overdueIn = s.receivables.filter((r) => !r.paidDate && daysUntil(r.dueDate) < 0)
  const evs = visibleEvents(s).filter((e) => daysToEvent(e) >= -14 && daysToEvent(e) <= HELD_HORIZON_DAYS).sort((x, y) => daysToEvent(x) - daysToEvent(y))

  return (
    <div className="space-y-8">
      <PageHeader intro="money" title="Money" eyebrow="Track only · ReadyDay never holds or moves funds" />

      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-[12px] text-muted-foreground">
            Cash on hand
            <button onClick={() => { setBal(String(s.org.cashOnHand)); setEdit(true) }} className="inline-flex items-center gap-1 hover:text-foreground">
              <Pencil className="size-3" /> Update
            </button>
          </div>
          <div className="mt-1 font-display text-[30px] leading-tight tabular">{idr(cp.cash, { compact: true })}</div>
          <div className="text-[11px] text-muted-foreground">Updated {relTime(s.org.cashUpdatedAt)}</div>
        </div>
        <Stat label={`Held for events > ${HELD_HORIZON_DAYS} days out`} value={idr(cp.held, { compact: true })} sub="Client deposits not yet matched to costs" />
        <Stat label="Free cash" value={<span className={cn(cp.free < 0 && 'text-critical')}>{idr(cp.free, { compact: true })}</span>} sub="Cash minus held deposits" />
      </div>

      {using > 0 && (
        <div className="flex gap-3 rounded-xl border border-important/40 bg-important-soft p-4">
          <AlertOctagon className="mt-0.5 size-5 shrink-0 text-important" />
          <div className="text-sm text-pretty">
            <div className="font-medium">Deposit check: {idr(using, { compact: true })} of later clients' deposits is funding bills in the next 30 days.</div>
            <div className="mt-0.5 text-muted-foreground">
              Lowest projected balance is {idr(low30.balance, { compact: true })} on {fmtDate(low30.date)}, below the {idr(cp.held, { compact: true })} you hold for{' '}
              {s.events.filter((e) => daysToEvent(e) > HELD_HORIZON_DAYS).map((e) => e.couple).join(' and ')}. Chase overdue payments first.
            </div>
          </div>
        </div>
      )}

      <section className="rounded-2xl border bg-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium">Projected balance · next 90 days</h2>
            <p className="text-xs text-muted-foreground">If every client pays on the due date and every vendor is paid on time.</p>
          </div>
          <div className="flex rounded-full border p-0.5">
            <button onClick={() => setView('chart')} className={cn('inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs', view === 'chart' && 'bg-foreground text-background')}>
              <LineChart className="size-3.5" /> Chart
            </button>
            <button onClick={() => setView('table')} className={cn('inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs', view === 'table' && 'bg-foreground text-background')}>
              <Table2 className="size-3.5" /> Table
            </button>
          </div>
        </div>
        {view === 'chart' ? (
          <CashChart data={series} held={cp.held} />
        ) : (
          <div className="max-h-72 overflow-y-auto rounded-lg border text-sm">
            <table className="w-full">
              <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-normal">Date</th>
                  <th className="px-3 py-2 text-right font-normal">In</th>
                  <th className="px-3 py-2 text-right font-normal">Out</th>
                  <th className="px-3 py-2 text-right font-normal">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y tabular">
                {series
                  .filter((p, i) => i === 0 || p.inflow || p.outflow)
                  .map((p) => (
                    <tr key={p.date}>
                      <td className="px-3 py-1.5">{fmtDate(p.date)}</td>
                      <td className="px-3 py-1.5 text-right text-ok">{p.inflow ? idr(p.inflow, { compact: true }) : ''}</td>
                      <td className="px-3 py-1.5 text-right">{p.outflow ? idr(p.outflow, { compact: true }) : ''}</td>
                      <td className={cn('px-3 py-1.5 text-right', p.balance < cp.held && 'text-important')}>{idr(p.balance, { compact: true })}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <SectionTitle>Shortfall check</SectionTitle>
        <div className="grid gap-2 sm:grid-cols-3">
          {windows.map((w) => {
            const worstOk = w.worstCase >= 0
            const ok = w.projectedNoOverdue >= 0
            return (
              <div key={w.days} className="rounded-xl border bg-card p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium">Next {w.days} days</span>
                  {ok ? (
                    <span className="inline-flex items-center gap-1 text-xs text-ok">
                      <CheckCircle2 className="size-3.5" /> Covered
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-critical">
                      <AlertOctagon className="size-3.5" /> Short
                    </span>
                  )}
                </div>
                <dl className="space-y-1 text-[13px]">
                  <Row k="Due to vendors" v={idr(w.dueOut, { compact: true })} />
                  <Row k="Expected from clients" v={idr(w.expectedIn, { compact: true })} sub={w.overdueIn ? `${idr(w.overdueIn, { compact: true })} overdue` : undefined} />
                  <Row k="If clients pay on time" v={idr(w.projected, { compact: true })} strong neg={w.projected < 0} />
                  <Row k="If overdue stays unpaid" v={idr(w.projectedNoOverdue, { compact: true })} neg={w.projectedNoOverdue < 0} />
                  <Row k="If nobody pays" v={idr(w.worstCase, { compact: true })} neg={!worstOk} muted />
                </dl>
              </div>
            )
          })}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <SectionTitle count={upcomingOut.length}>Due out · 30 days</SectionTitle>
          <div className="divide-y rounded-xl border bg-card">
            {(allOut ? upcomingOut : upcomingOut.slice(0, 8)).map((o) => (
              <div key={o.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{o.payee}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {getEvent(s, o.eventId)?.couple} · {o.label}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm tabular">{idr(o.amount, { compact: true })}</div>
                  <div className={cn('text-[11px] text-muted-foreground', daysUntil(o.dueDate) <= 2 && 'text-important')}>{relDay(o.dueDate)}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => a.payOut([o.id])}>
                  Paid
                </Button>
              </div>
            ))}
            {upcomingOut.length > 8 && (
              <button onClick={() => setAllOut((x) => !x)} className="w-full px-4 py-2.5 text-center text-[13px] text-muted-foreground hover:text-foreground">
                {allOut ? 'Show less' : `Show all ${upcomingOut.length}`}
              </button>
            )}
          </div>
        </section>
        <section>
          <SectionTitle count={overdueIn.length}>Overdue from clients</SectionTitle>
          {overdueIn.length ? (
            <div className="divide-y rounded-xl border bg-card">
              {overdueIn.map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{getEvent(s, r.eventId)?.couple}</div>
                    <div className="text-xs text-critical">
                      {r.label} · {-daysUntil(r.dueDate)}d late
                    </div>
                  </div>
                  <div className="text-sm tabular">{idr(r.amount, { compact: true })}</div>
                  <Button size="sm" variant="outline" onClick={() => a.recordIn(r.id)}>
                    Received
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="No overdue payments" />
          )}

          <div className="mt-8">
            <SectionTitle>Margin per event</SectionTitle>
            <div className="divide-y rounded-xl border bg-card">
              {evs.map((e) => {
                const m = eventMoney(s, e.id)
                return (
                  <Link key={e.id} to={`/events/${e.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-accent/40">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">{e.couple}</div>
                      <div className="text-xs text-muted-foreground">
                        {daysToEvent(e) >= 0 ? hLabel(daysToEvent(e)) : 'Delivered'} · contract {idr(m.contract, { compact: true })}
                      </div>
                    </div>
                    <div className="w-24">
                      <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(0, Math.min(100, m.marginPct * 100))}%` }} />
                      </div>
                    </div>
                    <div className="w-20 text-right text-sm tabular">{Math.round(m.marginPct * 100)}%</div>
                  </Link>
                )
              })}
            </div>
            <p className="mt-2 px-1 text-[11px] text-muted-foreground">Events in the next 60 days. Costs include vendor obligations and costed extras; in-house labour and stock costing arrive in V2.</p>
          </div>
        </section>
      </div>

      <Dialog open={edit} onOpenChange={setEdit}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update cash on hand</DialogTitle>
            <DialogDescription>Use your bank balance across business accounts. Bank connections come later.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label>Balance (Rp)</Label>
            <Input autoFocus inputMode="numeric" value={bal} onChange={(e) => setBal(e.target.value.replace(/\D/g, ''))} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEdit(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                a.setOrg({ cashOnHand: Number(bal), cashUpdatedAt: new Date().toISOString() })
                setEdit(false)
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Row({ k, v, sub, strong, neg, muted }: { k: string; v: string; sub?: string; strong?: boolean; neg?: boolean; muted?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-2', muted && 'text-muted-foreground')}>
      <dt className="text-muted-foreground">
        {k}
        {sub && <span className="block text-[11px] text-critical">{sub}</span>}
      </dt>
      <dd className={cn('tabular', strong && 'font-medium', neg && 'text-critical')}>{v}</dd>
    </div>
  )
}

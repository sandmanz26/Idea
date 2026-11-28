import * as React from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  MapPin,
  Users,
  Phone,
  Send,
  Link2,
  CheckCircle2,
  Circle,
  Lock,
  Plus,
  Truck,
  Boxes,
  CloudRain,
  ScrollText,
} from 'lucide-react'
import { useAppState, useMe } from '@/data/store'
import { useActions } from '@/data/actions'
import { areaStatus, blockersForEvent, type Area } from '@/data/blockers'
import { CATEGORY_LABEL, cardFilled, daysToEvent, eventDate, eventMoney, eventVendors, getUser, getVenue } from '@/data/selectors'
import { READINESS_FIELDS } from '@/data/types'
import { BlockerList, BlockerRow } from '@/components/blocker-row'
import { FeatureIntro, IntroButton } from '@/components/feature-intro'
import { Empty, Monogram, TriState, VendorStatusBadge } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { VendorSheet } from '@/pages/vendors'
import { addDays, daysUntil, fmtDate, fmtDateLong, hLabel, relDay, relTime } from '@/lib/date'
import { idr } from '@/lib/format'
import { cn } from '@/lib/utils'

export const FIELD_LABEL: Record<string, string> = {
  arrivalWindow: 'Arrival window',
  loadInContact: 'Load-in contact',
  vehicle: 'Vehicle & plate',
  powerNeeds: 'Power needs',
  crewCount: 'Crew count',
  backupContact: 'Backup contact',
}

export function linkFor(path: string) {
  return `${window.location.origin}${window.location.pathname}#${path}`
}

export function copyLink(path: string, what: string) {
  const url = linkFor(path)
  navigator.clipboard?.writeText(url).catch(() => {})
  toast.success(`${what} link copied`, { description: 'Paste it into WhatsApp. They need no account.' })
}

export function EventPage() {
  const { id } = useParams()
  const s = useAppState()
  const me = useMe()
  const e = s.events.find((x) => x.id === id)
  const [tab, setTab] = React.useState('blockers')
  const tabsRef = React.useRef<HTMLDivElement>(null)
  if (!e) return <Empty title="Event not found" />
  if (me.role === 'lead' && e.leadId !== me.id)
    return (
      <Empty icon={Lock} title="Not assigned to you" body="Project leads see the events they run. Ask the owner to assign you.">
        <Button asChild variant="outline" size="sm">
          <Link to="/events">Back to events</Link>
        </Button>
      </Empty>
    )

  const venue = getVenue(s, e.venueId)!
  const lead = getUser(s, e.leadId)!
  const blockers = blockersForEvent(s, e.id)
  const days = daysToEvent(e)
  const area = (a: Area) => areaStatus(blockers, a)
  const openTab = (t: string) => {
    setTab(t)
    requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <div>
      <Link to="/events" className="mb-5 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Events
      </Link>

      <header className="mb-6 flex flex-wrap items-start gap-4">
        <Monogram couple={e.couple} className="size-14 text-2xl" />
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            <span className="font-mono text-[11px]">{e.code}</span>·<span>{e.tradition}</span>·<span>{e.packageName}</span>
            <IntroButton id="event" className="ml-1 h-7" />
          </div>
          <h1 className="font-display text-[36px] leading-none md:text-[44px]">{e.couple}</h1>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            <span>{fmtDateLong(eventDate(e))}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" /> {venue.name}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" /> {e.guestEstimate} pax {e.headcountConfirmed ? '(final)' : '(estimate)'}
            </span>
            <span>Lead: {lead.name}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="font-display text-5xl leading-none tabular">{days >= 0 ? hLabel(days) : 'Done'}</div>
          <div className="mt-1 text-xs text-muted-foreground">{days > 0 ? `${days} days to go` : days === 0 ? 'Today' : 'Delivered'}</div>
        </div>
      </header>

      <FeatureIntro id="event" />

      {blockers[0] && (
        <section className="mb-4 overflow-hidden rounded-2xl border border-foreground/15 bg-card shadow-[0_1px_0_0_var(--border)]">
          <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase sm:px-5">
            <span>Do this next</span>
            {blockers.length > 1 && (
              <button onClick={() => openTab('blockers')} className="normal-case tracking-normal hover:text-foreground">
                +{blockers.length - 1} more →
              </button>
            )}
          </div>
          <BlockerRow blocker={blockers[0]} showEvent={false} />
        </section>
      )}

      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(['vendors', 'money', 'scope', 'timeline'] as Area[]).map((a) => {
          const list = blockers.filter((b) => b.area === a)
          const top = list[0]
          return (
            <button
              key={a}
              onClick={() => openTab(a)}
              className={cn('flex flex-col items-start gap-2 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-accent/50', tab === a && 'border-foreground/40')}
            >
              <span className="flex w-full items-center justify-between text-[12px] text-muted-foreground capitalize">
                {a}
                {list.length > 0 && <span className="normal-case tabular">{list.length} open</span>}
              </span>
              <TriState value={area(a)} />
              <span className="line-clamp-2 text-[12px] leading-snug text-muted-foreground">{top ? top.title : 'Nothing open'}</span>
            </button>
          )
        })}
      </div>

      <div className="mb-8 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => copyLink(`/c/${e.clientToken}`, 'Client page')}>
          <Copy /> Copy client page link
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link to={`/c/${e.clientToken}`} target="_blank">
            <ExternalLink /> Preview as client
          </Link>
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <div ref={tabsRef} className="sticky top-14 z-20 -mx-4 scroll-mt-14 bg-background/92 px-4 backdrop-blur md:top-0 md:mx-0 md:scroll-mt-0 md:px-0">
        <TabsList>
          <TabsTrigger value="blockers">
            Blockers <span className="text-xs tabular opacity-60">{blockers.length}</span>
          </TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
          <TabsTrigger value="money">Money</TabsTrigger>
          <TabsTrigger value="scope">Scope</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="crew" disabled>
            <Truck /> Crew <Badge variant="outline">V2</Badge>
          </TabsTrigger>
          <TabsTrigger value="stock" disabled>
            <Boxes /> Stock <Badge variant="outline">V2</Badge>
          </TabsTrigger>
        </TabsList>
        </div>

        <TabsContent value="blockers">
          {blockers.length ? <BlockerList items={blockers} showEvent={false} /> : <Empty title="No open items" body="Every vendor, payment and change for this event is covered." />}
        </TabsContent>
        <TabsContent value="vendors">
          <VendorsTab eventId={e.id} />
        </TabsContent>
        <TabsContent value="money">
          <MoneyTab eventId={e.id} />
        </TabsContent>
        <TabsContent value="scope">
          <ScopeTab eventId={e.id} />
        </TabsContent>
        <TabsContent value="timeline">
          <TimelineTab eventId={e.id} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ───────────────────────────── vendors ─────────────────────────────

function VendorsTab({ eventId }: { eventId: string }) {
  const s = useAppState()
  const a = useActions()
  const list = eventVendors(s, eventId)
  const [open, setOpen] = React.useState<string | null>(null)
  const ready = list.filter((x) => x.status === 'confirmed' && (x.vendor.inHouse || cardFilled(x.card) === 6)).length

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
        <div className="flex-1">
          <div className="text-sm font-medium">
            {ready} of {list.length} vendors ready
          </div>
          <Progress value={(ready / list.length) * 100} className="mt-2" indicatorClassName="bg-brand" />
        </div>
        <div className="text-right text-[12px] text-muted-foreground">
          Reminder ladder
          <div className="font-mono text-[11px] text-foreground">H-14 · H-7 · H-3 · H-1</div>
        </div>
      </div>
      <div className="divide-y rounded-xl border bg-card">
        {list.map((x) => {
          const filled = cardFilled(x.card)
          return (
            <div key={x.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              <button onClick={() => setOpen(x.vendor.id)} className="min-w-0 flex-1 text-left">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{x.vendor.name}</span>
                  {x.vendor.inHouse && <Badge variant="outline">In-house</Badge>}
                </div>
                <div className="text-xs text-muted-foreground">
                  {CATEGORY_LABEL[x.vendor.category].en}
                  {x.card.arrivalWindow && <> · arrives {x.card.arrivalWindow}</>}
                  {x.remindersSent > 0 && x.status === 'unconfirmed' && (
                    <>
                      {' '}
                      · {x.remindersSent} reminder{x.remindersSent > 1 ? 's' : ''}
                      {x.lastReminderAt && `, last ${relTime(x.lastReminderAt)}`}
                    </>
                  )}
                  {x.eta && <> · <span className="text-ok">{x.eta === 'arrived' ? 'Arrived' : 'On the way'}</span></>}
                </div>
              </button>
              <VendorStatusBadge status={x.status} filled={x.vendor.inHouse ? undefined : filled} />
              <div className="flex items-center gap-1">
                {x.status === 'unconfirmed' || filled < 6 ? (
                  <Button size="sm" variant="outline" onClick={() => a.nudge(x.id)}>
                    <Send /> Remind
                  </Button>
                ) : null}
                <Button size="icon-sm" variant="ghost" aria-label="Copy vendor link" onClick={() => copyLink(`/v/${x.token}`, x.vendor.name)}>
                  <Link2 />
                </Button>
                <Button size="icon-sm" variant="ghost" asChild aria-label="Open vendor link">
                  <Link to={`/v/${x.token}`} target="_blank">
                    <ExternalLink />
                  </Link>
                </Button>
              </div>
              {x.status === 'confirmed' && !x.vendor.inHouse && filled < 6 && (
                <div className="flex w-full flex-wrap gap-1.5 pl-0">
                  {READINESS_FIELDS.map((f) => (
                    <span key={f} className={cn('rounded-full border px-2 py-0.5 text-[11px]', x.card[f] ? 'border-transparent bg-ok-soft text-ok' : 'border-dashed text-muted-foreground')}>
                      {x.card[f] ? '✓ ' : ''}
                      {FIELD_LABEL[f]}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <VendorSheet vendorId={open} onOpenChange={(o) => !o && setOpen(null)} />
    </div>
  )
}

// ───────────────────────────── money ─────────────────────────────

function MoneyTab({ eventId }: { eventId: string }) {
  const s = useAppState()
  const me = useMe()
  const a = useActions()
  const m = eventMoney(s, eventId)
  const rec = s.receivables.filter((r) => r.eventId === eventId).sort((x, y) => x.dueDate.localeCompare(y.dueDate))
  const obl = s.obligations.filter((o) => o.eventId === eventId).sort((x, y) => x.dueDate.localeCompare(y.dueDate))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Contract + extras" value={idr(m.contract, { compact: true })} />
        <Stat label="Received" value={idr(m.received, { compact: true })} sub={`${idr(m.outstandingIn, { compact: true })} to come`} />
        <Stat label="Paid to vendors" value={idr(m.paidOut, { compact: true })} sub={`${idr(m.outstandingOut, { compact: true })} still owed`} />
        {me.role === 'owner' ? (
          <Stat label="Margin" value={idr(m.margin, { compact: true })} sub={`${Math.round(m.marginPct * 100)}% of contract`} />
        ) : (
          <Stat label="Margin" value={<span className="inline-flex items-center gap-1 text-muted-foreground"><Lock className="size-4" /> Owner only</span>} />
        )}
      </div>

      <LedgerTable
        title="Client payments"
        rows={rec.map((r) => ({
          id: r.id,
          title: r.label,
          sub: r.paidDate ? `Received ${fmtDate(r.paidDate)}` : `Due ${relDay(r.dueDate)}`,
          amount: r.amount,
          state: r.paidDate ? 'paid' : daysUntil(r.dueDate) < 0 ? 'overdue' : 'open',
          action: !r.paidDate ? (
            <Button size="sm" variant="outline" onClick={() => a.recordIn(r.id)}>
              Mark received
            </Button>
          ) : null,
        }))}
      />
      <LedgerTable
        title="Owed to vendors & crew"
        rows={obl.map((o) => ({
          id: o.id,
          title: o.payee,
          sub: `${o.label} · ${o.paidDate ? `paid ${fmtDate(o.paidDate)}${o.proof ? ` · ${o.proof}` : ''}` : `due ${relDay(o.dueDate)}`}`,
          amount: o.amount,
          state: o.paidDate ? 'paid' : daysUntil(o.dueDate) < 0 ? 'overdue' : 'open',
          action:
            !o.paidDate && me.role === 'owner' ? (
              <Button size="sm" variant="outline" onClick={() => a.payOut([o.id])}>
                Mark paid
              </Button>
            ) : null,
        }))}
      />
      <p className="text-xs text-muted-foreground">ReadyDay tracks money; it never holds or moves funds. Amounts read by AI are always confirmed by a person.</p>
    </div>
  )
}

export function Stat({ label, value, sub, className }: { label: string; value: React.ReactNode; sub?: string; className?: string }) {
  return (
    <div className={cn('rounded-xl border bg-card p-4', className)}>
      <div className="text-[12px] text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-[26px] leading-tight tabular">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  )
}

function LedgerTable({ title, rows }: { title: string; rows: { id: string; title: string; sub: string; amount: number; state: 'paid' | 'overdue' | 'open'; action: React.ReactNode }[] }) {
  return (
    <section>
      <h3 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
      <div className="divide-y rounded-xl border bg-card">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-3 px-4 py-3">
            {r.state === 'paid' ? <CheckCircle2 className="size-4 shrink-0 text-ok" /> : <Circle className={cn('size-4 shrink-0', r.state === 'overdue' ? 'text-critical' : 'text-muted-foreground')} />}
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm">{r.title}</div>
              <div className={cn('truncate text-xs text-muted-foreground', r.state === 'overdue' && 'text-critical')}>{r.state === 'overdue' ? 'Overdue · ' : ''}{r.sub}</div>
            </div>
            <div className={cn('text-sm tabular', r.state === 'paid' && 'text-muted-foreground')}>{idr(r.amount, { compact: true })}</div>
            <div className="hidden w-[120px] justify-end sm:flex">{r.action}</div>
          </div>
        ))}
        {rows.length === 0 && <div className="p-4 text-sm text-muted-foreground">Nothing yet.</div>}
      </div>
    </section>
  )
}

// ───────────────────────────── scope ─────────────────────────────

function ScopeTab({ eventId }: { eventId: string }) {
  const s = useAppState()
  const me = useMe()
  const a = useActions()
  const items = s.scope.filter((x) => x.eventId === eventId)
  const reqs = s.requests.filter((q) => q.eventId === eventId).sort((x, y) => y.receivedAt.localeCompare(x.receivedAt))
  const cos = s.changeOrders.filter((c) => c.eventId === eventId)
  const [newCo, setNewCo] = React.useState(false)
  const billed = cos.filter((c) => c.status === 'approved').reduce((x, c) => x + c.price, 0)

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-2">
        <ScopeList title="Included" items={items.filter((x) => x.kind === 'included')} />
        <ScopeList title="Not included" items={items.filter((x) => x.kind === 'excluded')} />
      </div>

      <section>
        <h3 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Client requests</h3>
        <div className="divide-y rounded-xl border bg-card">
          {reqs.map((q) => {
            const co = q.changeOrderId ? cos.find((c) => c.id === q.changeOrderId) : undefined
            return (
              <div key={q.id} className="px-4 py-3.5">
                <div className="text-sm text-pretty">“{q.text}”</div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {q.from} · {q.source} · {relTime(q.receivedAt)}
                  {q.classification ? (
                    <Badge variant={q.classification === 'included' ? 'ok' : q.classification === 'excluded' ? 'brand' : 'important'}>
                      {q.classification === 'included' ? 'Included' : q.classification === 'excluded' ? 'Extra' : 'Unclear'}
                    </Badge>
                  ) : (
                    <Badge variant="important">Needs classifying</Badge>
                  )}
                  {co && <Badge variant="outline">Change order · {co.status}</Badge>}
                </div>
              </div>
            )
          })}
          {reqs.length === 0 && <div className="p-4 text-sm text-muted-foreground">No requests logged. Forward client messages to the inbox.</div>}
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h3 className="text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Change orders</h3>
          <Button size="sm" variant="ghost" onClick={() => setNewCo(true)}>
            <Plus /> New
          </Button>
        </div>
        <div className="divide-y rounded-xl border bg-card">
          {cos.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm">{c.title}</div>
                <div className="text-xs text-muted-foreground">
                  {c.status === 'sent' && c.sentAt ? `Sent ${relTime(c.sentAt)}` : c.decidedAt ? `${c.status === 'approved' ? 'Approved' : 'Declined'} ${relTime(c.decidedAt)}` : c.status}
                  {me.role === 'owner' && c.cost !== undefined && ` · cost ${idr(c.cost, { compact: true })}`}
                  {c.cost === undefined && c.status === 'approved' && <span className="text-important"> · not costed</span>}
                </div>
              </div>
              <Badge variant={c.status === 'approved' ? 'ok' : c.status === 'declined' ? 'outline' : 'info'} className="capitalize">
                {c.status}
              </Badge>
              <div className="text-sm tabular">{idr(c.price, { compact: true })}</div>
            </div>
          ))}
          {cos.length === 0 && <div className="p-4 text-sm text-muted-foreground">No change orders yet.</div>}
        </div>
        {billed > 0 && <p className="mt-2 px-1 text-xs text-muted-foreground">Extras billed on this event: <span className="text-foreground tabular">{idr(billed)}</span></p>}
      </section>

      <NewChangeOrder open={newCo} onOpenChange={setNewCo} onSubmit={(t, p, c) => a.createChangeOrder(eventId, t, p, c)} />
    </div>
  )
}

function ScopeList({ title, items }: { title: string; items: { id: string; label: string; price?: number }[] }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-2 text-[13px] font-medium text-muted-foreground">{title}</div>
      <ul className="space-y-1.5 text-sm">
        {items.map((i) => (
          <li key={i.id} className="flex justify-between gap-2">
            <span>{i.label}</span>
            {i.price && <span className="shrink-0 text-xs text-muted-foreground tabular">{idr(i.price, { compact: true })}</span>}
          </li>
        ))}
        {items.length === 0 && <li className="text-muted-foreground">—</li>}
      </ul>
    </div>
  )
}

function NewChangeOrder({ open, onOpenChange, onSubmit }: { open: boolean; onOpenChange: (o: boolean) => void; onSubmit: (t: string, p: number, c?: number) => void }) {
  const [t, setT] = React.useState('')
  const [p, setP] = React.useState('')
  const [c, setC] = React.useState('')
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New change order</DialogTitle>
          <DialogDescription>The client approves it on their milestone page. Approval is timestamped.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-2">
            <Label>What changes</Label>
            <Input value={t} onChange={(e) => setT(e.target.value)} placeholder="e.g. 4 extra gazebo gubukan" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>Price to client</Label>
              <Input inputMode="numeric" value={p} onChange={(e) => setP(e.target.value.replace(/\D/g, ''))} placeholder="Rp" />
            </div>
            <div className="grid gap-2">
              <Label>Your cost</Label>
              <Input inputMode="numeric" value={c} onChange={(e) => setC(e.target.value.replace(/\D/g, ''))} placeholder="Rp" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!t || !Number(p)}
            onClick={() => {
              onSubmit(t, Number(p), c ? Number(c) : undefined)
              onOpenChange(false)
              setT('')
              setP('')
              setC('')
            }}
          >
            Send to client
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ───────────────────────────── timeline ─────────────────────────────

function TimelineTab({ eventId }: { eventId: string }) {
  const s = useAppState()
  const a = useActions()
  const e = s.events.find((x) => x.id === eventId)!
  const venue = getVenue(s, e.venueId)!
  const date = eventDate(e)
  const marks = [
    { h: 14, label: 'All vendors confirmed · venue rules reviewed' },
    { h: 10, label: 'Final guest count to caterer' },
    { h: 7, label: 'Readiness cards complete · rain plan decided' },
    { h: 3, label: 'Crew confirmed · final digest' },
    { h: 1, label: 'Load-in contact verified · day-before call' },
  ]

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-card p-4">
        <h3 className="mb-3 text-[13px] font-medium text-muted-foreground">Programme</h3>
        <ol className="space-y-3">
          <li className="flex gap-3 text-sm">
            <span className="w-24 shrink-0 font-mono text-xs text-muted-foreground">{fmtDate(e.setupDate)}</span>
            <span>
              Setup / load-in <span className="text-muted-foreground">· {venue.setupFrom}–{venue.setupTo}</span>
            </span>
          </li>
          {e.subEvents.map((x) => (
            <li key={x.id} className="flex gap-3 text-sm">
              <span className="w-24 shrink-0 font-mono text-xs text-muted-foreground">{fmtDate(x.date)}</span>
              <span>
                {x.name} <span className="text-muted-foreground">· {x.start}–{x.end}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Key dates</h3>
        <ol className="relative ml-3 border-l">
          {marks.map((m) => {
            const when = addDays(date, -m.h)
            const past = daysUntil(when) < 0
            return (
              <li key={m.h} className="relative pb-5 pl-5 last:pb-0">
                <span className={cn('absolute top-1 -left-[5px] size-2.5 rounded-full border-2 border-background', past ? 'bg-foreground' : 'bg-border')} />
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xs font-medium">H-{m.h}</span>
                  <span className="text-xs text-muted-foreground">{fmtDate(when)}</span>
                </div>
                <div className="text-sm">{m.label}</div>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="grid gap-2 sm:grid-cols-2">
        <Check
          done={e.headcountConfirmed}
          icon={Users}
          title="Final guest count"
          body={e.headcountConfirmed ? `${e.guestEstimate} pax confirmed` : `Estimate ${e.guestEstimate} pax`}
          action={!e.headcountConfirmed ? () => a.patchEvent(e.id, { headcountConfirmed: true }, `Final count confirmed: ${e.guestEstimate} pax`) : undefined}
          actionLabel="Confirm"
        />
        <Check
          done={e.venueRulesReviewed}
          icon={ScrollText}
          title="Venue rules"
          body={e.venueRulesReviewed ? `${venue.rules.length} rules acknowledged` : `${venue.rules.length} rules to review`}
          action={!e.venueRulesReviewed ? () => a.patchEvent(e.id, { venueRulesReviewed: true }, `${venue.name} rules reviewed`) : undefined}
          actionLabel="Acknowledge"
        />
        {venue.outdoor && (
          <Check
            done={!!e.weatherFallback}
            icon={CloudRain}
            title="Rain plan"
            body={e.weatherFallback ?? 'Outdoor venue — no fallback decided'}
          />
        )}
        <Check
          done={e.loadInContactVerified}
          icon={Phone}
          title="Load-in contact"
          body={`${venue.contact.name} · ${venue.contact.phone}`}
          action={!e.loadInContactVerified ? () => a.patchEvent(e.id, { loadInContactVerified: true }, 'Load-in contact verified') : undefined}
          actionLabel="Verified"
        />
      </section>

      <section className="rounded-xl border bg-card p-4">
        <h3 className="mb-2 text-[13px] font-medium text-muted-foreground">Venue rules · {venue.name}</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {venue.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">Automatic rule checking against your design arrives in V3.</p>
      </section>

      <section>
        <h3 className="mb-2 px-1 text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Client milestones</h3>
        <div className="divide-y rounded-xl border bg-card">
          {e.milestones.map((m) => (
            <button key={m.id} onClick={() => a.toggleMilestone(e.id, m.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-accent/40">
              {m.done ? <CheckCircle2 className="size-4 text-ok" /> : <Circle className="size-4 text-muted-foreground" />}
              <span className="flex-1">{m.label.en}</span>
              <span className="text-xs text-muted-foreground">{m.date ? fmtDate(m.date) : ''}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 px-1 text-xs text-muted-foreground">Shown to the client exactly as ticked here. Internal flags are never shown.</p>
      </section>
    </div>
  )
}

function Check({ done, icon: Icon, title, body, action, actionLabel }: { done: boolean; icon: typeof Users; title: string; body: string; action?: () => void; actionLabel?: string }) {
  return (
    <div className={cn('flex items-start gap-3 rounded-xl border bg-card p-4', done && 'bg-ok-soft/40')}>
      <Icon className={cn('mt-0.5 size-4 shrink-0', done ? 'text-ok' : 'text-muted-foreground')} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm font-medium">
          {title} {done && <CheckCircle2 className="size-3.5 text-ok" />}
        </div>
        <div className="text-xs text-muted-foreground text-pretty">{body}</div>
      </div>
      {action && (
        <Button size="sm" variant="outline" onClick={action}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

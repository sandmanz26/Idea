import * as React from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Phone, Search, MessageCircle } from 'lucide-react'
import { useAppState } from '@/data/store'
import { CATEGORY_LABEL, CATEGORY_ORDER, cardFilled, daysToEvent, eventDate, getVendor } from '@/data/selectors'
import { PageHeader, VendorStatusBadge } from '@/components/brand'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { fmtDate, hLabel } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { VendorCategory } from '@/data/types'

export function VendorsPage() {
  const s = useAppState()
  const [q, setQ] = React.useState('')
  const [cat, setCat] = React.useState<VendorCategory | 'all'>('all')
  const [params, setParams] = useSearchParams()
  const open = params.get('v')
  const setOpen = (id: string | null) => setParams(id ? { v: id } : {}, { replace: true })
  const list = s.vendors
    .filter((v) => (cat === 'all' || v.category === cat) && v.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || b.eventsTogether - a.eventsTogether)
  const cats = CATEGORY_ORDER.filter((c) => s.vendors.some((v) => v.category === c))

  return (
    <div>
      <PageHeader intro="vendors" title="Vendors" eyebrow={`${s.vendors.length} vendors · ${s.vendors.filter((v) => v.isBackup).length} in backup pool`} />
      <div className="relative mb-3">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search vendors" className="pl-9" />
      </div>
      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {(['all', ...cats] as const).map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={cn('h-8 shrink-0 rounded-full border px-3 text-[13px]', cat === c ? 'border-foreground bg-foreground text-background' : 'bg-card hover:bg-accent')}
          >
            {c === 'all' ? 'All' : CATEGORY_LABEL[c].en}
          </button>
        ))}
      </div>
      <div className="divide-y rounded-xl border bg-card">
        {list.map((v) => {
          const upcoming = s.eventVendors.filter((x) => x.vendorId === v.id && daysToEvent(s.events.find((e) => e.id === x.eventId)!) >= 0)
          const waiting = upcoming.filter((x) => x.status === 'unconfirmed').length
          return (
            <button key={v.id} onClick={() => setOpen(v.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-accent/40">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{v.name}</span>
                  {v.inHouse && <Badge variant="outline">In-house</Badge>}
                  {v.isBackup && <Badge variant="brand">Backup</Badge>}
                </div>
                <div className="text-xs text-muted-foreground">
                  {CATEGORY_LABEL[v.category].en} · {v.contactName} · {v.eventsTogether} events together
                </div>
              </div>
              {upcoming.length > 0 && (
                <div className="text-right text-xs">
                  <div className="tabular">{upcoming.length} upcoming</div>
                  {waiting > 0 && <div className="text-important">{waiting} needs reply</div>}
                </div>
              )}
            </button>
          )
        })}
      </div>
      <VendorSheet vendorId={open} onOpenChange={(o) => !o && setOpen(null)} />
    </div>
  )
}

export function VendorSheet({ vendorId, onOpenChange }: { vendorId: string | null; onOpenChange: (o: boolean) => void }) {
  const s = useAppState()
  const v = vendorId ? getVendor(s, vendorId) : undefined
  const assignments = v
    ? s.eventVendors
        .filter((x) => x.vendorId === v.id)
        .map((x) => ({ ...x, event: s.events.find((e) => e.id === x.eventId)! }))
        .sort((a, b) => eventDate(a.event).localeCompare(eventDate(b.event)))
    : []
  const backups = v ? s.vendors.filter((x) => x.category === v.category && x.id !== v.id) : []
  return (
    <Sheet open={!!v} onOpenChange={onOpenChange}>
      <SheetContent>
        {v && (
          <>
            <SheetHeader>
              <div className="text-[12px] text-muted-foreground">{CATEGORY_LABEL[v.category].en}</div>
              <SheetTitle className="font-display text-3xl font-normal">{v.name}</SheetTitle>
              <SheetDescription>
                {v.eventsTogether} events together{v.lastWorked ? ` · last ${fmtDate(v.lastWorked)}` : ''}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 px-5 pb-6">
              <div className="flex items-center justify-between rounded-xl border p-3">
                <div>
                  <div className="text-sm font-medium">{v.contactName}</div>
                  <div className="font-mono text-xs text-muted-foreground">{v.phone}</div>
                </div>
                <div className="flex gap-1">
                  <Button size="icon-sm" variant="outline" asChild aria-label="Call">
                    <a href={`tel:${v.phone}`}>
                      <Phone />
                    </a>
                  </Button>
                  <Button size="icon-sm" variant="outline" asChild aria-label="WhatsApp">
                    <a href={`https://wa.me/62${v.phone.replace(/\D/g, '').slice(1)}`} target="_blank" rel="noreferrer">
                      <MessageCircle />
                    </a>
                  </Button>
                </div>
              </div>

              <section>
                <h3 className="mb-2 text-[13px] font-medium text-muted-foreground">Events</h3>
                <div className="divide-y rounded-xl border">
                  {assignments.map((x) => {
                    const days = daysToEvent(x.event)
                    return (
                      <Link key={x.id} to={`/events/${x.event.id}`} onClick={() => onOpenChange(false)} className="flex items-center gap-3 px-3 py-2.5 hover:bg-accent/40">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm">{x.event.couple}</div>
                          <div className="text-xs text-muted-foreground">
                            {fmtDate(eventDate(x.event))} · {days >= 0 ? hLabel(days) : 'done'}
                          </div>
                        </div>
                        {days >= 0 && <VendorStatusBadge status={x.status} filled={v.inHouse ? undefined : cardFilled(x.card)} />}
                      </Link>
                    )
                  })}
                  {assignments.length === 0 && <div className="p-3 text-sm text-muted-foreground">Not on any event yet.</div>}
                </div>
              </section>

              {backups.length > 0 && (
                <section>
                  <h3 className="mb-2 text-[13px] font-medium text-muted-foreground">Backups in this category</h3>
                  <div className="flex flex-wrap gap-2">
                    {backups.map((b) => (
                      <Badge key={b.id} variant={b.isBackup ? 'brand' : 'outline'} className="py-1 text-xs">
                        {b.name}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}
              {v.notes && <p className="text-sm text-muted-foreground">{v.notes}</p>}
              <p className="text-xs text-muted-foreground">Reliability scores are private to your team and arrive in V3.</p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

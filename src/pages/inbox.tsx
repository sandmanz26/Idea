import * as React from 'react'
import { Link } from 'react-router-dom'
import { Check, Flag, ImageIcon, MessageCircle, Pencil, Sparkles, X, Forward, Mail } from 'lucide-react'
import { useAppState } from '@/data/store'
import { useActions } from '@/data/actions'
import { getEvent, getVendor, upcomingEvents } from '@/data/selectors'
import type { CaptureItem } from '@/data/types'
import { Empty, PageHeader, SectionTitle } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { relTime } from '@/lib/date'
import { pct } from '@/lib/format'
import { cn } from '@/lib/utils'

const KIND_LABEL: Record<CaptureItem['proposal']['kind'], string> = {
  'vendor-detail': 'Vendor details',
  'vendor-confirm': 'Vendor confirmation',
  'payment-in': 'Client payment',
  'payment-out': 'Vendor payment',
  'client-request': 'Client request',
}

export function InboxPage() {
  const s = useAppState()
  const pending = s.inbox.filter((i) => i.status === 'pending')
  const decided = s.inbox.filter((i) => i.status !== 'pending')
  const accepted = decided.filter((i) => i.status === 'accepted').length
  const rate = decided.length ? accepted / decided.length : 0

  return (
    <div className="space-y-8">
      <PageHeader intro="inbox" title="Inbox" eyebrow="Forward a message or photo — we propose the update, you confirm.">
        <div className="text-right">
          <div className="font-display text-3xl leading-none tabular">{pct(rate)}</div>
          <div className="text-[11px] text-muted-foreground">suggestions accepted</div>
        </div>
      </PageHeader>

      <ForwardBox />

      <section>
        <SectionTitle count={pending.length}>To review</SectionTitle>
        {pending.length ? (
          <div className="space-y-3">
            {pending.map((i) => (
              <CaptureCard key={i.id} item={i} />
            ))}
          </div>
        ) : (
          <Empty title="Inbox zero" body="Forward WhatsApp messages, receipts or invoices to your ReadyDay number and they'll show up here." />
        )}
      </section>

      {decided.length > 0 && (
        <section>
          <SectionTitle count={decided.length}>Recently decided</SectionTitle>
          <div className="divide-y rounded-xl border bg-card">
            {decided.map((i) => (
              <div key={i.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                {i.status === 'accepted' ? <Check className="size-4 text-ok" /> : <X className="size-4 text-muted-foreground" />}
                <div className="min-w-0 flex-1">
                  <div className="truncate">{i.proposal.summary}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {i.source.from} · {relTime(i.receivedAt)}
                  </div>
                </div>
                {i.reportedWrong && (
                  <Badge variant="outline">
                    <Flag /> Reported
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function ForwardBox() {
  const s = useAppState()
  const a = useActions()
  const events = upcomingEvents(s)
  const [text, setText] = React.useState('')
  const [eventId, setEventId] = React.useState(events[0]?.id ?? '')
  const samples = [
    'Kak, kami datang jam 06.30 ya, kru 5 org, mobil B 9921 TXC',
    'Sudah transfer DP Rp 50 jt ya kak',
    'Siap kak, kami konfirmasi utk tanggalnya',
  ]
  return (
    <section className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium">
        <Forward className="size-4" /> Try it: paste a message
      </div>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a WhatsApp message from a vendor or client…" className="min-h-20" />
      <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
        {samples.map((x) => (
          <button key={x} onClick={() => setText(x)} className="h-7 shrink-0 rounded-full border border-dashed px-2.5 text-[11px] text-muted-foreground hover:text-foreground">
            {x.slice(0, 34)}…
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Select value={eventId} onValueChange={setEventId}>
          <SelectTrigger className="sm:w-64">
            <SelectValue placeholder="Which event?" />
          </SelectTrigger>
          <SelectContent>
            {events.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.couple}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          disabled={text.trim().length < 4 || !eventId}
          onClick={() => {
            a.forward(text, eventId)
            setText('')
          }}
        >
          <Sparkles /> Suggest update
        </Button>
      </div>
    </section>
  )
}

function Highlighted({ text, quotes }: { text: string; quotes: string[] }) {
  const qs = quotes.filter((q) => q && text.includes(q))
  if (!qs.length) return <>{text}</>
  const re = new RegExp(`(${qs.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g')
  return (
    <>
      {text.split(re).map((part, i) =>
        qs.includes(part) ? (
          <mark key={i} className="rounded bg-important-soft px-0.5 text-foreground">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  )
}

function Confidence({ value }: { value: number }) {
  const level = value >= 0.85 ? 'High' : value >= 0.7 ? 'Medium' : 'Low'
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[11px]', level === 'Low' ? 'text-critical' : 'text-muted-foreground')}>
      <span className="flex gap-0.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn('h-2.5 w-1 rounded-full', i < (level === 'High' ? 3 : level === 'Medium' ? 2 : 1) ? 'bg-current' : 'bg-border')} />
        ))}
      </span>
      {level} confidence
    </span>
  )
}

function CaptureCard({ item }: { item: CaptureItem }) {
  const s = useAppState()
  const a = useActions()
  const [editing, setEditing] = React.useState(false)
  const [vals, setVals] = React.useState<Record<string, string>>({})
  const e = getEvent(s, item.proposal.eventId)
  const v = item.proposal.vendorId ? getVendor(s, item.proposal.vendorId) : undefined
  const ChannelIcon = item.source.channel === 'photo' ? ImageIcon : item.source.channel === 'email' ? Mail : MessageCircle

  return (
    <article className="overflow-hidden rounded-xl border bg-card">
      <div className="grid md:grid-cols-[1fr_1.1fr]">
        {/* Source */}
        <div className="border-b bg-muted/40 p-4 md:border-r md:border-b-0">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ChannelIcon className="size-3.5" /> {item.source.from} · {relTime(item.receivedAt)}
          </div>
          {item.source.attachment && (
            <div className="mb-2 flex aspect-[4/2] items-center justify-center rounded-lg border border-dashed bg-card text-center text-xs text-muted-foreground">
              <span>
                <ImageIcon className="mx-auto mb-1 size-5" />
                {item.source.attachment}
              </span>
            </div>
          )}
          <div className="max-w-[95%] rounded-2xl rounded-tl-sm bg-card px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs">
            <Highlighted text={item.source.text} quotes={item.proposal.fields.map((f) => f.quote ?? '')} />
          </div>
        </div>

        {/* Proposal */}
        <div className="p-4">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <Badge variant="outline">{KIND_LABEL[item.proposal.kind]}</Badge>
            <Confidence value={item.proposal.confidence} />
          </div>
          <div className="text-[15px] font-medium">{item.proposal.summary}</div>
          <div className="mb-3 text-xs text-muted-foreground">
            {e && (
              <Link to={`/events/${e.id}`} className="hover:underline">
                {e.couple}
              </Link>
            )}
            {v && <> · {v.name}</>}
          </div>
          <dl className="divide-y rounded-lg border text-sm">
            {item.proposal.fields.map((f) => (
              <div key={f.key} className="grid grid-cols-[110px_1fr] items-center gap-2 px-3 py-2">
                <dt className="text-xs text-muted-foreground">{f.label}</dt>
                <dd className="min-w-0">
                  {editing ? (
                    <Input className="h-8 text-sm md:h-8" value={vals[f.key] ?? f.value} onChange={(ev) => setVals((x) => ({ ...x, [f.key]: ev.target.value }))} />
                  ) : (
                    <span className="break-words">{vals[f.key] ?? f.value}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {item.proposal.confidence < 0.7 && <p className="mt-2 text-xs text-critical">Low confidence — please check the amount against the photo before accepting.</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => a.acceptCapture(item, vals)}>
              <Check /> {editing ? 'Save & accept' : 'Accept'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditing((x) => !x)}>
              <Pencil /> {editing ? 'Done editing' : 'Edit'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => a.rejectCapture(item.id)}>
              Dismiss
            </Button>
            <Button size="sm" variant="ghost" className="ml-auto text-muted-foreground" onClick={() => a.rejectCapture(item.id, true)}>
              <Flag /> Report wrong
            </Button>
          </div>
        </div>
      </div>
    </article>
  )
}

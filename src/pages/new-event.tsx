import * as React from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, ClipboardPaste, Copy, LayoutTemplate, Sparkles, Timer, Plus, Trash2 } from 'lucide-react'
import { useAppState } from '@/data/store'
import { useActions } from '@/data/actions'
import { CATEGORY_LABEL, CATEGORY_ORDER, eventDate } from '@/data/selectors'
import type { SubEvent, VendorCategory, WeddingEvent } from '@/data/types'
import { PageHeader } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { addDays, d, nowISO } from '@/lib/date'
import { idr, initials, token, uid } from '@/lib/format'
import { cn } from '@/lib/utils'

type Template = {
  id: string
  name: string
  desc: string
  tradition: string
  subs: { name: string; offset: number; start: string; end: string }[]
  cats: VendorCategory[]
  guests: number
}

const TEMPLATES: Template[] = [
  {
    id: 'ballroom',
    name: 'Ballroom · akad + resepsi',
    desc: 'Same-day akad in the morning, evening reception',
    tradition: 'Nasional',
    guests: 800,
    subs: [
      { name: 'Akad nikah', offset: 0, start: '08:00', end: '10:00' },
      { name: 'Resepsi', offset: 0, start: '18:30', end: '21:30' },
    ],
    cats: ['venue', 'catering', 'decor', 'florist', 'photo', 'mua', 'mc', 'sound'],
  },
  {
    id: 'jawa',
    name: 'Adat Jawa · 2 days',
    desc: 'Siraman & midodareni H-1, akad & panggih',
    tradition: 'Jawa',
    guests: 500,
    subs: [
      { name: 'Siraman & midodareni', offset: -1, start: '09:00', end: '20:00' },
      { name: 'Akad nikah', offset: 0, start: '08:00', end: '10:00' },
      { name: 'Panggih & resepsi', offset: 0, start: '11:00', end: '14:00' },
    ],
    cats: ['venue', 'catering', 'decor', 'adat', 'music', 'photo', 'tent', 'power'],
  },
  {
    id: 'garden',
    name: 'Garden intimate',
    desc: 'Outdoor ceremony and reception, rain plan required',
    tradition: 'Nasional',
    guests: 300,
    subs: [
      { name: 'Ceremony', offset: 0, start: '15:00', end: '16:00' },
      { name: 'Garden reception', offset: 0, start: '17:00', end: '20:30' },
    ],
    cats: ['venue', 'catering', 'decor', 'tent', 'music', 'photo', 'mua', 'power'],
  },
  {
    id: 'tionghoa',
    name: 'Tionghoa · teapai + resepsi',
    desc: 'Morning teapai, evening ballroom reception',
    tradition: 'Tionghoa',
    guests: 600,
    subs: [
      { name: 'Teapai', offset: 0, start: '10:00', end: '12:00' },
      { name: 'Resepsi', offset: 0, start: '19:00', end: '22:00' },
    ],
    cats: ['venue', 'decor', 'florist', 'music', 'photo', 'mua', 'mc'],
  },
]

const SAMPLE = `SURAT PERJANJIAN KERJA SAMA
Paket: Ballroom Signature 600
Pihak klien: Anisa Rahma & Galih Pratama
Acara akad nikah dan resepsi pada hari Sabtu, 13 Februari 2027 di Graha Kencana Ballroom.
Estimasi tamu undangan 650 pax.
Nilai kontrak Rp 245.000.000 dibayar 3 termin: DP 30%, termin 2 40% (H-60), pelunasan 30% (H-14).
Termasuk: pelaminan 8 m, gate, 4 gubukan, bunga segar lokal.
Tidak termasuk: photobooth, bunga impor.`

const MONTHS: Record<string, number> = {
  januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
  january: 1, february: 2, march: 3, may: 5, june: 6, july: 7, august: 8, october: 10, december: 12,
}

type SubDraft = { name: string; start: string; end: string; offset: number }

type Extracted = Partial<{ couple: string; date: string; guests: number; value: number; venueId: string; packageName: string }>
type Quotes = Partial<Record<keyof Extracted, string>>

function extract(text: string, venues: { id: string; name: string }[]): { data: Extracted; quotes: Quotes } {
  const data: Extracted = {}
  const quotes: Quotes = {}
  const couple = text.match(/([A-Z][a-z]+)(?:\s[A-Z][a-z]+)?\s*&\s*([A-Z][a-z]+)/)
  if (couple) {
    data.couple = `${couple[1]} & ${couple[2]}`
    quotes.couple = couple[0]
  }
  const date = text.match(/(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|january|february|march|may|june|july|august|october|december)\s+(\d{4})/i)
  if (date) {
    const m = MONTHS[date[2].toLowerCase()]
    data.date = `${date[3]}-${String(m).padStart(2, '0')}-${date[1].padStart(2, '0')}`
    quotes.date = date[0]
  }
  const guests = text.match(/(\d{2,4})\s*(pax|tamu|undangan|guests)/i)
  if (guests) {
    data.guests = Number(guests[1])
    quotes.guests = guests[0]
  }
  const value = text.match(/Rp\.?\s?([\d.]{6,})/) ?? text.match(/(\d{2,4})\s*juta/i)
  if (value) {
    data.value = value[0].toLowerCase().includes('juta') ? Number(value[1]) * 1_000_000 : Number(value[1].replace(/\./g, ''))
    quotes.value = value[0]
  }
  const venue = venues.find((v) => text.toLowerCase().includes(v.name.toLowerCase().split(' — ')[0].toLowerCase()))
  if (venue) {
    data.venueId = venue.id
    quotes.venueId = venue.name.split(' — ')[0]
  }
  const pkg = text.match(/Paket:\s*(.+)/i)
  if (pkg) {
    data.packageName = pkg[1].trim()
    quotes.packageName = pkg[0]
  }
  return { data, quotes }
}

export function NewEventPage() {
  const s = useAppState()
  const a = useActions()
  const navigate = useNavigate()
  const [mode, setMode] = React.useState<'template' | 'paste' | 'clone'>('template')
  const [started] = React.useState(Date.now())
  const [elapsed, setElapsed] = React.useState(0)
  React.useEffect(() => {
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(t)
  }, [started])

  const [templateId, setTemplateId] = React.useState('ballroom')
  const [paste, setPaste] = React.useState('')
  const [quotes, setQuotes] = React.useState<Quotes>({})
  const [extracting, setExtracting] = React.useState(false)

  const [couple, setCouple] = React.useState('')
  const [clientPhone, setClientPhone] = React.useState('')
  const [date, setDate] = React.useState(d(120))
  const [venueId, setVenueId] = React.useState(s.venues[0].id)
  const [guests, setGuests] = React.useState('800')
  const [value, setValue] = React.useState('')
  const [pkg, setPkg] = React.useState('')
  const [leadId, setLeadId] = React.useState(s.users.find((u) => u.role === 'lead')!.id)
  const [subs, setSubs] = React.useState<SubDraft[]>([])
  const [cats, setCats] = React.useState<VendorCategory[]>([])

  const applyTemplate = React.useCallback(
    (id: string) => {
      const t = TEMPLATES.find((x) => x.id === id)!
      setTemplateId(id)
      setSubs(t.subs.map((x) => ({ ...x })))
      setCats(t.cats)
      setGuests(String(t.guests))
      setPkg((p) => p || t.name)
    },
    [],
  )
  React.useEffect(() => applyTemplate('ballroom'), [applyTemplate])

  const runExtract = () => {
    setExtracting(true)
    setTimeout(() => {
      const { data, quotes } = extract(paste, s.venues)
      if (data.couple) setCouple(data.couple)
      if (data.date) setDate(data.date)
      if (data.guests) setGuests(String(data.guests))
      if (data.value) setValue(String(data.value))
      if (data.venueId) setVenueId(data.venueId)
      if (data.packageName) setPkg(data.packageName)
      setQuotes(quotes)
      setExtracting(false)
      toast.success(`${Object.keys(data).length} fields found`, { description: 'Check the highlighted values before saving.' })
    }, 700)
  }

  const clone = (eventId: string) => {
    const e = s.events.find((x) => x.id === eventId)!
    const base = eventDate(e)
    setVenueId(e.venueId)
    setGuests(String(e.guestEstimate))
    setPkg(e.packageName)
    setSubs(e.subEvents.map((x) => ({ name: x.name, start: x.start, end: x.end, offset: Math.round((new Date(x.date).getTime() - new Date(base).getTime()) / 86400000) })))
    setCats([...new Set(s.eventVendors.filter((x) => x.eventId === e.id).map((x) => s.vendors.find((v) => v.id === x.vendorId)!.category))])
    setValue(String(s.receivables.filter((r) => r.eventId === e.id).reduce((t, r) => t + r.amount, 0)))
    toast(`Cloned setup from ${e.couple}`, { description: 'Couple, date and client are left blank.' })
  }

  const contract = Number(value) || 0
  const schedule = contract
    ? [
        { label: 'Deposit 30%', amount: Math.round(contract * 0.3), dueDate: d(0) },
        { label: 'Termin 2', amount: Math.round(contract * 0.4), dueDate: addDays(date, -60) < d(0) ? d(7) : addDays(date, -60) },
        { label: 'Pelunasan', amount: contract - Math.round(contract * 0.3) - Math.round(contract * 0.4), dueDate: addDays(date, -14) < d(0) ? d(10) : addDays(date, -14) },
      ]
    : []

  const pickVendor = (c: VendorCategory) => {
    if (c === 'venue') {
      const venue = s.venues.find((v) => v.id === venueId)!
      return s.vendors.find((v) => v.category === 'venue' && venue.name.toLowerCase().startsWith(v.name.toLowerCase().split(' ')[0]))
    }
    return s.vendors.filter((v) => v.category === c && !v.isBackup).sort((x, y) => y.eventsTogether - x.eventsTogether)[0]
  }

  const valid = couple.includes('&') && date && Number(guests) > 0 && subs.length > 0
  const save = () => {
    const id = uid('e')
    const venue = s.venues.find((v) => v.id === venueId)!
    const subEvents: SubEvent[] = subs.map((x, i) => ({ id: `s${i}`, name: x.name, start: x.start, end: x.end, date: addDays(date, x.offset) }))
    const first = subEvents.map((x) => x.date).sort()[0]
    const clientId = uid('c')
    const e: WeddingEvent = {
      id,
      code: `${initials(couple)}-${Math.max(0, Math.round((new Date(first).getTime() - Date.now()) / 86400000))}`,
      couple: couple.trim(),
      clientId,
      venueId,
      leadId,
      guestEstimate: Number(guests),
      packageName: pkg || 'Custom',
      tradition: TEMPLATES.find((t) => t.id === templateId)?.tradition ?? 'Nasional',
      subEvents,
      setupDate: venue.outdoor ? addDays(first, -1) : first,
      headcountConfirmed: false,
      venueRulesReviewed: false,
      loadInContactVerified: false,
      milestones: s.events[0].milestones.map((m) => ({ ...m, done: false, date: undefined })),
      clientToken: token(),
      createdAt: nowISO(),
    }
    const vendorIds = cats.map(pickVendor).filter(Boolean).map((v) => v!.id)
    a.createEvent(e, [...new Set(vendorIds)], schedule, { id: clientId, name: couple.split('&')[0].trim(), phone: clientPhone })
    toast.success(`${couple} created in ${fmtElapsed(elapsed)}`, { description: `${vendorIds.length} vendor invites queued · blockers will appear as dates approach.` })
    navigate(`/events/${id}`)
  }

  const Src = ({ k }: { k: keyof Quotes }) => (quotes[k] ? <Badge variant="important" className="ml-1.5 font-normal" title={quotes[k]}><Sparkles /> from contract</Badge> : null)

  return (
    <div>
      <Link to="/events" className="mb-5 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Events
      </Link>
      <PageHeader intro="new-event" title="New event" eyebrow="Aim: first event in under 5 minutes">
        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs tabular', elapsed > 300 ? 'text-important' : 'text-muted-foreground')}>
          <Timer className="size-3.5" /> {fmtElapsed(elapsed)}
        </span>
      </PageHeader>

      <div className="mb-6 grid grid-cols-3 gap-2">
        {(
          [
            ['template', 'From template', LayoutTemplate],
            ['paste', 'Paste contract or chat', ClipboardPaste],
            ['clone', 'Clone an event', Copy],
          ] as const
        ).map(([k, l, Icon]) => (
          <button key={k} onClick={() => setMode(k)} className={cn('flex flex-col items-start gap-2 rounded-xl border bg-card p-3 text-left text-sm transition-colors sm:flex-row sm:items-center', mode === k ? 'border-foreground' : 'hover:bg-accent/50')}>
            <Icon className="size-4" />
            {l}
          </button>
        ))}
      </div>

      {mode === 'template' && (
        <div className="mb-8 grid gap-2 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => applyTemplate(t.id)} className={cn('rounded-xl border bg-card p-4 text-left transition-colors', templateId === t.id ? 'border-foreground ring-1 ring-foreground' : 'hover:bg-accent/40')}>
              <div className="text-sm font-medium">{t.name}</div>
              <div className="text-xs text-muted-foreground">{t.desc}</div>
              <div className="mt-2 text-[11px] text-muted-foreground">{t.cats.length} vendor categories · {t.subs.length} sub-events</div>
            </button>
          ))}
        </div>
      )}

      {mode === 'paste' && (
        <div className="mb-8 rounded-xl border bg-card p-4">
          <Textarea value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Paste the contract text or the WhatsApp chat where the deal was agreed…" className="min-h-40 font-mono text-[13px]" />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={runExtract} disabled={paste.length < 20 || extracting}>
              <Sparkles /> {extracting ? 'Reading…' : 'Extract details'}
            </Button>
            <Button variant="ghost" onClick={() => setPaste(SAMPLE)}>
              Use sample contract
            </Button>
          </div>
          {Object.keys(quotes).length > 0 && (
            <div className="mt-4 rounded-lg bg-muted/60 p-3 text-xs">
              <div className="mb-1.5 font-medium">Found in your text</div>
              <ul className="space-y-1 text-muted-foreground">
                {Object.entries(quotes).map(([k, q]) => (
                  <li key={k}>
                    <mark className="rounded bg-important-soft px-1 text-foreground">{q}</mark>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {mode === 'clone' && (
        <div className="mb-8 divide-y rounded-xl border bg-card">
          {s.events.map((e) => (
            <button key={e.id} onClick={() => clone(e.id)} className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-accent/40">
              <span>
                {e.couple} <span className="text-muted-foreground">· {e.packageName}</span>
              </span>
              <Copy className="size-4 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}

      <div className="space-y-6">
        <section className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 sm:p-5">
          <Field label={<>Couple <Src k="couple" /></>} className="sm:col-span-2">
            <Input value={couple} onChange={(e) => setCouple(e.target.value)} placeholder="e.g. Anisa & Galih" />
          </Field>
          <Field label={<>Main date <Src k="date" /></>}>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={<>Venue <Src k="venueId" /></>}>
            <Select value={venueId} onValueChange={setVenueId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {s.venues.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name}
                    {v.outdoor ? ' · outdoor' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={<>Guest estimate <Src k="guests" /></>}>
            <Input inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label={<>Contract value (Rp) <Src k="value" /></>}>
            <Input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 245000000" />
          </Field>
          <Field label={<>Package <Src k="packageName" /></>}>
            <Input value={pkg} onChange={(e) => setPkg(e.target.value)} />
          </Field>
          <Field label="Project lead">
            <Select value={leadId} onValueChange={setLeadId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {s.users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Client WhatsApp" className="sm:col-span-2">
            <Input inputMode="tel" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="0812…" />
          </Field>
        </section>

        <section className="rounded-xl border bg-card p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-medium">Sub-events</h3>
            <Button size="sm" variant="ghost" onClick={() => setSubs((x) => [...x, { name: 'New sub-event', start: '10:00', end: '12:00', offset: 0 }])}>
              <Plus /> Add
            </Button>
          </div>
          <div className="space-y-2">
            {subs.map((x, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[1fr_130px_100px_100px_auto]">
                <Input value={x.name} onChange={(e) => setSubs((arr) => arr.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} />
                <Button size="icon-sm" variant="ghost" className="sm:order-last" onClick={() => setSubs((arr) => arr.filter((_, j) => j !== i))} aria-label="Remove">
                  <Trash2 />
                </Button>
                <Select value={String(x.offset)} onValueChange={(v) => setSubs((arr) => arr.map((y, j) => (j === i ? { ...y, offset: Number(v) } : y)))}>
                  <SelectTrigger className="col-span-2 sm:col-span-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[-2, -1, 0, 1].map((o) => (
                      <SelectItem key={o} value={String(o)}>
                        {o === 0 ? 'Main day' : o < 0 ? `${-o} day before` : 'Day after'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input type="time" value={x.start} onChange={(e) => setSubs((arr) => arr.map((y, j) => (j === i ? { ...y, start: e.target.value } : y)))} />
                <Input type="time" value={x.end} onChange={(e) => setSubs((arr) => arr.map((y, j) => (j === i ? { ...y, end: e.target.value } : y)))} />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-4 sm:p-5">
          <h3 className="mb-1 text-sm font-medium">Vendors needed</h3>
          <p className="mb-3 text-xs text-muted-foreground">We pre-pick your most-used vendor per category and send each an invite link. Change later anytime.</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {CATEGORY_ORDER.filter((c) => s.vendors.some((v) => v.category === c)).map((c) => {
              const v = pickVendor(c)
              return (
                <label key={c} className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 has-[[data-state=checked]]:border-foreground/50">
                  <Checkbox checked={cats.includes(c)} onCheckedChange={(on) => setCats((x) => (on ? [...x, c] : x.filter((y) => y !== c)))} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm">{CATEGORY_LABEL[c].en}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{v ? v.name : 'No vendor yet'}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </section>

        {schedule.length > 0 && (
          <section className="rounded-xl border bg-card p-4 sm:p-5">
            <h3 className="mb-3 text-sm font-medium">Payment schedule · {idr(contract)}</h3>
            <div className="divide-y rounded-lg border text-sm">
              {schedule.map((r) => (
                <div key={r.label} className="flex justify-between px-3 py-2">
                  <span>
                    {r.label} <span className="text-xs text-muted-foreground">· due {r.dueDate}</span>
                  </span>
                  <span className="tabular">{idr(r.amount, { compact: true })}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="sticky bottom-20 z-10 flex justify-end gap-2 rounded-2xl border bg-background/90 p-3 backdrop-blur md:bottom-4">
          <Button variant="ghost" asChild>
            <Link to="/events">Cancel</Link>
          </Button>
          <Button disabled={!valid} onClick={save} size="lg">
            Create event
          </Button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children, className }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('grid gap-2', className)}>
      <Label className="flex items-center">{label}</Label>
      {children}
    </div>
  )
}

function fmtElapsed(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

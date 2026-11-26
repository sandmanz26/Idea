import * as React from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, Clock, MapPin, Phone, Truck, Navigation, Circle, ShieldCheck } from 'lucide-react'
import { useAppState } from '@/data/store'
import { useActions } from '@/data/actions'
import { CATEGORY_LABEL, cardFilled, daysToEvent, eventDate, getEvent, getVendor, getVenue } from '@/data/selectors'
import { READINESS_FIELDS, type Lang, type ReadinessCard } from '@/data/types'
import { Logo } from '@/components/brand'
import { FeatureIntro, IntroButton, type IntroId } from '@/components/feature-intro'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { locale, makeT } from '@/lib/i18n'
import { fmtDateLong, hLabel, parseISODate } from '@/lib/date'
import { idr } from '@/lib/format'
import { cn } from '@/lib/utils'

export function LangToggle({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <div className="flex rounded-full border bg-card p-0.5 text-xs">
      {(['id', 'en'] as const).map((l) => (
        <button key={l} onClick={() => setLang(l)} className={cn('h-7 rounded-full px-3 uppercase', lang === l && 'bg-foreground text-background')}>
          {l === 'id' ? 'ID' : 'EN'}
        </button>
      ))}
    </div>
  )
}

export function PublicFrame({ children, org, lang, setLang, intro }: { children: React.ReactNode; org: string; lang: Lang; setLang: (l: Lang) => void; intro?: IntroId }) {
  const t = makeT(lang)
  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex max-w-md flex-col px-4 pt-4 pb-10">
        <header className="mb-6 flex items-center justify-between">
          <span className="text-sm font-medium tracking-tight">{org}</span>
          <div className="flex items-center gap-2">
            {intro && <IntroButton id={intro} lang={lang} />}
            <LangToggle lang={lang} setLang={setLang} />
          </div>
        </header>
        {intro && <FeatureIntro id={intro} lang={lang} />}
        {children}
        <footer className="mt-12 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          {t('poweredBy')} <Logo className="scale-75 opacity-70" />
        </footer>
      </div>
    </div>
  )
}

export function PublicVendorPage() {
  const { token } = useParams()
  const s = useAppState()
  const a = useActions()
  const [lang, setLang] = React.useState<Lang>('id')
  const t = makeT(lang)
  const ev = s.eventVendors.find((x) => x.token === token)
  const [card, setCard] = React.useState<ReadinessCard>(ev?.card ?? {})
  const [consent, setConsent] = React.useState(!!ev?.cardUpdatedAt)
  const [sent, setSent] = React.useState(false)

  if (!ev)
    return (
      <PublicFrame org="ReadyDay" lang={lang} setLang={setLang}>
        <p className="py-20 text-center text-muted-foreground">{t('notFound')}</p>
      </PublicFrame>
    )

  const e = getEvent(s, ev.eventId)!
  const v = getVendor(s, ev.vendorId)!
  const venue = getVenue(s, e.venueId)!
  const date = eventDate(e)
  const days = daysToEvent(e)
  const pays = s.obligations.filter((o) => o.eventId === e.id && o.vendorId === v.id)
  const filled = READINESS_FIELDS.filter((k) => (card[k] ?? '').trim()).length
  const dirty = JSON.stringify(card) !== JSON.stringify(ev.card)
  const loc = locale(lang)

  return (
    <PublicFrame org={s.org.shortName} lang={lang} setLang={setLang} intro="vendor-link">
      <div className="mb-1 text-sm text-muted-foreground">
        {t('hi')} {v.contactName} · {CATEGORY_LABEL[v.category][lang]}
      </div>
      <h1 className="font-display text-[40px] leading-none">{e.couple}</h1>
      <div className="mt-2 flex items-center gap-2 text-sm">
        <span>{fmtDateLong(date, loc)}</span>
        <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px]">{hLabel(days)}</span>
      </div>
      <div className="mt-3">
        {ev.status === 'confirmed' ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft px-3 py-1 text-xs font-medium text-ok">
            <CheckCircle2 className="size-3.5" /> {t('confirmed')}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-important-soft px-3 py-1 text-xs font-medium text-important">
            <Circle className="size-3.5" /> {t('notConfirmed')}
          </span>
        )}
      </div>

      {/* Event details — the benefit first */}
      <section className="mt-6 space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="text-[13px] font-medium text-muted-foreground">{t('yourEvent')}</h2>
        <Row icon={MapPin} title={venue.name} sub={venue.address} action={<a className="text-xs underline" target="_blank" rel="noreferrer" href={`https://maps.google.com/?q=${encodeURIComponent(venue.address)}`}>{t('openMap')}</a>} />
        <Row icon={Clock} title={`${t('loadIn')}: ${venue.setupFrom} – ${venue.setupTo}`} sub={e.subEvents.map((x) => `${x.name} ${x.start}`).join(' · ')} />
        <Row icon={Phone} title={`${t('venueContact')}: ${venue.contact.name}`} sub={venue.contact.phone} action={<a href={`tel:${venue.contact.phone}`} className="text-xs underline">{lang === 'id' ? 'Telepon' : 'Call'}</a>} />
        <details className="group rounded-lg bg-muted/60 px-3 py-2 text-sm">
          <summary className="cursor-pointer list-none text-[13px] font-medium">
            {t('rules')} ({venue.rules.length}) <span className="text-muted-foreground group-open:hidden">+</span>
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] text-muted-foreground">
            {venue.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </details>
      </section>

      {/* Readiness card */}
      <section className="mt-4 rounded-2xl border bg-card p-4">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-[15px] font-medium">{t('readiness')}</h2>
          <span className="text-xs text-muted-foreground tabular">
            {filled} {t('of')} 6
          </span>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">{t('readinessHint')}</p>
        <Progress value={(filled / 6) * 100} className="mb-4" indicatorClassName="bg-brand" />
        <div className="grid gap-3.5">
          {READINESS_FIELDS.map((k) => (
            <div key={k} className="grid gap-1.5">
              <Label htmlFor={k} className="flex items-center gap-1.5">
                {(card[k] ?? '').trim() ? <CheckCircle2 className="size-3.5 text-ok" /> : <Circle className="size-3.5 text-muted-foreground" />}
                {t(k)}
              </Label>
              <Input
                id={k}
                value={card[k] ?? ''}
                onChange={(ev2) => {
                  setSent(false)
                  setCard((c) => ({ ...c, [k]: ev2.target.value }))
                }}
                inputMode={k === 'crewCount' ? 'numeric' : undefined}
                placeholder={k === 'crewCount' ? '4' : t(`${k}Ph` as never)}
              />
            </div>
          ))}
        </div>
        {!ev.cardUpdatedAt && (
          <label className="mt-4 flex items-start gap-2.5 text-xs text-muted-foreground">
            <Checkbox checked={consent} onCheckedChange={(c) => setConsent(!!c)} className="mt-0.5" />
            <span>
              <ShieldCheck className="mr-1 inline size-3.5" />
              {t('consent', { org: s.org.shortName })}
            </span>
          </label>
        )}
        <Button
          size="lg"
          className="mt-4 w-full"
          disabled={!consent || filled === 0 || (!dirty && ev.status === 'confirmed')}
          onClick={() => {
            a.submitCard(ev.token, card)
            setSent(true)
          }}
        >
          {ev.status === 'confirmed' ? t('update') : t('submit')}
        </Button>
        {sent && (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-ok">
            <CheckCircle2 className="size-4" /> {t('thanks')}
          </p>
        )}
      </section>

      {/* Payment status — why vendors come back */}
      {pays.length > 0 && (
        <section className="mt-4 rounded-2xl border bg-card p-4">
          <h2 className="mb-3 text-[15px] font-medium">{t('payment')}</h2>
          <div className="divide-y">
            {pays.map((o) => (
              <div key={o.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <div>{o.label}</div>
                  <div className="text-xs text-muted-foreground">
                    {o.paidDate ? `${t('paid')} · ${new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(parseISODate(o.paidDate))}` : `${t('due')} ${new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).format(parseISODate(o.dueDate))}`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular">{idr(o.amount)}</span>
                  {o.paidDate ? <CheckCircle2 className="size-4 text-ok" /> : <Circle className="size-4 text-muted-foreground" />}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Day-of */}
      {ev.status === 'confirmed' && (
        <section className="mt-4 rounded-2xl border bg-card p-4">
          <h2 className="text-[15px] font-medium">{t('onTheDay')}</h2>
          <p className="mb-3 text-xs text-muted-foreground">{t('onTheDayHint')}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant={ev.eta === 'on-the-way' ? 'default' : 'outline'} size="lg" onClick={() => a.setEta(ev.token, 'on-the-way')}>
              <Truck /> {t('onTheWay')}
            </Button>
            <Button variant={ev.eta === 'arrived' ? 'brand' : 'outline'} size="lg" onClick={() => a.setEta(ev.token, 'arrived')}>
              <Navigation /> {t('arrived')}
            </Button>
          </div>
        </section>
      )}
      {ev.status === 'confirmed' && cardFilled(ev.card) === 6 && !sent && (
        <p className="mt-4 text-center text-xs text-muted-foreground">✓ {t('thanks')}</p>
      )}
    </PublicFrame>
  )
}

function Row({ icon: Icon, title, sub, action }: { icon: typeof MapPin; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <div className="text-sm">{title}</div>
        {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
      </div>
      {action}
    </div>
  )
}

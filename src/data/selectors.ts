import type { AppState, EventVendor, ReadinessCard, Vendor, VendorCategory, WeddingEvent } from './types'
import { READINESS_FIELDS } from './types'
import { daysUntil, d } from '@/lib/date'

export function eventDate(e: WeddingEvent) {
  return e.subEvents.map((s) => s.date).sort()[0]
}
export function eventLastDate(e: WeddingEvent) {
  return e.subEvents.map((s) => s.date).sort().at(-1)!
}
export function daysToEvent(e: WeddingEvent) {
  return daysUntil(eventDate(e))
}

export function getEvent(s: AppState, id: string) {
  return s.events.find((e) => e.id === id)
}
export function getVendor(s: AppState, id: string) {
  return s.vendors.find((v) => v.id === id)
}
export function getVenue(s: AppState, id: string) {
  return s.venues.find((v) => v.id === id)
}
export function getUser(s: AppState, id: string) {
  return s.users.find((u) => u.id === id)
}

export function visibleEvents(s: AppState) {
  const me = s.users.find((u) => u.id === s.currentUserId)!
  return s.events.filter((e) => me.role === 'owner' || e.leadId === me.id)
}

export function upcomingEvents(s: AppState) {
  return visibleEvents(s)
    .filter((e) => daysUntil(eventLastDate(e)) >= 0)
    .sort((a, b) => eventDate(a).localeCompare(eventDate(b)))
}

export function cardFilled(card: ReadinessCard) {
  return READINESS_FIELDS.filter((k) => (card[k] ?? '').toString().trim().length > 0).length
}

export function eventVendors(s: AppState, eventId: string): (EventVendor & { vendor: Vendor })[] {
  return s.eventVendors
    .filter((x) => x.eventId === eventId)
    .map((x) => ({ ...x, vendor: getVendor(s, x.vendorId)! }))
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.vendor.category) - CATEGORY_ORDER.indexOf(b.vendor.category))
}

export const CATEGORY_ORDER: VendorCategory[] = [
  'venue',
  'catering',
  'decor',
  'florist',
  'adat',
  'mua',
  'photo',
  'music',
  'mc',
  'sound',
  'tent',
  'power',
  'cake',
  'transport',
  'souvenir',
]

export const CATEGORY_LABEL: Record<VendorCategory, { en: string; id: string }> = {
  venue: { en: 'Venue', id: 'Venue' },
  catering: { en: 'Catering', id: 'Katering' },
  decor: { en: 'Decoration', id: 'Dekorasi' },
  photo: { en: 'Photo & video', id: 'Foto & video' },
  mua: { en: 'Make-up', id: 'Rias (MUA)' },
  music: { en: 'Music', id: 'Musik' },
  mc: { en: 'MC', id: 'MC' },
  florist: { en: 'Florist', id: 'Florist' },
  sound: { en: 'Sound & lighting', id: 'Sound & lighting' },
  tent: { en: 'Tent', id: 'Tenda' },
  power: { en: 'Power / genset', id: 'Genset' },
  cake: { en: 'Cake', id: 'Kue' },
  transport: { en: 'Transport', id: 'Transportasi' },
  souvenir: { en: 'Souvenir', id: 'Suvenir' },
  adat: { en: 'Traditional ceremony', id: 'Adat & upacara' },
}

/** Categories whose absence puts the whole event at risk. */
export const CRITICAL_CATEGORIES: VendorCategory[] = ['venue', 'catering', 'decor']

// ───────────────────────────── money ─────────────────────────────

export function eventMoney(s: AppState, eventId: string) {
  const rec = s.receivables.filter((r) => r.eventId === eventId)
  const obl = s.obligations.filter((o) => o.eventId === eventId)
  const contract = rec.reduce((a, r) => a + r.amount, 0) + approvedExtras(s, eventId)
  const received = rec.filter((r) => r.paidDate).reduce((a, r) => a + r.amount, 0)
  const costs = obl.reduce((a, o) => a + o.amount, 0) + s.changeOrders.filter((c) => c.eventId === eventId && c.status === 'approved').reduce((a, c) => a + (c.cost ?? 0), 0)
  const paidOut = obl.filter((o) => o.paidDate).reduce((a, o) => a + o.amount, 0)
  const outstandingIn = rec.filter((r) => !r.paidDate).reduce((a, r) => a + r.amount, 0)
  const outstandingOut = obl.filter((o) => !o.paidDate).reduce((a, o) => a + o.amount, 0)
  return {
    contract,
    received,
    costs,
    paidOut,
    outstandingIn,
    outstandingOut,
    held: received - paidOut,
    margin: contract - costs,
    marginPct: contract ? (contract - costs) / contract : 0,
  }
}

function approvedExtras(s: AppState, eventId: string) {
  return s.changeOrders.filter((c) => c.eventId === eventId && c.status === 'approved').reduce((a, c) => a + c.price, 0)
}

export const HELD_HORIZON_DAYS = 60

/**
 * Cash position. "Held deposits" = client money received for events more than
 * 60 days away, minus what has already been paid out for them. That money
 * belongs to future events and should not fund this month's bills.
 */
export function cashPosition(s: AppState) {
  const far = s.events.filter((e) => daysToEvent(e) > HELD_HORIZON_DAYS)
  const held = far.reduce((a, e) => a + Math.max(0, eventMoney(s, e.id).held), 0)
  const free = s.org.cashOnHand - held

  const window = (days: number) => {
    const limit = d(days)
    const inn = s.receivables.filter((r) => !r.paidDate && r.dueDate <= limit)
    const out = s.obligations.filter((o) => !o.paidDate && o.dueDate <= limit)
    const expectedIn = inn.reduce((a, r) => a + r.amount, 0)
    const overdueIn = inn.filter((r) => daysUntil(r.dueDate) < 0).reduce((a, r) => a + r.amount, 0)
    const dueOut = out.reduce((a, o) => a + o.amount, 0)
    return {
      days,
      expectedIn,
      overdueIn,
      dueOut,
      worstCase: free - dueOut, // if no client pays
      projected: free + expectedIn - dueOut, // if clients pay on time
      projectedNoOverdue: free + expectedIn - overdueIn - dueOut,
    }
  }

  return { cash: s.org.cashOnHand, held, free, w7: window(7), w30: window(30), w60: window(60), w90: window(90) }
}

/** Daily projected balance for the next N days (clients pay on due date). */
export function cashSeries(s: AppState, days = 90) {
  const out: { date: string; balance: number; inflow: number; outflow: number }[] = []
  let bal = s.org.cashOnHand
  // overdue items land on day 0
  for (let i = 0; i <= days; i++) {
    const date = d(i)
    const inflow = s.receivables.filter((r) => !r.paidDate && (i === 0 ? r.dueDate <= date : r.dueDate === date)).reduce((a, r) => a + r.amount, 0)
    const outflow = s.obligations.filter((o) => !o.paidDate && (i === 0 ? o.dueDate <= date : o.dueDate === date)).reduce((a, o) => a + o.amount, 0)
    bal += inflow - outflow
    out.push({ date, balance: bal, inflow, outflow })
  }
  return out
}

export function messageUsage(s: AppState) {
  const sent = s.messages.length
  const cost = s.messages.reduce((a, m) => a + m.costUsd, 0)
  return { sent, included: s.org.messagesIncluded, cost }
}

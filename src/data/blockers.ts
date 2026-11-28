import type { AppState, ISODate, Severity } from './types'
import {
  CATEGORY_LABEL,
  CRITICAL_CATEGORIES,
  cardFilled,
  cashPosition,
  daysToEvent,
  eventDate,
  getVendor,
  getVenue,
  visibleEvents,
} from './selectors'
import { addDays, daysUntil, d, hLabel, hoursSince, parseISODate } from '@/lib/date'
import { idr } from '@/lib/format'

/*
 * Blocker rule library (plan §5.3). Blockers are *derived* from the data on
 * every render — never stored. Fix the underlying fact and the blocker goes
 * away; or resolve it manually with proof, which is kept in state.resolutions.
 */

export type ActionKind =
  | 'nudge'
  | 'log-call'
  | 'backup'
  | 'record-in'
  | 'pay-out'
  | 'classify'
  | 'follow-up'
  | 'add-cost'
  | 'headcount'
  | 'fallback'
  | 'rules'
  | 'verify-contact'
  | 'open-money'
  | 'resolve'

export type Area = 'vendors' | 'money' | 'scope' | 'timeline'

export interface Blocker {
  key: string
  rule: string
  severity: Severity
  area: Area
  eventId?: string
  title: string
  detail: string
  due: ISODate
  ownerId?: string
  proof: string
  escalation?: string
  primary: ActionKind
  secondary?: ActionKind[]
  refs: {
    eventVendorId?: string
    vendorId?: string
    receivableId?: string
    requestId?: string
    changeOrderId?: string
    obligationIds?: string[]
  }
}

const SEV_RANK: Record<Severity, number> = { critical: 0, important: 1, info: 2 }

export function sortBlockers(list: Blocker[]) {
  return [...list].sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || a.due.localeCompare(b.due))
}

export function computeBlockers(s: AppState, opts: { includeResolved?: boolean } = {}): Blocker[] {
  const out: Blocker[] = []
  const today = d(0)
  const owner = s.users.find((u) => u.role === 'owner')!

  for (const e of visibleEvents(s)) {
    const days = daysToEvent(e)
    if (days < 0) continue
    const date = eventDate(e)
    const at = (h: number) => addDays(date, -h)
    const venue = getVenue(s, e.venueId)!

    // ── vendors ──────────────────────────────────────────────
    for (const x of s.eventVendors.filter((v) => v.eventId === e.id)) {
      const vendor = getVendor(s, x.vendorId)!
      const cat = CATEGORY_LABEL[vendor.category].en.toLowerCase()
      const isCritCat = CRITICAL_CATEGORIES.includes(vendor.category)

      if (x.status === 'unconfirmed') {
        if (x.remindersSent >= 2) {
          out.push({
            key: `silent:${x.id}`,
            rule: 'Vendor silent',
            severity: 'critical',
            area: 'vendors',
            eventId: e.id,
            title: `${vendor.name} hasn't replied to ${x.remindersSent} reminders`,
            detail: `${cap(cat)} for ${e.couple}. Call them now or line up a backup.`,
            due: today,
            ownerId: e.leadId,
            proof: 'A reply, or a logged phone call',
            escalation: `Escalated to ${owner.name.split(' ')[0]}`,
            primary: 'log-call',
            secondary: ['backup', 'nudge'],
            refs: { eventVendorId: x.id, vendorId: vendor.id },
          })
        } else if (days <= 14) {
          out.push({
            key: `unconfirmed:${x.id}`,
            rule: 'Vendor unconfirmed',
            severity: isCritCat ? 'critical' : 'important',
            area: 'vendors',
            eventId: e.id,
            title: `${vendor.name} hasn't confirmed`,
            detail: `${cap(cat)} · should be confirmed by H-14. ${x.remindersSent ? `${x.remindersSent} reminder sent.` : 'No reminder sent yet.'}`,
            due: at(14),
            ownerId: e.leadId,
            proof: 'Confirmation and readiness card',
            escalation: x.remindersSent ? 'Next: phone call, then owner' : 'Next: reminder',
            primary: 'nudge',
            secondary: ['log-call'],
            refs: { eventVendorId: x.id, vendorId: vendor.id },
          })
        } else if (days <= 21) {
          out.push({
            key: `confirm-soon:${x.id}`,
            rule: 'Vendor unconfirmed',
            severity: 'info',
            area: 'vendors',
            eventId: e.id,
            title: `Confirm ${vendor.name} before H-14`,
            detail: `${cap(cat)} for ${e.couple}.`,
            due: at(14),
            ownerId: e.leadId,
            proof: 'Confirmation',
            primary: 'nudge',
            refs: { eventVendorId: x.id, vendorId: vendor.id },
          })
        }
      } else if (days <= 7 && !vendor.inHouse) {
        const filled = cardFilled(x.card)
        if (filled < 6) {
          out.push({
            key: `card:${x.id}`,
            rule: 'Readiness card incomplete',
            severity: 'important',
            area: 'vendors',
            eventId: e.id,
            title: `${vendor.name}: ${6 - filled} arrival detail${6 - filled > 1 ? 's' : ''} missing`,
            detail: `Readiness card ${filled} of 6 · needed by H-7.`,
            due: at(7),
            ownerId: e.leadId,
            proof: 'Completed readiness card',
            escalation: 'Next: phone call',
            primary: 'nudge',
            secondary: ['log-call'],
            refs: { eventVendorId: x.id, vendorId: vendor.id },
          })
        }
      }
    }

    // ── money ────────────────────────────────────────────────
    for (const r of s.receivables.filter((r) => r.eventId === e.id && !r.paidDate)) {
      const late = -daysUntil(r.dueDate)
      if (late > 0) {
        out.push({
          key: `overdue:${r.id}`,
          rule: 'Client payment overdue',
          severity: 'important',
          area: 'money',
          eventId: e.id,
          title: `${r.label} from ${e.couple} is ${late} day${late > 1 ? 's' : ''} late`,
          detail: `${idr(r.amount)} was due ${fmtShort(r.dueDate)}.`,
          due: r.dueDate,
          ownerId: e.leadId,
          proof: 'Payment received in the ledger',
          primary: 'record-in',
          secondary: ['follow-up'],
          refs: { receivableId: r.id },
        })
      }
    }

    // ── scope ────────────────────────────────────────────────
    for (const q of s.requests.filter((q) => q.eventId === e.id && !q.classification)) {
      const h = hoursSince(q.receivedAt)
      out.push({
        key: `request:${q.id}`,
        rule: 'Unclassified client request',
        severity: h > 48 ? 'important' : 'info',
        area: 'scope',
        eventId: e.id,
        title: `Client asked: “${truncate(q.text, 60)}”`,
        detail: `From ${q.from} · ${Math.round(h)}h ago. Suggested: ${q.aiSuggestion.classification === 'included' ? 'included' : q.aiSuggestion.classification === 'excluded' ? 'extra' : 'unclear'}.`,
        due: h > 48 ? today : d(Math.ceil((48 - h) / 24)),
        ownerId: e.leadId,
        proof: 'Classification (and change order if extra)',
        primary: 'classify',
        refs: { requestId: q.id },
      })
    }
    for (const c of s.changeOrders.filter((c) => c.eventId === e.id)) {
      if (c.status === 'sent' && c.sentAt) {
        const waited = hoursSince(c.sentAt) / 24
        const late = waited > 5 && days <= 14
        out.push({
          key: `co:${c.id}`,
          rule: 'Unapproved change order',
          severity: late ? 'important' : 'info',
          area: 'scope',
          eventId: e.id,
          title: `“${c.title}” waiting for client approval`,
          detail: `${idr(c.price)} · sent ${Math.floor(waited)} day${Math.floor(waited) === 1 ? '' : 's'} ago.`,
          due: late ? today : addDays(c.sentAt.slice(0, 10), 5),
          ownerId: e.leadId,
          proof: 'Client approval',
          primary: 'follow-up',
          refs: { changeOrderId: c.id },
        })
      }
      if (c.status === 'approved' && c.cost === undefined) {
        out.push({
          key: `cost:${c.id}`,
          rule: 'Change not costed',
          severity: 'important',
          area: 'scope',
          eventId: e.id,
          title: `“${c.title}” approved but not costed`,
          detail: `Client pays ${idr(c.price)}. Add what it costs you so margin stays true.`,
          due: today,
          ownerId: e.leadId,
          proof: 'Cost entry',
          primary: 'add-cost',
          refs: { changeOrderId: c.id },
        })
      }
    }

    // ── timeline ─────────────────────────────────────────────
    if (!e.headcountConfirmed && days <= 10) {
      out.push({
        key: `headcount:${e.id}`,
        rule: 'Final headcount unconfirmed',
        severity: 'important',
        area: 'timeline',
        eventId: e.id,
        title: `Final guest count not confirmed`,
        detail: `Estimate ${e.guestEstimate} pax. Caterer needs the final number.`,
        due: at(10),
        ownerId: e.leadId,
        proof: 'Client confirmation',
        primary: 'headcount',
        refs: {},
      })
    }
    if (venue.outdoor && !e.weatherFallback && days <= 14) {
      out.push({
        key: `weather:${e.id}`,
        rule: 'Weather fallback undecided',
        severity: days <= 7 ? 'important' : 'info',
        area: 'timeline',
        eventId: e.id,
        title: `No rain plan decided`,
        detail: `${venue.name} is outdoor. Decide the fallback with the client by H-7.`,
        due: at(7),
        ownerId: e.leadId,
        proof: 'Decision logged',
        escalation: days <= 7 ? `Owner alerted` : undefined,
        primary: 'fallback',
        refs: {},
      })
    }
    if (!e.venueRulesReviewed && days <= 14) {
      out.push({
        key: `rules:${e.id}`,
        rule: 'Venue rules unreviewed',
        severity: 'important',
        area: 'timeline',
        eventId: e.id,
        title: `${venue.name} rules not reviewed`,
        detail: `${venue.rules.length} rules on file, e.g. “${venue.rules[0]}”.`,
        due: at(14),
        ownerId: e.leadId,
        proof: 'Rules acknowledged',
        primary: 'rules',
        refs: {},
      })
    }
    if (!e.loadInContactVerified && days <= 1) {
      out.push({
        key: `loadin:${e.id}`,
        rule: 'Load-in contact unverified',
        severity: 'critical',
        area: 'timeline',
        eventId: e.id,
        title: `Venue load-in contact not verified`,
        detail: `Call ${venue.contact.name} (${venue.contact.phone}) to test the number.`,
        due: at(1),
        ownerId: e.leadId,
        proof: 'Contact tested',
        primary: 'verify-contact',
        refs: {},
      })
    }
  }

  // ── portfolio cash (owner only) ─────────────────────────────
  const me = s.users.find((u) => u.id === s.currentUserId)!
  const cp = cashPosition(s)
  const visible = new Set(visibleEvents(s).map((e) => e.id))
  const dueSoon = s.obligations.filter((o) => !o.paidDate && daysUntil(o.dueDate) <= 7 && visible.has(o.eventId))
  const shortWeek = cp.w7.projectedNoOverdue < 0
  if (me.role === 'owner') {
    if (cp.w7.projected < 0 || shortWeek) {
      const gap = -Math.min(cp.w7.projected, cp.w7.projectedNoOverdue)
      out.push({
        key: `cash:w7:${Math.round(gap / 1e6)}`,
        rule: 'Cash shortfall',
        severity: 'critical',
        area: 'money',
        title: cp.w7.overdueIn > 0 && cp.w7.projected >= 0 ? `This week's bills need ${idr(gap, { compact: true })} that is still overdue from clients` : `This week's bills exceed free cash by ${idr(gap, { compact: true })}`,
        detail: `Due out ${idr(cp.w7.dueOut, { compact: true })} · expected in ${idr(cp.w7.expectedIn, { compact: true })} (${idr(cp.w7.overdueIn, { compact: true })} overdue) · free cash ${idr(cp.free, { compact: true })} after ${idr(cp.held, { compact: true })} held for later events.`,
        due: today,
        ownerId: owner.id,
        proof: 'Updated forecast or payment plan',
        primary: 'open-money',
        refs: {},
      })
    } else if (cp.w30.projected < 0) {
      out.push({
        key: `cash:w30`,
        rule: 'Cash shortfall',
        severity: 'important',
        area: 'money',
        title: `Next 30 days: ${idr(-cp.w30.projected, { compact: true })} short`,
        detail: `Even if clients pay on time, bills due exceed free cash.`,
        due: d(7),
        ownerId: owner.id,
        proof: 'Updated forecast',
        primary: 'open-money',
        refs: {},
      })
    }
  }
  // per-event "payments due soon with low cash"
  if (shortWeek) {
    const byEvent = new Map<string, typeof dueSoon>()
    for (const o of dueSoon) byEvent.set(o.eventId, [...(byEvent.get(o.eventId) ?? []), o])
    for (const [eventId, list] of byEvent) {
      const e = s.events.find((x) => x.id === eventId)!
      const total = list.reduce((a, o) => a + o.amount, 0)
      const first = list.map((o) => o.dueDate).sort()[0]
      out.push({
        key: `payout:${eventId}:${list.length}`,
        rule: 'Vendor payment due soon with low cash',
        severity: daysUntil(first) <= 3 ? 'critical' : 'important',
        area: 'money',
        eventId,
        title: `${list.length} vendor payment${list.length > 1 ? 's' : ''} due this week · ${idr(total, { compact: true })}`,
        detail: `First due ${fmtShort(first)} (${list[0].payee}). Cash is short this week.`,
        due: first,
        ownerId: me.role === 'owner' ? owner.id : e.leadId,
        proof: 'Payment entry or plan',
        primary: 'pay-out',
        refs: { obligationIds: list.map((o) => o.id) },
      })
    }
  } else {
    for (const o of dueSoon.filter((o) => daysUntil(o.dueDate) <= 3)) {
      out.push({
        key: `payout1:${o.id}`,
        rule: 'Vendor payment due',
        severity: 'info',
        area: 'money',
        eventId: o.eventId,
        title: `Pay ${o.payee} · ${idr(o.amount, { compact: true })}`,
        detail: `${o.label}, due ${fmtShort(o.dueDate)}.`,
        due: o.dueDate,
        proof: 'Payment entry',
        primary: 'pay-out',
        refs: { obligationIds: [o.id] },
      })
    }
  }

  const filtered = opts.includeResolved ? out : out.filter((b) => !s.resolutions[b.key] && !((s.snoozed ?? {})[b.key] > today))
  return sortBlockers(filtered)
}

/** Blockers currently snoozed (hidden until their wake-up date). */
export function snoozedBlockers(s: AppState) {
  const today = d(0)
  return computeBlockers(s, { includeResolved: true }).filter((b) => !s.resolutions[b.key] && (s.snoozed ?? {})[b.key] > today)
}

export function blockersForEvent(s: AppState, eventId: string) {
  return computeBlockers(s).filter((b) => b.eventId === eventId)
}

/** Three-state status per area (no scores — plan §4.1 #3). */
export function areaStatus(list: Blocker[], area: Area): 'at-risk' | 'needs-attention' | 'on-track' {
  const a = list.filter((b) => b.area === area)
  if (a.some((b) => b.severity === 'critical')) return 'at-risk'
  if (a.some((b) => b.severity === 'important')) return 'needs-attention'
  return 'on-track'
}

export function dueLabel(b: Blocker) {
  const n = daysUntil(b.due)
  if (n < 0) return `Overdue ${-n}d`
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  return `In ${n}d`
}

export function hDueLabel(b: Blocker, eventDateISO?: string) {
  if (!eventDateISO) return undefined
  const n = Math.round((parseISODate(eventDateISO).getTime() - parseISODate(b.due).getTime()) / 86_400_000)
  return hLabel(n)
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s
}
function fmtShort(iso: string) {
  const n = daysUntil(iso)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(parseISODate(iso))
}

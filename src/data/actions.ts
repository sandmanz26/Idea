import * as React from 'react'
import { toast } from 'sonner'
import { useStore } from './store'
import type { AppState, CaptureItem, ChangeOrder, Classification, EventVendor, ReadinessCard, WeddingEvent } from './types'
import { getEvent, getVendor } from './selectors'
import { nowISO, d } from '@/lib/date'
import { idr, token, uid } from '@/lib/format'

function logMessage(s: AppState, template: string, to: string, eventId?: string) {
  s.messages.unshift({ id: uid('m'), at: nowISO(), channel: 'whatsapp', template, to, eventId, costUsd: 0.016 })
}

function evLabel(s: AppState, ev: EventVendor) {
  return getVendor(s, ev.vendorId)?.name ?? 'Vendor'
}

export function useActions() {
  const { mutate, state, undo } = useStore()

  return React.useMemo(() => {
    const findEV = (s: AppState, id: string) => s.eventVendors.find((x) => x.id === id)!
    /** Success toast with an Undo button — every change is reversible for a few seconds. */
    const done = (title: string, o: { description?: string } = {}) : string | number =>
      toast.success(title, {
        ...o,
        duration: 6000,
        action: { label: 'Undo', onClick: () => undo() && toast('Undone', { duration: 2000 }) },
      })

    return {
      nudge(eventVendorId: string) {
        const ev = state.eventVendors.find((x) => x.id === eventVendorId)!
        const name = evLabel(state, ev)
        mutate(
          (s) => {
            const x = findEV(s, eventVendorId)
            x.remindersSent += 1
            x.lastReminderAt = nowISO()
            logMessage(s, 'reminder_link', name, x.eventId)
          },
          { eventId: ev.eventId, kind: 'vendor', text: `Sent reminder to ${name}` },
        )
        done(`Reminder sent to ${name}`, { description: 'WhatsApp template · they reply on their link, not in chat.' })
      },

      logCall(eventVendorId: string, outcome: 'confirmed' | 'no-answer', note: string) {
        const ev = state.eventVendors.find((x) => x.id === eventVendorId)!
        const name = evLabel(state, ev)
        mutate(
          (s) => {
            const x = findEV(s, eventVendorId)
            if (outcome === 'confirmed') {
              x.status = 'confirmed'
              x.confirmedAt = nowISO()
              x.confirmedVia = 'call'
              x.remindersSent = 0
            }
          },
          { eventId: ev.eventId, kind: 'vendor', text: outcome === 'confirmed' ? `Confirmed ${name} by phone${note ? ` — “${note}”` : ''}` : `Called ${name}, no answer` },
        )
        done(outcome === 'confirmed' ? `${name} confirmed` : 'Call logged', {
          description: outcome === 'confirmed' ? 'Ask them to fill the readiness card next.' : 'Consider lining up a backup.',
        })
      },

      swapBackup(eventVendorId: string, newVendorId: string) {
        const ev = state.eventVendors.find((x) => x.id === eventVendorId)!
        const oldName = evLabel(state, ev)
        const newName = getVendor(state, newVendorId)!.name
        mutate(
          (s) => {
            const x = findEV(s, eventVendorId)
            x.vendorId = newVendorId
            x.status = 'unconfirmed'
            x.remindersSent = 0
            x.card = {}
            x.token = token()
            logMessage(s, 'vendor_invite', newName, x.eventId)
            s.obligations.filter((o) => o.eventId === x.eventId && o.vendorId === ev.vendorId && !o.paidDate).forEach((o) => {
              o.vendorId = newVendorId
              o.payee = newName
            })
          },
          { eventId: ev.eventId, kind: 'vendor', text: `Replaced ${oldName} with backup ${newName}` },
        )
        done(`Invite sent to ${newName}`, { description: `${oldName} moved off this event.` })
      },

      recordIn(receivableId: string, proof = 'Transfer') {
        const r = state.receivables.find((x) => x.id === receivableId)!
        const e = getEvent(state, r.eventId)!
        mutate(
          (s) => {
            const x = s.receivables.find((y) => y.id === receivableId)!
            x.paidDate = d(0)
            s.org.cashOnHand += x.amount
            s.org.cashUpdatedAt = nowISO()
          },
          { eventId: r.eventId, kind: 'money', text: `Received ${r.label} ${idr(r.amount, { compact: true })} from ${e.couple} (${proof})` },
        )
        done(`${idr(r.amount)} received`, { description: `${r.label} · ${e.couple}` })
      },

      payOut(obligationIds: string[], proof = 'Transfer') {
        const list = state.obligations.filter((o) => obligationIds.includes(o.id))
        const total = list.reduce((a, o) => a + o.amount, 0)
        mutate(
          (s) => {
            for (const o of s.obligations.filter((o) => obligationIds.includes(o.id))) {
              o.paidDate = d(0)
              o.proof = proof
              s.org.cashOnHand -= o.amount
            }
            s.org.cashUpdatedAt = nowISO()
          },
          { eventId: list[0]?.eventId, kind: 'money', text: `Paid ${list.map((o) => o.payee).join(', ')} · ${idr(total, { compact: true })}` },
        )
        done(`Payment recorded · ${idr(total)}`, { description: 'Tracking only — no money was moved.' })
      },

      classify(requestId: string, cls: Classification, price?: number, title?: string) {
        const q = state.requests.find((x) => x.id === requestId)!
        mutate(
          (s) => {
            const x = s.requests.find((y) => y.id === requestId)!
            x.classification = cls
            if (cls === 'excluded' && price) {
              const co: ChangeOrder = {
                id: uid('co'),
                eventId: x.eventId,
                requestId,
                title: title || x.text.slice(0, 48),
                price,
                status: 'sent',
                sentAt: nowISO(),
              }
              s.changeOrders.push(co)
              x.changeOrderId = co.id
              logMessage(s, 'change_order', 'client', x.eventId)
            }
          },
          { eventId: q.eventId, kind: 'scope', text: `Classified request as ${cls === 'excluded' ? 'extra' : cls}${cls === 'excluded' && price ? ` · change order ${idr(price, { compact: true })} sent` : ''}` },
        )
        done(cls === 'excluded' && price ? 'Change order sent to client' : 'Request classified', {
          description: cls === 'excluded' && price ? `${idr(price)} · they approve on their milestone page.` : undefined,
        })
      },

      followUp(kind: 'change-order' | 'receivable', id: string) {
        const eventId = kind === 'change-order' ? state.changeOrders.find((c) => c.id === id)?.eventId : state.receivables.find((r) => r.id === id)?.eventId
        mutate(
          (s) => {
            logMessage(s, kind === 'change-order' ? 'change_order_reminder' : 'payment_reminder', 'client', eventId)
            if (kind === 'change-order') {
              const c = s.changeOrders.find((x) => x.id === id)!
              c.sentAt = nowISO()
            }
          },
          { eventId, kind: 'client', text: kind === 'change-order' ? 'Sent change-order reminder to client' : 'Sent payment reminder to client' },
        )
        done('Polite reminder sent to the client', { description: 'Pre-approved template · calm tone.' })
      },

      addCost(changeOrderId: string, cost: number) {
        const c = state.changeOrders.find((x) => x.id === changeOrderId)!
        mutate(
          (s) => {
            s.changeOrders.find((x) => x.id === changeOrderId)!.cost = cost
          },
          { eventId: c.eventId, kind: 'scope', text: `Costed “${c.title}” at ${idr(cost, { compact: true })}` },
        )
        done('Cost added', { description: `Margin on this extra: ${idr(c.price - cost)}` })
      },

      createChangeOrder(eventId: string, title: string, price: number, cost?: number) {
        mutate(
          (s) => {
            s.changeOrders.push({ id: uid('co'), eventId, title, price, cost, status: 'sent', sentAt: nowISO() })
            logMessage(s, 'change_order', 'client', eventId)
          },
          { eventId, kind: 'scope', text: `Sent change order “${title}” · ${idr(price, { compact: true })}` },
        )
        done('Change order sent', { description: 'Client approves on their page.' })
      },

      patchEvent(eventId: string, patch: Partial<WeddingEvent>, text: string) {
        mutate((s) => Object.assign(s.events.find((e) => e.id === eventId)!, patch), { eventId, kind: 'system', text })
        done(text)
      },

      resolve(key: string, proof: string, eventId?: string, title?: string) {
        mutate(
          (s) => {
            const me = s.users.find((u) => u.id === s.currentUserId)!
            s.resolutions[key] = { by: me.name, at: nowISO(), proof }
          },
          { eventId, kind: 'system', text: `Resolved: ${title ?? 'blocker'} — “${proof}”` },
        )
        done('Marked resolved', { description: 'Proof saved to the event record.' })
      },

      acceptCapture(item: CaptureItem, overrides?: Record<string, string>) {
        const values = Object.fromEntries(item.proposal.fields.map((f) => [f.key, overrides?.[f.key] ?? f.value]))
        mutate(
          (s) => {
            const it = s.inbox.find((x) => x.id === item.id)!
            it.status = 'accepted'
            const { kind, eventId, vendorId } = item.proposal
            if (kind === 'vendor-detail' && vendorId) {
              const x = s.eventVendors.find((y) => y.eventId === eventId && y.vendorId === vendorId)
              if (x) {
                for (const k of Object.keys(values)) if (k in emptyCard) (x.card as Record<string, string>)[k] = values[k]
                x.cardUpdatedAt = nowISO()
                x.status = 'confirmed'
              }
            }
            if (kind === 'vendor-confirm' && vendorId) {
              const x = s.eventVendors.find((y) => y.eventId === eventId && y.vendorId === vendorId)
              if (x) {
                x.status = 'confirmed'
                x.confirmedAt = nowISO()
                x.confirmedVia = 'chat'
                x.remindersSent = 0
              }
            }
            if (kind === 'payment-in') {
              const r = s.receivables.find((y) => y.eventId === eventId && !y.paidDate && y.label === values.receivable)
              if (r) {
                r.paidDate = d(0)
                s.org.cashOnHand += r.amount
              }
            }
            if (kind === 'payment-out' && vendorId) {
              const amount = Number((values.amount ?? '').replace(/\D/g, ''))
              const o = s.obligations.find((y) => y.eventId === eventId && y.vendorId === vendorId && !y.paidDate)
              if (o && amount) {
                if (amount >= o.amount) {
                  o.paidDate = d(0)
                  o.proof = 'Invoice photo'
                } else {
                  o.amount -= amount
                  s.obligations.push({ ...o, id: uid('o'), amount, label: `${o.label} (part)`, paidDate: d(0), proof: 'Invoice photo' })
                }
                s.org.cashOnHand -= amount
              }
            }
            if (kind === 'client-request') {
              const reqs = item.proposal.fields.filter((f) => f.key.startsWith('req'))
              for (const r of reqs) {
                s.requests.push({
                  id: uid('q'),
                  eventId,
                  text: values[r.key],
                  source: 'whatsapp',
                  from: item.source.from.split(' · ')[0],
                  receivedAt: item.receivedAt,
                  aiSuggestion: r.key === 'req1'
                    ? { classification: 'excluded', reason: 'Extra chairs beyond 300 are listed as an exclusion.', price: 1_750_000 }
                    : { classification: 'ambiguous', reason: 'Signage is not mentioned in the package.', price: 1_200_000 },
                })
              }
            }
          },
          { eventId: item.proposal.eventId, kind: 'system', text: `Accepted from inbox: ${item.proposal.summary}` },
        )
        done('Update applied', { description: item.proposal.summary })
      },

      rejectCapture(id: string, reportWrong = false) {
        mutate((s) => {
          const it = s.inbox.find((x) => x.id === id)!
          it.status = 'rejected'
          it.reportedWrong = reportWrong
        })
        done(reportWrong ? 'Thanks — reported as wrong' : 'Dismissed', {
          description: reportWrong ? 'This example goes into the evaluation set.' : undefined,
        })
      },

      forward(text: string, eventId: string) {
        const item = mockClassify(state, text, eventId)
        mutate((s) => {
          s.inbox.unshift(item)
        })
        toast('Forwarded to inbox', { description: 'Suggestion ready to review.' })
        return item
      },

      submitCard(tokenStr: string, card: ReadinessCard) {
        const ev = state.eventVendors.find((x) => x.token === tokenStr)!
        mutate(
          (s) => {
            const x = s.eventVendors.find((y) => y.token === tokenStr)!
            x.card = { ...x.card, ...card }
            x.cardUpdatedAt = nowISO()
            if (x.status !== 'confirmed') {
              x.status = 'confirmed'
              x.confirmedAt = nowISO()
              x.confirmedVia = 'link'
              x.remindersSent = 0
            }
          },
          { eventId: ev.eventId, kind: 'vendor', text: `${evLabel(state, ev)} confirmed and updated their readiness card`, actor: evLabel(state, ev) },
        )
      },

      setEta(tokenStr: string, eta: EventVendor['eta']) {
        const ev = state.eventVendors.find((x) => x.token === tokenStr)!
        mutate(
          (s) => {
            s.eventVendors.find((y) => y.token === tokenStr)!.eta = eta
          },
          { eventId: ev.eventId, kind: 'vendor', text: `${evLabel(state, ev)}: ${eta === 'arrived' ? 'arrived at venue' : 'on the way'}`, actor: evLabel(state, ev) },
        )
      },

      clientDecide(changeOrderId: string, approve: boolean) {
        const c = state.changeOrders.find((x) => x.id === changeOrderId)!
        mutate(
          (s) => {
            const x = s.changeOrders.find((y) => y.id === changeOrderId)!
            x.status = approve ? 'approved' : 'declined'
            x.decidedAt = nowISO()
            if (approve) {
              s.receivables.push({ id: uid('r'), eventId: x.eventId, label: `Extra: ${x.title}`, amount: x.price, dueDate: d(3) })
            }
          },
          { eventId: c.eventId, kind: 'client', text: `Client ${approve ? 'approved' : 'declined'} “${c.title}”`, actor: 'Client' },
        )
      },

      snooze(key: string, days: number, title?: string) {
        mutate((s) => {
          s.snoozed = { ...(s.snoozed ?? {}), [key]: d(days) }
        })
        done(days === 1 ? 'Snoozed until tomorrow' : `Snoozed for ${days} days`, { description: title })
      },

      unsnooze(key: string) {
        mutate((s) => {
          const next = { ...(s.snoozed ?? {}) }
          delete next[key]
          s.snoozed = next
        })
      },

      setRole(userId: string) {
        mutate((s) => {
          s.currentUserId = userId
        })
      },

      setSettings(patch: Partial<AppState['settings']>) {
        mutate((s) => Object.assign(s.settings, patch))
      },

      setOrg(patch: Partial<AppState['org']>) {
        mutate((s) => Object.assign(s.org, patch))
      },

      toggleMilestone(eventId: string, milestoneId: string) {
        mutate((s) => {
          const m = s.events.find((e) => e.id === eventId)!.milestones.find((m) => m.id === milestoneId)!
          m.done = !m.done
          m.date = m.done ? d(0) : undefined
        })
      },

      createEvent(
        e: WeddingEvent,
        vendorIds: string[],
        receivables: { label: string; amount: number; dueDate: string }[],
        client: { id: string; name: string; phone: string },
      ) {
        mutate(
          (s) => {
            s.clients.push({ ...client, consent: false })
            s.events.push(e)
            for (const vid of vendorIds) {
              const inHouse = s.vendors.find((v) => v.id === vid)?.inHouse
              s.eventVendors.push({
                id: uid('ev'),
                eventId: e.id,
                vendorId: vid,
                status: inHouse ? 'confirmed' : 'unconfirmed',
                confirmedAt: inHouse ? nowISO() : undefined,
                remindersSent: 0,
                card: {},
                token: token(),
              })
              if (!inHouse) logMessage(s, 'vendor_invite', s.vendors.find((v) => v.id === vid)?.name ?? '', e.id)
            }
            for (const r of receivables) s.receivables.push({ id: uid('r'), eventId: e.id, ...r })
          },
          { eventId: e.id, kind: 'system', text: `Created event ${e.couple}` },
        )
      },
    }
  }, [mutate, state])
}

const emptyCard: Record<keyof ReadinessCard, true> = {
  arrivalWindow: true,
  loadInContact: true,
  vehicle: true,
  powerNeeds: true,
  crewCount: true,
  backupContact: true,
}

/** Tiny rule-based stand-in for the AI classifier. */
function mockClassify(s: AppState, text: string, eventId: string): CaptureItem {
  const t = text.toLowerCase()
  const money = text.match(/rp\.?\s?([\d.,]+)\s*(jt|juta)?/i)
  const time = text.match(/\b(\d{1,2})[.:](\d{2})\b/)
  const plate = text.match(/\b([A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{1,3})\b/)
  const phone = text.match(/(08\d{2}[-\s]?\d{3,4}[-\s]?\d{3,4})/)
  const e = s.events.find((x) => x.id === eventId)!
  const fields: CaptureItem['proposal']['fields'] = []
  let kind: CaptureItem['proposal']['kind'] = 'client-request'
  let summary = 'Log client request'
  let confidence = 0.62
  let vendorId: string | undefined

  if (/transfer|lunas|dp|bayar|paid/.test(t) && money) {
    kind = 'payment-in'
    const amt = parseAmount(money[1], money[2])
    const r = s.receivables.find((x) => x.eventId === eventId && !x.paidDate)
    fields.push({ key: 'receivable', label: 'Payment', value: r?.label ?? 'Payment', quote: money[0] })
    fields.push({ key: 'amount', label: 'Amount', value: idr(amt), quote: money[0] })
    summary = `Mark payment from ${e.couple} as received`
    confidence = r && r.amount === amt ? 0.9 : 0.66
  } else if (time || plate || /kru|crew|listrik|watt|datang|arrive/.test(t)) {
    kind = 'vendor-detail'
    const ev = s.eventVendors.find((x) => x.eventId === eventId && x.status === 'confirmed' && !getVendor(s, x.vendorId)!.inHouse)
    vendorId = ev?.vendorId
    if (time) fields.push({ key: 'arrivalWindow', label: 'Arrival', value: `${time[1].padStart(2, '0')}:${time[2]}`, quote: time[0] })
    if (plate) fields.push({ key: 'vehicle', label: 'Vehicle', value: plate[1], quote: plate[0] })
    if (phone) fields.push({ key: 'loadInContact', label: 'Load-in contact', value: phone[1], quote: phone[0] })
    const crew = t.match(/(\d+)\s*(org|orang|kru|crew)/)
    if (crew) fields.push({ key: 'crewCount', label: 'Crew', value: crew[1], quote: crew[0] })
    summary = `Update readiness card${vendorId ? ` for ${getVendor(s, vendorId)!.name}` : ''}`
    confidence = 0.74
  } else if (/konfirm|confirm|siap|oke|ok\b/.test(t)) {
    kind = 'vendor-confirm'
    const ev = s.eventVendors.find((x) => x.eventId === eventId && x.status === 'unconfirmed')
    vendorId = ev?.vendorId
    fields.push({ key: 'status', label: 'Status', value: 'Confirmed', quote: text.slice(0, 40) })
    summary = `Mark ${vendorId ? getVendor(s, vendorId)!.name : 'vendor'} as confirmed`
    confidence = vendorId ? 0.7 : 0.45
  } else {
    fields.push({ key: 'req1', label: 'Request', value: text.slice(0, 80), quote: text.slice(0, 80) })
    fields.push({ key: 'cls1', label: 'Suggested', value: 'Unclear — check package' })
  }
  return {
    id: uid('cap'),
    receivedAt: nowISO(),
    source: { channel: 'whatsapp', from: 'Forwarded by you', text },
    proposal: { kind, eventId, vendorId, summary, fields, confidence },
    status: 'pending',
  }
}

function parseAmount(num: string, unit?: string) {
  if (unit) return Math.round(parseFloat(num.replace(',', '.')) * 1_000_000)
  return Number(num.replace(/[.,]/g, ''))
}


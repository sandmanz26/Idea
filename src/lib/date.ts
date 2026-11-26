import type { ISODate, ISODateTime } from '@/data/types'

const DAY = 86_400_000

/** Local midnight today. All mock dates are relative to this so the demo never goes stale. */
export function today(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export function toISODate(d: Date): ISODate {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISODate(s: ISODate): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** ISO date n days from today. */
export function d(n: number): ISODate {
  return toISODate(new Date(today().getTime() + n * DAY))
}

/** ISO datetime n days (fractional ok) from now. */
export function dt(nDays: number, hour?: number, minute = 0): ISODateTime {
  const base = new Date()
  if (hour !== undefined) {
    const t = today()
    t.setHours(hour, minute, 0, 0)
    return new Date(t.getTime() + nDays * DAY).toISOString()
  }
  return new Date(base.getTime() + nDays * DAY).toISOString()
}

export function nowISO(): ISODateTime {
  return new Date().toISOString()
}

export function daysUntil(date: ISODate): number {
  return Math.round((parseISODate(date).getTime() - today().getTime()) / DAY)
}

export function hoursSince(iso: ISODateTime): number {
  return (Date.now() - new Date(iso).getTime()) / 3_600_000
}

export function addDays(date: ISODate, n: number): ISODate {
  return toISODate(new Date(parseISODate(date).getTime() + n * DAY))
}

/** "H-14" style label used by Indonesian wedding teams. */
export function hLabel(days: number): string {
  if (days === 0) return 'H'
  if (days > 0) return `H-${days}`
  return `H+${Math.abs(days)}`
}

const fmt = (opts: Intl.DateTimeFormatOptions, locale = 'en-GB') => new Intl.DateTimeFormat(locale, opts)

export function fmtDate(date: ISODate, locale = 'en-GB'): string {
  return fmt({ day: 'numeric', month: 'short' }, locale).format(parseISODate(date))
}
export function fmtDateLong(date: ISODate, locale = 'en-GB'): string {
  return fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, locale).format(parseISODate(date))
}
export function fmtWeekday(date: ISODate, locale = 'en-GB'): string {
  return fmt({ weekday: 'short', day: 'numeric', month: 'short' }, locale).format(parseISODate(date))
}

export function relDay(date: ISODate): string {
  const n = daysUntil(date)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  if (n < 0) return `${-n} days ago`
  if (n < 7) return `in ${n} days`
  return fmtDate(date)
}

export function relTime(iso: ISODateTime): string {
  const h = hoursSince(iso)
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`
  if (h < 24) return `${Math.round(h)}h ago`
  const days = Math.round(h / 24)
  return days === 1 ? 'yesterday' : `${days}d ago`
}

export function idr(n: number, opts: { compact?: boolean } = {}): string {
  if (opts.compact) {
    const abs = Math.abs(n)
    const sign = n < 0 ? '−' : ''
    if (abs >= 1_000_000_000) return `${sign}Rp ${trim(abs / 1_000_000_000)} M`
    if (abs >= 1_000_000) return `${sign}Rp ${trim(abs / 1_000_000)} jt`
    if (abs >= 1_000) return `${sign}Rp ${trim(abs / 1_000)} rb`
    return `${sign}Rp ${abs}`
  }
  return (n < 0 ? '−' : '') + 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.abs(Math.round(n)))
}

function trim(n: number) {
  return n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, '').replace('.', ',')
}

export function pct(n: number) {
  return `${Math.round(n * 100)}%`
}

export function initials(name: string) {
  return name
    .split(/\s|&/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('')
}

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`
}

export function token() {
  return Math.random().toString(36).slice(2, 10)
}

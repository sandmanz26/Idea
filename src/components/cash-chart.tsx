import * as React from 'react'
import { idr } from '@/lib/format'
import { fmtDate } from '@/lib/date'

type Point = { date: string; balance: number; inflow: number; outflow: number }

function useWidth<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [w, setW] = React.useState(640)
  React.useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/**
 * Single-series projected balance. One reference line: deposits held for later
 * events. Where the line dips below it, near-term bills are being paid with
 * future clients' money (the "deposit trap").
 */
export function CashChart({ data, held }: { data: Point[]; held: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = React.useState<number | null>(null)
  const H = 220
  const pad = { t: 16, r: 12, b: 24, l: 52 }
  const iw = Math.max(10, width - pad.l - pad.r)
  const ih = H - pad.t - pad.b

  const vals = data.map((p) => p.balance).concat([0, held])
  const max = Math.max(...vals) * 1.08
  const min = Math.min(...vals, 0) * 1.08
  const x = (i: number) => pad.l + (i / (data.length - 1)) * iw
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * ih

  // step line: balance changes on the day
  let path = ''
  data.forEach((p, i) => {
    const px = x(i)
    const py = y(p.balance)
    if (i === 0) path += `M${px},${py}`
    else path += `H${px}V${py}`
  })
  const area = `${path}V${y(Math.max(min, 0))}H${x(0)}Z`

  const ticks = niceTicks(min, max, 4)
  const xTicks = [0, 30, 60, 90].filter((i) => i < data.length)
  const h = hover !== null ? data[hover] : null

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1))
    setHover(Math.max(0, Math.min(data.length - 1, i)))
  }

  return (
    <div ref={ref} className="relative w-full">
      <svg width={width} height={H} role="img" aria-label="Projected cash balance for the next 90 days" className="block overflow-visible">
        <defs>
          <linearGradient id="cashfill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--foreground)" stopOpacity="0.10" />
            <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={pad.l + iw} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray={t === 0 ? undefined : '2 4'} />
            <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[10px] tabular">
              {idr(t, { compact: true }).replace('Rp ', '')}
            </text>
          </g>
        ))}
        {xTicks.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i >= data.length - 1 ? 'end' : 'middle'} className="fill-muted-foreground text-[10px]">
            {i === 0 ? 'Today' : `+${i}d`}
          </text>
        ))}
        <path d={area} fill="url(#cashfill)" />
        <path d={path} fill="none" stroke="var(--foreground)" strokeWidth={2} strokeLinejoin="round" />
        {/* held deposits reference */}
        <line x1={pad.l} x2={pad.l + iw} y1={y(held)} y2={y(held)} stroke="var(--important)" strokeWidth={1.5} strokeDasharray="6 4" />
        <text x={pad.l + iw} y={y(held) - 6} textAnchor="end" className="fill-foreground text-[11px] font-medium">
          Held for later events · {idr(held, { compact: true })}
        </text>
        {h && (
          <g pointerEvents="none">
            <line x1={x(hover!)} x2={x(hover!)} y1={pad.t} y2={pad.t + ih} stroke="var(--muted-foreground)" strokeOpacity={0.5} />
            <circle cx={x(hover!)} cy={y(h.balance)} r={4.5} fill="var(--foreground)" stroke="var(--card)" strokeWidth={2} />
          </g>
        )}
        <rect x={pad.l} y={pad.t} width={iw} height={ih} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-44 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
          style={{ left: Math.min(Math.max(x(hover!) - 88, 0), width - 176) }}
        >
          <div className="text-muted-foreground">{hover === 0 ? 'Today (incl. overdue)' : fmtDate(h.date)}</div>
          <div className="font-medium tabular">{idr(h.balance)}</div>
          {h.inflow > 0 && <div className="text-ok tabular">+ {idr(h.inflow, { compact: true })} in</div>}
          {h.outflow > 0 && <div className="tabular">− {idr(h.outflow, { compact: true })} out</div>}
          {h.balance < held && <div className="mt-1 text-important">Using deposits of later events</div>}
        </div>
      )}
    </div>
  )
}

function niceTicks(min: number, max: number, n: number) {
  const span = max - min
  const step0 = span / n
  const mag = Math.pow(10, Math.floor(Math.log10(step0)))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? mag * 10
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(Math.round(v))
  return out
}

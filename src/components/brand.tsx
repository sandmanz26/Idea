import { AlertOctagon, AlertTriangle, CheckCircle2, CircleDot, Info, type LucideIcon } from 'lucide-react'
import type { Severity } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { FeatureIntro, IntroButton, type IntroId } from './feature-intro'

export function Logo({ className, mark = false }: { className?: string; mark?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 select-none', className)}>
      <span className="relative inline-flex size-6 items-center justify-center rounded-[7px] bg-foreground">
        <span className="size-2 rounded-full bg-background" />
      </span>
      {!mark && <span className="text-[17px] font-medium tracking-[-0.02em]">readyday</span>}
    </span>
  )
}

export const SEVERITY: Record<Severity, { label: string; icon: LucideIcon; text: string; bg: string; dot: string }> = {
  critical: { label: 'Critical', icon: AlertOctagon, text: 'text-critical', bg: 'bg-critical-soft', dot: 'bg-critical' },
  important: { label: 'Important', icon: AlertTriangle, text: 'text-important', bg: 'bg-important-soft', dot: 'bg-important' },
  info: { label: 'Info', icon: Info, text: 'text-info', bg: 'bg-info-soft', dot: 'bg-info' },
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const s = SEVERITY[severity]
  const Icon = s.icon
  return (
    <Badge variant={severity} className={className}>
      <Icon />
      {s.label}
    </Badge>
  )
}

export function SeverityIcon({ severity, className }: { severity: Severity; className?: string }) {
  const s = SEVERITY[severity]
  const Icon = s.icon
  return (
    <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-full', s.bg, s.text, className)} aria-label={s.label}>
      <Icon className="size-4" />
    </span>
  )
}

export type Tri = 'at-risk' | 'needs-attention' | 'on-track'

export function TriState({ value, label }: { value: Tri; label?: string }) {
  const map = {
    'at-risk': { text: 'At risk', icon: AlertOctagon, variant: 'critical' as const },
    'needs-attention': { text: 'Needs attention', icon: AlertTriangle, variant: 'important' as const },
    'on-track': { text: 'On track', icon: CheckCircle2, variant: 'ok' as const },
  }[value]
  const Icon = map.icon
  return (
    <Badge variant={map.variant}>
      <Icon />
      {label ? `${label} · ` : ''}
      {map.text}
    </Badge>
  )
}

export function VendorStatusBadge({ status, filled }: { status: 'confirmed' | 'unconfirmed'; filled?: number }) {
  if (status === 'unconfirmed')
    return (
      <Badge variant="important">
        <CircleDot />
        Needs reply
      </Badge>
    )
  if (filled !== undefined && filled < 6)
    return (
      <Badge variant="info">
        <CircleDot />
        Confirmed · {filled}/6
      </Badge>
    )
  return (
    <Badge variant="ok">
      <CheckCircle2 />
      Ready
    </Badge>
  )
}

export function PageHeader({ title, eyebrow, children, className, intro }: { title: React.ReactNode; eyebrow?: React.ReactNode; children?: React.ReactNode; className?: string; intro?: IntroId }) {
  return (
    <>
      <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-3', className)}>
        <div className="min-w-0">
          {eyebrow && <div className="mb-1 text-[13px] text-muted-foreground">{eyebrow}</div>}
          <h1 className="flex items-center gap-3 font-display text-[34px] leading-[1.05] md:text-[40px]">
            {title}
            {intro && <IntroButton id={intro} className="font-sans" />}
          </h1>
        </div>
        {children && <div className="flex items-center gap-2">{children}</div>}
      </div>
      {intro && <FeatureIntro id={intro} />}
    </>
  )
}

export function SectionTitle({ children, count, action }: { children: React.ReactNode; count?: number; action?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2 px-1">
      <h2 className="text-[13px] font-medium tracking-wide text-muted-foreground uppercase">
        {children}
        {count !== undefined && <span className="ml-1.5 text-foreground tabular">{count}</span>}
      </h2>
      {action}
    </div>
  )
}

export function Empty({ icon: Icon = CheckCircle2, title, body, children }: { icon?: LucideIcon; title: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-ok-soft text-ok">
        <Icon className="size-5" />
      </span>
      <div className="font-medium">{title}</div>
      {body && <p className="max-w-sm text-sm text-muted-foreground">{body}</p>}
      {children}
    </div>
  )
}

/** Small couple monogram used as the event's visual identity. */
export function Monogram({ couple, className }: { couple: string; className?: string }) {
  const [a, b] = couple.split('&').map((s) => s.trim()[0])
  return (
    <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-full border bg-card font-display text-[17px] leading-none', className)}>
      {a}
      <span className="mx-px text-[11px] text-muted-foreground">&</span>
      {b}
    </span>
  )
}

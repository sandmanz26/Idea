import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlarmClock,
  AlarmClockOff,
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  CheckCheck,
  CloudRain,
  MessageCircle,
  MoreHorizontal,
  Phone,
  ScrollText,
  Send,
  ShieldCheck,
  Tags,
  Users,
  Wallet,
  Camera,
  type LucideIcon,
} from 'lucide-react'
import type { ActionKind, Blocker } from '@/data/blockers'
import { useActions } from '@/data/actions'
import { useAppState } from '@/data/store'
import { CATEGORY_LABEL, getEvent, getVendor, getVenue } from '@/data/selectors'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { idr } from '@/lib/format'
import { fmtDate, relDay } from '@/lib/date'
import { cn } from '@/lib/utils'

export const ACTION_META: Record<ActionKind, { label: string; icon: LucideIcon }> = {
  nudge: { label: 'Send reminder', icon: Send },
  'log-call': { label: 'Log call', icon: Phone },
  backup: { label: 'Find backup', icon: Users },
  'record-in': { label: 'Record payment', icon: ArrowDownLeft },
  'pay-out': { label: 'Mark paid', icon: ArrowUpRight },
  classify: { label: 'Classify', icon: Tags },
  'follow-up': { label: 'Follow up', icon: MessageCircle },
  'add-cost': { label: 'Add cost', icon: Calculator },
  headcount: { label: 'Confirm count', icon: Users },
  fallback: { label: 'Decide rain plan', icon: CloudRain },
  rules: { label: 'Review rules', icon: ScrollText },
  'verify-contact': { label: 'Verify contact', icon: Phone },
  'open-money': { label: 'Open cash view', icon: Wallet },
  resolve: { label: 'Resolve with proof', icon: CheckCheck },
}

const DIRECT: ActionKind[] = ['nudge', 'follow-up', 'open-money']

export function BlockerActions({ blocker, compact = false }: { blocker: Blocker; compact?: boolean }) {
  const [open, setOpen] = React.useState<ActionKind | null>(null)
  const actions = useActions()
  const navigate = useNavigate()

  const run = (k: ActionKind) => {
    if (!DIRECT.includes(k)) return setOpen(k)
    if (k === 'nudge' && blocker.refs.eventVendorId) actions.nudge(blocker.refs.eventVendorId)
    if (k === 'follow-up') {
      if (blocker.refs.changeOrderId) actions.followUp('change-order', blocker.refs.changeOrderId)
      else if (blocker.refs.receivableId) actions.followUp('receivable', blocker.refs.receivableId)
    }
    if (k === 'open-money') navigate('/money')
  }

  const primary = ACTION_META[blocker.primary]
  const PIcon = primary.icon
  const more: ActionKind[] = [...(blocker.secondary ?? [])]

  return (
    <>
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant={blocker.severity === 'critical' ? 'default' : 'outline'} onClick={() => run(blocker.primary)} className={cn(compact && 'h-8')}>
          <PIcon />
          {primary.label}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="ghost" aria-label="More actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {more.map((k) => {
              const M = ACTION_META[k]
              return (
                <DropdownMenuItem key={k} onSelect={() => run(k)}>
                  <M.icon />
                  {M.label}
                </DropdownMenuItem>
              )
            })}
            {more.length > 0 && <DropdownMenuSeparator />}
            <DropdownMenuItem onSelect={() => setOpen('resolve')}>
              <CheckCheck />
              Resolve with proof
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {blocker.severity === 'critical' ? (
              <DropdownMenuItem disabled>
                <AlarmClockOff />
                <span className="flex flex-col">
                  Snooze
                  <span className="text-[11px] text-muted-foreground">Critical items can't be snoozed</span>
                </span>
              </DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuItem onSelect={() => actions.snooze(blocker.key, 1, blocker.title)}>
                  <AlarmClock />
                  Snooze until tomorrow
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => actions.snooze(blocker.key, 3, blocker.title)}>
                  <AlarmClock />
                  Snooze 3 days
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ActionDialog blocker={blocker} kind={open} onClose={() => setOpen(null)} />
    </>
  )
}

function ActionDialog({ blocker, kind, onClose }: { blocker: Blocker; kind: ActionKind | null; onClose: () => void }) {
  return (
    <Dialog open={!!kind} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>{kind && <DialogBody blocker={blocker} kind={kind} onDone={onClose} />}</DialogContent>
    </Dialog>
  )
}

function DialogBody({ blocker, kind, onDone }: { blocker: Blocker; kind: ActionKind; onDone: () => void }) {
  const s = useAppState()
  const a = useActions()
  const event = blocker.eventId ? getEvent(s, blocker.eventId) : undefined
  const venue = event ? getVenue(s, event.venueId) : undefined
  const [text, setText] = React.useState('')
  const [choice, setChoice] = React.useState('')
  const [num, setNum] = React.useState('')
  const [checked, setChecked] = React.useState<string[]>([])

  const header = (title: string, desc?: React.ReactNode) => (
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{desc ?? blocker.title}</DialogDescription>
    </DialogHeader>
  )

  const footer = (label: string, onClick: () => void, disabled = false) => (
    <DialogFooter>
      <Button variant="ghost" onClick={onDone}>
        Cancel
      </Button>
      <Button
        disabled={disabled}
        onClick={() => {
          onClick()
          onDone()
        }}
      >
        {label}
      </Button>
    </DialogFooter>
  )

  switch (kind) {
    case 'log-call': {
      const ev = s.eventVendors.find((x) => x.id === blocker.refs.eventVendorId)!
      const v = getVendor(s, ev.vendorId)!
      return (
        <>
          {header('Log a phone call', `${v.name} · ${v.contactName}`)}
          <a href={`tel:${v.phone}`} className="flex items-center justify-between rounded-xl border bg-muted/50 px-4 py-3">
            <span className="font-mono text-sm">{v.phone}</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium">
              <Phone className="size-4" /> Call
            </span>
          </a>
          <RadioGroup value={choice} onValueChange={setChoice}>
            <OptionRow value="confirmed" label="They confirmed" hint="Marks vendor confirmed. They still get the readiness link." />
            <OptionRow value="no-answer" label="No answer" hint="Logged. You'll see a backup suggestion." />
          </RadioGroup>
          <div className="grid gap-2">
            <Label htmlFor="note">Note (optional)</Label>
            <Input id="note" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. arriving 06:00, 2 trucks" />
          </div>
          {footer('Save call', () => a.logCall(ev.id, choice as 'confirmed' | 'no-answer', text), !choice)}
        </>
      )
    }
    case 'backup': {
      const ev = s.eventVendors.find((x) => x.id === blocker.refs.eventVendorId)!
      const v = getVendor(s, ev.vendorId)!
      const pool = s.vendors
        .filter((x) => x.category === v.category && x.id !== v.id)
        .sort((x, y) => Number(!!y.isBackup) - Number(!!x.isBackup) || y.eventsTogether - x.eventsTogether)
      return (
        <>
          {header('Backup options', `${CATEGORY_LABEL[v.category].en} · replacing ${v.name}`)}
          <RadioGroup value={choice} onValueChange={setChoice}>
            {pool.map((p) => (
              <OptionRow
                key={p.id}
                value={p.id}
                label={p.name}
                hint={`${p.eventsTogether} events together${p.lastWorked ? ` · last ${fmtDate(p.lastWorked)}` : ''}`}
                badge={p.isBackup ? 'Backup pool' : undefined}
              />
            ))}
            {pool.length === 0 && <p className="text-sm text-muted-foreground">No other {CATEGORY_LABEL[v.category].en.toLowerCase()} vendors yet.</p>}
          </RadioGroup>
          <p className="text-xs text-muted-foreground">Sends the backup an invite link. Unpaid obligations move to them.</p>
          {footer('Send invite', () => a.swapBackup(ev.id, choice), !choice)}
        </>
      )
    }
    case 'record-in': {
      const r = s.receivables.find((x) => x.id === blocker.refs.receivableId)!
      return (
        <>
          {header('Record client payment', `${event?.couple} · ${r.label}`)}
          <AmountBox amount={r.amount} sub={`Due ${fmtDate(r.dueDate)}`} />
          <ProofPicker value={choice} onChange={setChoice} options={['Bank transfer', 'QRIS', 'Cash']} />
          <p className="text-xs text-muted-foreground">Tracking only. ReadyDay never moves money.</p>
          {footer('Mark received', () => a.recordIn(r.id, choice || 'Bank transfer'))}
        </>
      )
    }
    case 'pay-out': {
      const list = s.obligations.filter((o) => blocker.refs.obligationIds?.includes(o.id) && !o.paidDate)
      const sel = checked.length ? checked : []
      const total = list.filter((o) => sel.includes(o.id)).reduce((x, o) => x + o.amount, 0)
      return (
        <>
          {header('Record vendor payments', 'Tick what you have paid. Proof is attached to each line.')}
          <div className="divide-y rounded-xl border">
            {list.map((o) => (
              <label key={o.id} className="flex cursor-pointer items-center gap-3 px-3 py-3">
                <Checkbox checked={sel.includes(o.id)} onCheckedChange={(v) => setChecked((c) => (v ? [...c, o.id] : c.filter((x) => x !== o.id)))} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{o.payee}</div>
                  <div className="text-xs text-muted-foreground">
                    {o.label} · due {relDay(o.dueDate)}
                  </div>
                </div>
                <div className="text-sm tabular">{idr(o.amount, { compact: true })}</div>
              </label>
            ))}
          </div>
          <ProofPicker value={choice} onChange={setChoice} options={['Bank transfer', 'Cash', 'Photo of receipt']} />
          {footer(total ? `Mark paid · ${idr(total, { compact: true })}` : 'Mark paid', () => a.payOut(sel, choice || 'Bank transfer'), !sel.length)}
        </>
      )
    }
    case 'classify': {
      const q = s.requests.find((x) => x.id === blocker.refs.requestId)!
      const val = choice || q.aiSuggestion.classification
      const price = num || String(q.aiSuggestion.price ?? '')
      return (
        <>
          {header('Is this in the package?', `${q.from} · via ${q.source}`)}
          <blockquote className="rounded-xl bg-muted/60 px-4 py-3 text-sm italic">“{q.text}”</blockquote>
          <div className="rounded-xl border border-dashed px-3 py-2.5 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Suggestion:</span> {q.aiSuggestion.reason}
          </div>
          <RadioGroup value={val} onValueChange={setChoice}>
            <OptionRow value="included" label="Included" hint="Already in the package. No charge." />
            <OptionRow value="excluded" label="Extra" hint="Send a priced change order for approval." />
            <OptionRow value="ambiguous" label="Unclear" hint="Discuss with the client first." />
          </RadioGroup>
          {val === 'excluded' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 grid gap-2">
                <Label>Change order title</Label>
                <Input value={text || q.text.slice(0, 48)} onChange={(e) => setText(e.target.value)} />
              </div>
              <div className="col-span-2 grid gap-2">
                <Label>Price to client (Rp)</Label>
                <Input inputMode="numeric" value={price} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} />
              </div>
            </div>
          )}
          {footer(val === 'excluded' ? 'Send change order' : 'Save', () => a.classify(q.id, val as 'included', val === 'excluded' ? Number(price) : undefined, text || undefined), val === 'excluded' && !Number(price))}
        </>
      )
    }
    case 'add-cost': {
      const c = s.changeOrders.find((x) => x.id === blocker.refs.changeOrderId)!
      const cost = Number(num)
      return (
        <>
          {header('What does this extra cost you?', c.title)}
          <div className="grid gap-2">
            <Label>Your cost (Rp)</Label>
            <Input autoFocus inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 3500000" />
          </div>
          <div className="flex justify-between rounded-xl bg-muted/60 px-4 py-3 text-sm">
            <span className="text-muted-foreground">Client pays {idr(c.price, { compact: true })}</span>
            <span className={cn('tabular', cost > c.price && 'text-critical')}>Margin {cost ? idr(c.price - cost, { compact: true }) : '—'}</span>
          </div>
          {footer('Save cost', () => a.addCost(c.id, cost), !cost)}
        </>
      )
    }
    case 'headcount': {
      return (
        <>
          {header('Confirm final guest count', `${event?.couple} · estimate ${event?.guestEstimate} pax`)}
          <div className="grid gap-2">
            <Label>Final count from client</Label>
            <Input autoFocus inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} placeholder={String(event?.guestEstimate)} />
          </div>
          <ProofPicker value={choice} onChange={setChoice} options={['Client WhatsApp', 'Signed form', 'Phone call']} />
          {footer('Confirm', () => a.patchEvent(event!.id, { headcountConfirmed: true, guestEstimate: Number(num) || event!.guestEstimate }, `Final count confirmed: ${Number(num) || event!.guestEstimate} pax`))}
        </>
      )
    }
    case 'fallback': {
      return (
        <>
          {header('Decide the rain plan', `${venue?.name} · outdoor`)}
          <RadioGroup value={choice} onValueChange={setChoice}>
            <OptionRow value="Full clear-top tent over lawn" label="Full tent over the lawn" hint="Ask Tenda Prima for a quote" />
            <OptionRow value="Move reception into indoor hall" label="Move into the indoor hall" hint="Check hall capacity and decor fit" />
            <OptionRow value="Partial tent + umbrellas for walkways" label="Partial tent + umbrellas" hint="Lowest cost; some guests outdoors" />
          </RadioGroup>
          <div className="grid gap-2">
            <Label>Decision trigger (optional)</Label>
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. BMKG rain > 60% at H-2 12:00" />
          </div>
          {footer('Log decision', () => a.patchEvent(event!.id, { weatherFallback: choice + (text ? ` · trigger: ${text}` : '') }, 'Rain plan decided'), !choice)}
        </>
      )
    }
    case 'rules': {
      const all = venue?.rules ?? []
      const done = all.every((r) => checked.includes(r))
      return (
        <>
          {header('Review venue rules', `${venue?.name} · tick each one your team has seen`)}
          <div className="divide-y rounded-xl border">
            {all.map((r) => (
              <label key={r} className="flex cursor-pointer items-start gap-3 px-3 py-3 text-sm">
                <Checkbox className="mt-0.5" checked={checked.includes(r)} onCheckedChange={(v) => setChecked((c) => (v ? [...c, r] : c.filter((x) => x !== r)))} />
                {r}
              </label>
            ))}
          </div>
          {footer('Acknowledge rules', () => a.patchEvent(event!.id, { venueRulesReviewed: true }, `${venue?.name} rules reviewed`), !done)}
        </>
      )
    }
    case 'verify-contact': {
      return (
        <>
          {header('Verify the load-in contact', 'Call once to make sure the number works on the day.')}
          <a href={`tel:${venue?.contact.phone}`} className="flex items-center justify-between rounded-xl border bg-muted/50 px-4 py-3">
            <div>
              <div className="text-sm font-medium">{venue?.contact.name}</div>
              <div className="font-mono text-xs text-muted-foreground">{venue?.contact.phone}</div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium">
              <Phone className="size-4" /> Call
            </span>
          </a>
          {footer('They picked up', () => a.patchEvent(event!.id, { loadInContactVerified: true }, 'Load-in contact verified'))}
        </>
      )
    }
    case 'resolve':
    default: {
      return (
        <>
          {header('Resolve with proof', blocker.title)}
          <div className="rounded-xl bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Proof expected:</span> {blocker.proof}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="proof">What happened?</Label>
            <Textarea id="proof" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Called Mbak Ochi, confirmed 06:00 arrival, photo of invoice attached" />
          </div>
          <Button variant="outline" size="sm" className="w-fit" type="button" onClick={() => setText((t) => (t ? t : 'Photo attached'))}>
            <Camera /> Add photo or message
          </Button>
          {footer('Mark resolved', () => a.resolve(blocker.key, text, blocker.eventId, blocker.title), text.trim().length < 3)}
        </>
      )
    }
  }
}

function OptionRow({ value, label, hint, badge }: { value: string; label: string; hint?: string; badge?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 has-[[data-state=checked]]:border-foreground has-[[data-state=checked]]:bg-accent/60">
      <RadioGroupItem value={value} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm font-medium">
          {label}
          {badge && <Badge variant="brand">{badge}</Badge>}
        </div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
    </label>
  )
}

function ProofPicker({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="grid gap-2">
      <Label className="flex items-center gap-1.5">
        <ShieldCheck className="size-3.5 text-muted-foreground" /> Proof
      </Label>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            className={cn('h-8 rounded-full border px-3 text-[13px] transition-colors', (value || options[0]) === o ? 'border-foreground bg-foreground text-background' : 'hover:bg-accent')}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}

function AmountBox({ amount, sub }: { amount: number; sub?: string }) {
  return (
    <div className="rounded-xl bg-muted/60 px-4 py-4">
      <div className="font-display text-3xl tabular">{idr(amount)}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  )
}

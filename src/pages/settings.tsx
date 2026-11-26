import * as React from 'react'
import { Check, Download, HelpCircle, Minus, RotateCcw, ShieldCheck } from 'lucide-react'
import { resetIntros } from '@/components/feature-intro'
import { toast } from 'sonner'
import { useAppState, useMe, useStore } from '@/data/store'
import { useActions } from '@/data/actions'
import { messageUsage } from '@/data/selectors'
import { PageHeader } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const TEMPLATES = [
  { id: 'vendor_invite', name: 'Vendor invite', id_: 'Halo {nama}, ini detail acara {pasangan} tgl {tanggal}. Mohon isi kartu kesiapan (1 menit): {link}', en: 'Hi {name}, here are the details for {couple} on {date}. Please fill the readiness card (1 min): {link}' },
  { id: 'reminder_h7', name: 'Reminder · H-7', id_: 'Halo {nama}, acara {pasangan} tinggal 7 hari. Masih ada {n} detail yang kosong: {link}', en: 'Hi {name}, {couple} is in 7 days. {n} details still missing: {link}' },
  { id: 'change_order', name: 'Change order to client', id_: 'Halo Kak {nama}, berikut rincian tambahan "{judul}" sebesar {harga}. Mohon persetujuannya di sini: {link}', en: 'Hi {name}, here is the extra "{title}" at {price}. Please approve here: {link}' },
  { id: 'payment_reminder', name: 'Payment reminder (client)', id_: 'Halo Kak {nama}, sekadar mengingatkan {termin} sebesar {jumlah} jatuh tempo {tanggal}. Terima kasih 🙏', en: 'Hi {name}, a gentle reminder that {instalment} of {amount} is due {date}. Thank you 🙏' },
]

const PERMS: [string, boolean | 'assigned' | 'limited', boolean | 'assigned' | 'limited', boolean, boolean][] = [
  ['See all events', true, 'assigned', false, false],
  ['See margins & cash', true, false, false, false],
  ['Edit obligations', true, 'limited', false, false],
  ['Confirm AI suggestions', true, true, false, false],
  ['See own task & payment status', true, true, true, false],
  ['Approve change orders', true, true, false, true],
  ['See milestone page', true, true, false, true],
]

export function SettingsPage() {
  const s = useAppState()
  const me = useMe()
  const a = useActions()
  const { reset } = useStore()
  const usage = messageUsage(s)
  const [tpl, setTpl] = React.useState<'id' | 'en'>('id')

  const exportData = () => {
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'readyday-export.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-10">
      <PageHeader intro="settings" title="Settings" eyebrow={s.org.name} />

      <Group title="Team & roles" desc="Vendors, crew and clients never need an account — they use links.">
        <div className="divide-y rounded-xl border bg-card">
          {s.users.map((u) => (
            <div key={u.id} className="flex items-center gap-3 px-4 py-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-[11px] font-medium">{u.initials}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">
                  {u.name} {u.id === me.id && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
                </div>
                <div className="text-xs text-muted-foreground">{u.phone}</div>
              </div>
              <Badge variant={u.role === 'owner' ? 'default' : 'secondary'}>{u.role === 'owner' ? 'Owner' : 'Project lead'}</Badge>
            </div>
          ))}
        </div>
        <div className="mt-3 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="px-4 py-2.5 text-left font-normal">Capability</th>
                {['Owner', 'Project lead', 'Vendor / crew link', 'Client link'].map((h) => (
                  <th key={h} className="px-2 py-2.5 text-center font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {PERMS.map(([cap, ...vals]) => (
                <tr key={cap}>
                  <td className="px-4 py-2.5">{cap}</td>
                  {vals.map((v, i) => (
                    <td key={i} className="px-2 py-2.5 text-center">
                      {v === true ? <Check className="mx-auto size-4 text-ok" /> : v === false ? <Minus className="mx-auto size-4 text-muted-foreground/50" /> : <span className="text-xs text-muted-foreground capitalize">{v}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Group>

      <Group title="Notifications" desc="One daily digest plus critical-only push. Nothing else.">
        <div className="divide-y rounded-xl border bg-card">
          <Line label="Daily digest" hint="Summary of what's open, sent to every lead">
            <Input type="time" value={s.settings.digestTime} onChange={(e) => a.setSettings({ digestTime: e.target.value })} className="w-28" />
          </Line>
          <Line label="Critical push" hint="Only when an event is at risk">
            <Switch checked={s.settings.criticalPush} onCheckedChange={(v) => a.setSettings({ criticalPush: v })} />
          </Line>
          <Line label="Quiet hours" hint="No vendor reminders go out in this window">
            <span className="text-sm tabular">
              {s.org.quietHours.from} – {s.org.quietHours.to}
            </span>
          </Line>
        </div>
      </Group>

      <Group title="Messaging" desc="Invite by message, interact on the page. Replies happen on the link, not in chat.">
        <div className="rounded-xl border bg-card p-4">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-sm font-medium">This month</span>
            <span className="text-sm tabular">
              {usage.sent} / {usage.included.toLocaleString('en')} included
            </span>
          </div>
          <Progress value={(usage.sent / usage.included) * 100} indicatorClassName={cn(usage.sent > usage.included * 0.8 ? 'bg-important' : 'bg-brand')} />
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>≈ US$ {usage.cost.toFixed(2)} pass-through cost</span>
            <span>WhatsApp · SMS · email fallback</span>
          </div>
        </div>
        <div className="mt-3 rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <span className="text-sm font-medium">Pre-approved templates</span>
            <div className="flex rounded-full border p-0.5 text-xs">
              {(['id', 'en'] as const).map((l) => (
                <button key={l} onClick={() => setTpl(l)} className={cn('h-6 rounded-full px-2.5 uppercase', tpl === l && 'bg-foreground text-background')}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y">
            {TEMPLATES.map((t) => (
              <div key={t.id} className="px-4 py-3">
                <div className="mb-1 flex items-center gap-2 text-sm">
                  {t.name} <Badge variant="ok">Approved</Badge>
                </div>
                <p className="font-mono text-[12px] leading-relaxed text-muted-foreground">{tpl === 'id' ? t.id_ : t.en}</p>
              </div>
            ))}
          </div>
        </div>
      </Group>

      <Group title="Data & privacy" desc="Private to your business. Built for Indonesia's PDP Law (UU 27/2022) and GR 33/2026, effective 16 Jan 2027.">
        <div className="divide-y rounded-xl border bg-card">
          <Line label="Retention" hint="Event data is deleted this long after the event">
            <Select value={String(s.org.retentionMonths)} onValueChange={(v) => a.setOrg({ retentionMonths: Number(v) })}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[6, 12, 24, 36].map((m) => (
                  <SelectItem key={m} value={String(m)}>
                    {m} months
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Line>
          <Line label="Guest lists" hint="Not collected in V1 — minimum data by design">
            <Badge variant="outline">Off</Badge>
          </Line>
          <Line label="Data-processing agreement" hint="You are the controller; ReadyDay is the processor">
            <Badge variant="ok">
              <ShieldCheck /> Signed
            </Badge>
          </Line>
          <Line label="Export everything" hint="JSON of all events, vendors and money records">
            <Button size="sm" variant="outline" onClick={exportData}>
              <Download /> Export
            </Button>
          </Line>
        </div>
      </Group>

      <Group title="Appearance">
        <div className="divide-y rounded-xl border bg-card">
          <Line label="Guide language" hint="Language of the feature tips">
            <div className="flex rounded-full border p-0.5 text-xs">
              {(['id', 'en'] as const).map((l) => (
                <button key={l} onClick={() => a.setSettings({ lang: l })} className={cn('h-7 rounded-full px-3 uppercase', s.settings.lang === l && 'bg-foreground text-background')}>
                  {l}
                </button>
              ))}
            </div>
          </Line>
          <Line label="Theme" hint="Dark mode helps in dim venues">
            <div className="flex rounded-full border p-0.5 text-xs">
              {(['light', 'dark', 'system'] as const).map((t) => (
                <button key={t} onClick={() => a.setSettings({ theme: t })} className={cn('h-7 rounded-full px-3 capitalize', s.settings.theme === t && 'bg-foreground text-background')}>
                  {t}
                </button>
              ))}
            </div>
          </Line>
        </div>
      </Group>

      <Group title="Demo">
        <div className="rounded-xl border border-dashed p-4">
          <p className="mb-3 text-sm text-muted-foreground">This is a front-end prototype with mock data stored in your browser. Dates are relative to today, so the week always looks busy.</p>
          <Button
            variant="outline"
            onClick={() => {
              reset()
              toast.success('Demo data reset')
            }}
          >
            <RotateCcw /> Reset demo data
          </Button>
          <Button
            variant="ghost"
            className="ml-2"
            onClick={() => {
              resetIntros()
              toast.success(s.settings.lang === 'id' ? 'Panduan fitur akan muncul lagi' : 'Feature tips will show again')
            }}
          >
            <HelpCircle /> {s.settings.lang === 'id' ? 'Tampilkan semua panduan lagi' : 'Show all tips again'}
          </Button>
        </div>
      </Group>
    </div>
  )
}

function Group({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 md:grid-cols-[220px_1fr]">
      <div>
        <h2 className="text-sm font-medium">{title}</h2>
        {desc && <p className="mt-1 text-[13px] text-muted-foreground text-pretty">{desc}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

function Line({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm">{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

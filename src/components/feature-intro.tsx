import * as React from 'react'
import {
  CalendarDays,
  CircleDot,
  ClipboardList,
  HelpCircle,
  Inbox,
  LayoutList,
  Link2,
  Heart,
  Plus,
  Settings,
  Store,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useAppState } from '@/data/store'
import { useActions } from '@/data/actions'
import type { Lang } from '@/data/types'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/*
 * First-visit feature callouts. Each feature explains itself once: what it is,
 * and how to use it in three steps. Dismissed state is a per-viewer
 * convenience, so it lives in localStorage (and degrades to "always show"
 * when storage is unavailable). A "?" button brings a callout back.
 */

export type IntroId =
  | 'today'
  | 'calendar'
  | 'events'
  | 'event'
  | 'new-event'
  | 'inbox'
  | 'money'
  | 'vendors'
  | 'settings'
  | 'vendor-link'
  | 'client-page'

type Copy = { title: string; what: string; steps: string[] }
type Intro = { icon: LucideIcon; label: { id: string; en: string }; id: Copy; en: Copy }

const INTROS: Record<IntroId, Intro> = {
  today: {
    icon: CircleDot,
    label: { id: 'Minggu ini', en: 'This week' },
    id: {
      title: 'Semua yang masih terbuka, di satu daftar',
      what: 'Halaman ini menggantikan scroll belasan grup WhatsApp. Sistem memeriksa setiap acara dan menampilkan hal yang bisa bermasalah: vendor belum konfirmasi, pembayaran telat, permintaan klien belum ditagih, atau tanggal penting terlewat.',
      steps: [
        'Mulai dari “Needs you today”. Urutannya: Critical dulu, lalu yang tenggatnya paling dekat.',
        'Tekan tombol utama di tiap baris (mis. Send reminder, Log call). Tombol ⋯ berisi aksi lain dan “Resolve with proof”.',
        'Item hilang sendiri begitu datanya beres — setiap aksi bisa di-Undo dari notifikasi. Item non-critical bisa di-Snooze lewat ⋯. Ganti tampilan “Priority / By event”, atau tekan ⌘K untuk mencari.',
      ],
    },
    en: {
      title: 'Everything still open, in one list',
      what: 'This page replaces scrolling a dozen WhatsApp groups. It checks every event and surfaces what could go wrong: vendors not confirmed, late payments, unbilled client requests, missed key dates.',
      steps: [
        'Start with “Needs you today”. Critical items come first, then the nearest due date.',
        'Tap the main button on each row (e.g. Send reminder, Log call). The ⋯ menu has other actions and “Resolve with proof”.',
        'Items disappear on their own once the underlying fact is fixed — every action can be undone from the toast. Snooze non-critical items from ⋯. Switch “Priority / By event”, or press ⌘K to search.',
      ],
    },
  },
  calendar: {
    icon: CalendarDays,
    label: { id: 'Kalender', en: 'Calendar' },
    id: {
      title: 'Lihat bentrokan sebelum terjadi',
      what: 'Kalender menampilkan hari acara (blok hitam) dan hari setup/loading (garis putus-putus) untuk semua pernikahan. Tanda ⚠ berarti lebih dari satu acara di hari yang sama.',
      steps: [
        'Geser bulan dengan tombol panah; “Today” kembali ke bulan ini.',
        'Cek bagian “Collisions” untuk hari yang perlu pembagian kru dan stok dekor.',
        'Ketuk nama pasangan untuk membuka halaman acaranya.',
      ],
    },
    en: {
      title: 'See collisions before they happen',
      what: 'The calendar shows event days (solid) and setup/load-in days (dashed) for every wedding. A ⚠ marks a day with more than one event.',
      steps: [
        'Move between months with the arrows; “Today” jumps back.',
        'Check “Collisions” for days that need a crew and stock split.',
        'Tap a couple’s name to open their event.',
      ],
    },
  },
  events: {
    icon: LayoutList,
    label: { id: 'Acara', en: 'Events' },
    id: {
      title: 'Semua acara, dikelompokkan menurut jarak hari',
      what: 'Daftar acara dari yang paling dekat. Setiap baris menunjukkan H-berapa, berapa vendor yang sudah siap, dan jumlah item Critical/Important.',
      steps: [
        'Fokus ke grup “Next 14 days” — di sinilah masalah paling mahal.',
        'Ketuk acara untuk melihat detail vendor, uang, scope, dan timeline.',
        'Tekan “New event” untuk menambah acara baru dari template atau kontrak.',
      ],
    },
    en: {
      title: 'Every event, grouped by how close it is',
      what: 'Events from nearest to furthest. Each row shows the H-day, how many vendors are ready, and the count of Critical/Important items.',
      steps: [
        'Focus on “Next 14 days” — that is where problems cost the most.',
        'Tap an event to see vendors, money, scope and timeline.',
        'Use “New event” to add one from a template or a contract.',
      ],
    },
  },
  event: {
    icon: Heart,
    label: { id: 'Halaman acara', en: 'Event page' },
    id: {
      title: 'Satu acara, empat area',
      what: 'Status Vendors, Money, Scope, dan Timeline ditampilkan sebagai On track / Needs attention / At risk — bukan skor, supaya penyebabnya selalu jelas.',
      steps: [
        'Ketuk kotak area atau tab untuk melihat isinya. Tab Blockers berisi semua item terbuka acara ini.',
        'Di tab Vendors, salin link vendor (ikon 🔗) dan kirim lewat WhatsApp. Vendor mengisi kartu kesiapan tanpa akun.',
        '“Copy client page link” memberi klien halaman milestone yang tenang — tanpa data internal atau margin.',
      ],
    },
    en: {
      title: 'One event, four areas',
      what: 'Vendors, Money, Scope and Timeline each show On track / Needs attention / At risk — no score, so the cause is always visible.',
      steps: [
        'Tap an area card or tab to drill in. The Blockers tab lists everything open for this event.',
        'In Vendors, copy a vendor’s link (🔗) and send it on WhatsApp. They fill the readiness card without an account.',
        '“Copy client page link” gives the couple a calm milestone page — no internal flags or margins.',
      ],
    },
  },
  'new-event': {
    icon: Plus,
    label: { id: 'Acara baru', en: 'New event' },
    id: {
      title: 'Acara pertama dalam kurang dari 5 menit',
      what: 'Ada tiga cara mulai: dari template adat, tempel teks kontrak/chat (sistem membaca tanggal, venue, jumlah tamu, dan nilai kontrak), atau salin acara lama.',
      steps: [
        'Pilih cara mulai di atas. Untuk mencoba, tekan “Paste contract or chat” → “Use sample contract” → “Extract details”.',
        'Periksa isian bertanda “from contract” — AI hanya menyarankan, Anda yang memastikan.',
        'Centang kategori vendor yang dibutuhkan, lalu “Create event”. Undangan link dikirim ke tiap vendor.',
      ],
    },
    en: {
      title: 'First event in under 5 minutes',
      what: 'Three ways to start: a ceremony template, pasting the contract or chat (we read dates, venue, guests and contract value), or cloning a past event.',
      steps: [
        'Pick how to start above. To try it: “Paste contract or chat” → “Use sample contract” → “Extract details”.',
        'Check fields tagged “from contract” — AI suggests, you confirm.',
        'Tick the vendor categories you need, then “Create event”. Each vendor gets an invite link.',
      ],
    },
  },
  inbox: {
    icon: Inbox,
    label: { id: 'Inbox', en: 'Inbox' },
    id: {
      title: 'Teruskan pesan, sistem mengisi datanya',
      what: 'Forward pesan WhatsApp, foto bukti transfer, atau nota ke nomor ReadyDay. Sistem mengusulkan update (detail vendor, pembayaran, permintaan klien). Tidak ada yang berubah sebelum Anda setujui.',
      steps: [
        'Bagian kuning di pesan asli menunjukkan dari mana tiap nilai diambil.',
        'Tekan Accept jika benar, Edit untuk membetulkan, atau Dismiss. Perhatikan label “Low confidence”.',
        '“Report wrong” membantu AI belajar. Coba juga kotak “Try it” untuk menempel pesan sendiri.',
      ],
    },
    en: {
      title: 'Forward a message, we fill in the data',
      what: 'Forward WhatsApp messages, transfer receipts or invoices to your ReadyDay number. We propose an update (vendor details, payment, client request). Nothing changes until you accept.',
      steps: [
        'Highlights in the original message show where each value came from.',
        'Accept if right, Edit to correct, or Dismiss. Watch for “Low confidence”.',
        '“Report wrong” helps the AI learn. Try the “Try it” box with your own message.',
      ],
    },
  },
  money: {
    icon: Wallet,
    label: { id: 'Uang', en: 'Money' },
    id: {
      title: 'Jangan sampai DP klien berikutnya membayar tagihan hari ini',
      what: 'Hanya untuk Owner. Halaman ini memisahkan kas bebas dari DP milik acara yang masih jauh (> 60 hari), lalu memproyeksikan saldo 90 hari ke depan. ReadyDay hanya mencatat — tidak pernah memegang atau memindahkan uang.',
      steps: [
        'Perbarui “Cash on hand” dengan saldo bank Anda.',
        'Di grafik, garis putus-putus oranye = DP yang Anda pegang untuk acara nanti. Jika saldo turun di bawahnya, Anda sedang memakai uang klien lain.',
        'Tandai pembayaran keluar/masuk di daftar bawah. “Shortfall check” menunjukkan 3 skenario: klien bayar tepat waktu, tunggakan tetap, atau tidak ada yang bayar.',
      ],
    },
    en: {
      title: 'Don’t let the next client’s deposit pay today’s bills',
      what: 'Owner only. Separates free cash from deposits that belong to events more than 60 days away, then projects your balance 90 days ahead. ReadyDay only tracks — it never holds or moves money.',
      steps: [
        'Update “Cash on hand” with your bank balance.',
        'On the chart, the dashed orange line is deposits held for later events. Below it, you are spending other clients’ money.',
        'Mark payments in or out in the lists below. “Shortfall check” shows three cases: clients pay on time, overdue stays unpaid, nobody pays.',
      ],
    },
  },
  vendors: {
    icon: Store,
    label: { id: 'Vendor', en: 'Vendors' },
    id: {
      title: 'Jaringan vendor dan cadangan Anda',
      what: 'Semua vendor yang pernah bekerja dengan tim Anda, termasuk “Backup pool” — vendor cadangan yang disarankan otomatis saat vendor utama tidak membalas.',
      steps: [
        'Cari atau filter per kategori.',
        'Ketuk vendor untuk melihat kontak, acara mendatang, dan status kesiapannya.',
        'Telepon atau buka WhatsApp langsung dari kartu vendor.',
      ],
    },
    en: {
      title: 'Your vendor network and backups',
      what: 'Every vendor your team works with, including the “Backup pool” — backups suggested automatically when a main vendor goes silent.',
      steps: [
        'Search or filter by category.',
        'Tap a vendor to see contacts, upcoming events and readiness.',
        'Call or open WhatsApp straight from the vendor card.',
      ],
    },
  },
  settings: {
    icon: Settings,
    label: { id: 'Pengaturan', en: 'Settings' },
    id: {
      title: 'Tim, notifikasi, pesan, dan privasi',
      what: 'Atur siapa melihat apa, kapan digest harian dikirim, kuota pesan WhatsApp, template pesan, serta masa simpan data sesuai UU PDP.',
      steps: [
        'Lihat tabel izin: Project lead tidak melihat margin; vendor dan klien hanya melihat link mereka.',
        'Atur jam digest dan push khusus Critical agar notifikasi tidak berlebihan.',
        'Di bagian Demo, Anda bisa mengembalikan data contoh atau menampilkan semua panduan lagi.',
      ],
    },
    en: {
      title: 'Team, notifications, messaging and privacy',
      what: 'Control who sees what, when the daily digest goes out, your WhatsApp allowance, message templates, and data retention under the PDP law.',
      steps: [
        'Check the permission table: project leads don’t see margins; vendors and clients only see their link.',
        'Set the digest time and critical-only push to keep notifications quiet.',
        'Under Demo you can reset sample data or show all tips again.',
      ],
    },
  },
  'vendor-link': {
    icon: Link2,
    label: { id: 'Link vendor', en: 'Vendor link' },
    id: {
      title: 'Semua yang Anda perlu untuk hari H',
      what: 'Halaman ini dibuat khusus untuk Anda oleh tim WO. Tidak perlu akun atau aplikasi.',
      steps: [
        'Cek lokasi, jam loading, dan aturan venue di bagian atas.',
        'Isi kartu kesiapan (6 isian, ±1 menit) lalu tekan “Kirim & konfirmasi”.',
        'Pantau status pembayaran Anda di sini. Di hari H, ketuk “Dalam perjalanan” dan “Sudah tiba”.',
      ],
    },
    en: {
      title: 'Everything you need for the day',
      what: 'This page was made for you by the WO team. No account or app needed.',
      steps: [
        'Check the location, load-in time and venue rules at the top.',
        'Fill the readiness card (6 fields, about a minute) and tap “Send & confirm”.',
        'Track your payment status here. On the day, tap “On the way” and “Arrived”.',
      ],
    },
  },
  'client-page': {
    icon: ClipboardList,
    label: { id: 'Halaman klien', en: 'Client page' },
    id: {
      title: 'Pantau persiapan pernikahan Anda',
      what: 'Halaman pribadi dari WO Anda untuk melihat perkembangan persiapan tanpa perlu bertanya di chat.',
      steps: [
        'Lihat milestone yang sudah selesai di “Perjalanan persiapan”.',
        'Jika ada tambahan di luar paket, setujui atau tolak di bagian “Menunggu persetujuan Anda”.',
        'Cek jadwal pembayaran dan tanggal jatuh temponya di bagian bawah.',
      ],
    },
    en: {
      title: 'Follow your wedding preparations',
      what: 'A private page from your WO to see how planning is going without asking in chat.',
      steps: [
        'See finished milestones under “Your planning journey”.',
        'If there is an extra beyond your package, approve or decline it under “Waiting for your approval”.',
        'Check your payment schedule and due dates at the bottom.',
      ],
    },
  },
}

// ── tiny external store over localStorage ──────────────────────────────
const KEY = 'readyday.intros.seen'
const listeners = new Set<() => void>()
let memory: string[] = []

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as string[]) : memory
  } catch {
    return memory
  }
}
let snapshot = read()
function write(next: string[]) {
  memory = next
  snapshot = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage blocked: keep in memory for this session */
  }
  listeners.forEach((l) => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useIntro(id: IntroId) {
  const seen = React.useSyncExternalStore(subscribe, () => snapshot)
  return {
    open: !seen.includes(id),
    dismiss: () => write([...new Set([...snapshot, id])]),
    show: () => write(snapshot.filter((x) => x !== id)),
  }
}

export function resetIntros() {
  write([])
}
export function hideAllIntros() {
  write(Object.keys(INTROS))
}

// ── UI ─────────────────────────────────────────────────────────────────

/** Uses the operator's language setting; public pages pass their own. */
export function FeatureIntro({ id, lang: langProp, className }: { id: IntroId; lang?: Lang; className?: string }) {
  const { open, dismiss } = useIntro(id)
  const s = useAppState()
  const { setSettings } = useActions()
  const lang = langProp ?? s.settings.lang
  const intro = INTROS[id]
  const c = intro[lang]
  const Icon = intro.icon
  const [leaving, setLeaving] = React.useState(false)
  if (!open) return null

  const close = () => {
    setLeaving(true)
    setTimeout(() => {
      dismiss()
      setLeaving(false)
    }, 160)
  }

  return (
    <aside
      role="note"
      aria-label={c.title}
      className={cn(
        'relative mb-6 overflow-hidden rounded-2xl border border-brand/25 bg-brand-soft/60 p-4 transition-all duration-150 sm:p-5',
        'animate-in fade-in-0 slide-in-from-top-1',
        leaving && 'scale-[0.99] opacity-0',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-brand ring-1 ring-brand/20">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex flex-wrap items-center gap-2 pr-28 text-[11px] font-medium tracking-wide text-brand uppercase">
            {lang === 'id' ? 'Kenalan dengan fitur' : 'New here'} · {intro.label[lang]}
          </div>
          <h2 className="text-[15px] leading-snug font-medium text-pretty">{c.title}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground text-pretty">{c.what}</p>
          <div className="mt-3 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{lang === 'id' ? 'Cara pakai' : 'How to use it'}</div>
          <ol className="mt-1.5 space-y-1.5">
            {c.steps.map((step, i) => (
              <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed text-pretty">
                <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-card text-[11px] font-medium tabular ring-1 ring-border">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="brand" onClick={close}>
              {lang === 'id' ? 'Mengerti' : 'Got it'}
            </Button>
            {!langProp && (
              <button
                onClick={() => {
                  hideAllIntros()
                }}
                className="h-8 px-2 text-[12px] text-muted-foreground hover:text-foreground"
              >
                {lang === 'id' ? 'Sembunyikan semua panduan' : 'Hide all tips'}
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="absolute top-3 right-3 flex items-center gap-1">
        {!langProp && (
          <div className="flex rounded-full border bg-card p-0.5 text-[10px]">
            {(['id', 'en'] as const).map((l) => (
              <button key={l} onClick={() => setSettings({ lang: l })} className={cn('h-5 rounded-full px-1.5 uppercase', lang === l && 'bg-foreground text-background')}>
                {l}
              </button>
            ))}
          </div>
        )}
        <button onClick={close} className="rounded-full p-1.5 text-muted-foreground hover:bg-card hover:text-foreground" aria-label="Close">
          <X className="size-4" />
        </button>
      </div>
    </aside>
  )
}

/** Small “?” that brings a dismissed callout back. Renders nothing while the callout is open. */
export function IntroButton({ id, lang: langProp, className }: { id: IntroId; lang?: Lang; className?: string }) {
  const { open, show } = useIntro(id)
  const s = useAppState()
  const lang = langProp ?? s.settings.lang
  if (open) return null
  return (
    <button
      onClick={() => {
        show()
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
      className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-2.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground', className)}
      aria-label={lang === 'id' ? 'Tentang fitur ini' : 'About this feature'}
      title={lang === 'id' ? 'Tentang fitur ini' : 'About this feature'}
    >
      <HelpCircle className="size-3.5" />
      <span className="hidden sm:inline">{lang === 'id' ? 'Panduan' : 'Guide'}</span>
    </button>
  )
}

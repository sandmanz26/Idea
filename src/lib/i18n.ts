import type { Lang } from '@/data/types'

const dict = {
  hi: { id: 'Halo', en: 'Hi' },
  yourEvent: { id: 'Detail acara Anda', en: 'Your event details' },
  loadIn: { id: 'Waktu loading', en: 'Load-in window' },
  venueContact: { id: 'Kontak venue', en: 'Venue contact' },
  rules: { id: 'Aturan venue', en: 'Venue rules' },
  openMap: { id: 'Buka peta', en: 'Open map' },
  readiness: { id: 'Kartu kesiapan', en: 'Readiness card' },
  readinessHint: { id: 'Isi sekali, sekitar 1 menit. Tidak perlu akun.', en: 'Fill once, about a minute. No account needed.' },
  arrivalWindow: { id: 'Jam kedatangan', en: 'Arrival time' },
  arrivalWindowPh: { id: 'mis. 06:00 – 07:00', en: 'e.g. 06:00 – 07:00' },
  loadInContact: { id: 'PIC lapangan', en: 'On-site contact' },
  loadInContactPh: { id: 'Nama · nomor HP', en: 'Name · phone' },
  vehicle: { id: 'Kendaraan & plat', en: 'Vehicle & plate' },
  vehiclePh: { id: 'mis. Grand Max · B 1234 XYZ', en: 'e.g. Grand Max · B 1234 XYZ' },
  powerNeeds: { id: 'Kebutuhan listrik', en: 'Power needs' },
  powerNeedsPh: { id: 'mis. 2.200 W, atau "—"', en: 'e.g. 2,200 W, or "—"' },
  crewCount: { id: 'Jumlah kru', en: 'Crew count' },
  backupContact: { id: 'Kontak cadangan', en: 'Backup contact' },
  backupContactPh: { id: 'Jika PIC tidak bisa dihubungi', en: 'If the main contact is unreachable' },
  consent: {
    id: 'Saya setuju data ini disimpan oleh {org} untuk acara ini saja, sesuai UU PDP.',
    en: 'I agree {org} stores these details for this event only, under Indonesia’s PDP law.',
  },
  submit: { id: 'Kirim & konfirmasi', en: 'Send & confirm' },
  update: { id: 'Simpan perubahan', en: 'Save changes' },
  thanks: { id: 'Terima kasih! Tim sudah menerima detail Anda.', en: 'Thank you! The team has your details.' },
  confirmed: { id: 'Terkonfirmasi', en: 'Confirmed' },
  notConfirmed: { id: 'Belum dikonfirmasi', en: 'Not confirmed yet' },
  payment: { id: 'Status pembayaran', en: 'Payment status' },
  paid: { id: 'Sudah dibayar', en: 'Paid' },
  due: { id: 'Jatuh tempo', en: 'Due' },
  onTheDay: { id: 'Di hari H', en: 'On the day' },
  onTheDayHint: { id: 'Ketuk saat berangkat dan saat tiba. Tim akan langsung tahu.', en: 'Tap when you leave and when you arrive. The team sees it instantly.' },
  onTheWay: { id: 'Dalam perjalanan', en: 'On the way' },
  arrived: { id: 'Sudah tiba', en: 'Arrived' },
  poweredBy: { id: 'Didukung oleh', en: 'Powered by' },
  notFound: { id: 'Tautan tidak ditemukan atau sudah kedaluwarsa.', en: 'This link was not found or has expired.' },
  of: { id: 'dari', en: 'of' },
  // client
  daysToGo: { id: 'hari lagi', en: 'days to go' },
  progress: { id: 'Perjalanan persiapan', en: 'Your planning journey' },
  approvals: { id: 'Menunggu persetujuan Anda', en: 'Waiting for your approval' },
  approve: { id: 'Setujui', en: 'Approve' },
  decline: { id: 'Tolak', en: 'Decline' },
  approved: { id: 'Disetujui', en: 'Approved' },
  declined: { id: 'Ditolak', en: 'Declined' },
  schedule: { id: 'Jadwal pembayaran', en: 'Payment schedule' },
  preparedBy: { id: 'Disiapkan oleh', en: 'Prepared by' },
  calm: { id: 'Semua berjalan sesuai rencana. Kami kabari jika ada yang perlu keputusan Anda.', en: 'Everything is moving along. We will let you know when something needs your decision.' },
  extraNote: { id: 'Tambahan di luar paket. Persetujuan Anda tercatat dengan waktu.', en: 'Extra beyond your package. Your approval is timestamped.' },
  programme: { id: 'Susunan acara', en: 'Programme' },
} satisfies Record<string, Record<Lang, string>>

export type Key = keyof typeof dict

export function makeT(lang: Lang) {
  return (k: Key, vars?: Record<string, string>) => {
    let s: string = dict[k][lang]
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, b)
    return s
  }
}

export function locale(lang: Lang) {
  return lang === 'id' ? 'id-ID' : 'en-GB'
}

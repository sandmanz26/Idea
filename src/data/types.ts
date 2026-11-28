// Domain model — mirrors section 5.4 of the plan (V1 entities only).
// Internally these are "promises"; the UI never uses that word.

export type ID = string
export type ISODate = string // yyyy-mm-dd
export type ISODateTime = string

export type Role = 'owner' | 'lead'
export type Severity = 'critical' | 'important' | 'info'
export type Lang = 'id' | 'en'

export type VendorCategory =
  | 'venue'
  | 'catering'
  | 'decor'
  | 'photo'
  | 'mua'
  | 'music'
  | 'mc'
  | 'florist'
  | 'sound'
  | 'tent'
  | 'power'
  | 'cake'
  | 'transport'
  | 'souvenir'
  | 'adat'

export interface User {
  id: ID
  name: string
  role: Role
  phone: string
  initials: string
}

export interface Organisation {
  id: ID
  name: string
  shortName: string
  city: string
  currency: 'IDR'
  defaultLang: Lang
  plan: 'Starter' | 'Studio' | 'Team'
  cashOnHand: number
  cashUpdatedAt: ISODateTime
  messagesIncluded: number
  retentionMonths: number
  quietHours: { from: string; to: string }
}

export interface Client {
  id: ID
  name: string
  phone: string
  consent: boolean
}

export interface Venue {
  id: ID
  name: string
  address: string
  area: string
  setupFrom: string // HH:mm on setup day
  setupTo: string
  rules: string[]
  contact: { name: string; phone: string }
  outdoor: boolean
}

export interface SubEvent {
  id: ID
  name: string
  date: ISODate
  start: string
  end: string
}

export interface Milestone {
  id: ID
  label: { id: string; en: string }
  done: boolean
  date?: ISODate
}

export interface WeddingEvent {
  id: ID
  code: string
  couple: string
  clientId: ID
  venueId: ID
  leadId: ID
  guestEstimate: number
  packageName: string
  tradition: string
  subEvents: SubEvent[]
  setupDate: ISODate
  // checklist facts the blocker rules read
  headcountConfirmed: boolean
  venueRulesReviewed: boolean
  weatherFallback?: string
  loadInContactVerified: boolean
  milestones: Milestone[]
  clientToken: string
  createdAt: ISODateTime
  notes?: string
}

export interface ReadinessCard {
  arrivalWindow?: string
  loadInContact?: string
  vehicle?: string
  powerNeeds?: string
  crewCount?: string
  backupContact?: string
}

export const READINESS_FIELDS: (keyof ReadinessCard)[] = [
  'arrivalWindow',
  'loadInContact',
  'vehicle',
  'powerNeeds',
  'crewCount',
  'backupContact',
]

export type VendorStatus = 'unconfirmed' | 'confirmed'

export interface Vendor {
  id: ID
  name: string
  category: VendorCategory
  contactName: string
  phone: string
  inHouse?: boolean
  eventsTogether: number
  lastWorked?: ISODate
  isBackup?: boolean
  notes?: string
}

export interface EventVendor {
  id: ID
  eventId: ID
  vendorId: ID
  status: VendorStatus
  confirmedAt?: ISODateTime
  confirmedVia?: 'link' | 'call' | 'chat'
  remindersSent: number
  lastReminderAt?: ISODateTime
  card: ReadinessCard
  cardUpdatedAt?: ISODateTime
  token: string
  eta?: 'on-the-way' | 'arrived'
}

export interface Receivable {
  id: ID
  eventId: ID
  label: string
  amount: number
  dueDate: ISODate
  paidDate?: ISODate
}

export interface Obligation {
  id: ID
  eventId: ID
  vendorId?: ID
  payee: string
  label: string
  amount: number
  dueDate: ISODate
  paidDate?: ISODate
  proof?: string
}

export interface ScopeItem {
  id: ID
  eventId: ID
  kind: 'included' | 'excluded'
  label: string
  price?: number
}

export type Classification = 'included' | 'excluded' | 'ambiguous'

export interface ClientRequest {
  id: ID
  eventId: ID
  text: string
  source: 'whatsapp' | 'call' | 'meeting' | 'email'
  from: string
  receivedAt: ISODateTime
  classification?: Classification
  aiSuggestion: { classification: Classification; reason: string; scopeItemId?: ID; price?: number }
  changeOrderId?: ID
}

export interface ChangeOrder {
  id: ID
  eventId: ID
  requestId?: ID
  title: string
  price: number
  cost?: number
  status: 'draft' | 'sent' | 'approved' | 'declined'
  sentAt?: ISODateTime
  decidedAt?: ISODateTime
}

export type CaptureKind = 'vendor-detail' | 'payment-in' | 'payment-out' | 'client-request' | 'vendor-confirm'

export interface CaptureItem {
  id: ID
  receivedAt: ISODateTime
  source: {
    channel: 'whatsapp' | 'photo' | 'email'
    from: string
    text: string
    attachment?: string
  }
  proposal: {
    kind: CaptureKind
    eventId: ID
    vendorId?: ID
    summary: string
    fields: { label: string; value: string; key: string; quote?: string }[]
    confidence: number
  }
  status: 'pending' | 'accepted' | 'rejected'
  reportedWrong?: boolean
}

export interface Activity {
  id: ID
  at: ISODateTime
  eventId?: ID
  text: string
  actor: string
  kind: 'vendor' | 'money' | 'scope' | 'client' | 'system'
}

export interface MessageLog {
  id: ID
  at: ISODateTime
  channel: 'whatsapp' | 'sms' | 'email'
  template: string
  to: string
  eventId?: ID
  costUsd: number
}

export interface Resolution {
  by: string
  at: ISODateTime
  proof: string
}

export interface AppState {
  version: number
  org: Organisation
  users: User[]
  currentUserId: ID
  clients: Client[]
  venues: Venue[]
  events: WeddingEvent[]
  vendors: Vendor[]
  eventVendors: EventVendor[]
  receivables: Receivable[]
  obligations: Obligation[]
  scope: ScopeItem[]
  requests: ClientRequest[]
  changeOrders: ChangeOrder[]
  inbox: CaptureItem[]
  activity: Activity[]
  messages: MessageLog[]
  resolutions: Record<string, Resolution>
  /** blocker key → ISO date it wakes up again */
  snoozed: Record<string, ISODate>
  settings: { digestTime: string; criticalPush: boolean; theme: 'light' | 'dark' | 'system'; lang: Lang }
}

export const STAGES = ["nouvelle_demande", "devis_a_valider", "devis_envoye", "signe", "perdu"] as const;
export type Stage = (typeof STAGES)[number];

export const WORK_TYPES = [
  "fuite",
  "chauffe_eau",
  "salle_de_bain",
  "chaudiere",
  "wc",
  "colonne",
  "adoucisseur",
  "autre",
] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export const URGENCIES = ["urgent", "sous_7_jours", "planifie"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const SOURCES = ["formulaire", "telephone", "email", "webhook"] as const;
export type DemandSource = (typeof SOURCES)[number];

export const CUSTOMER_KINDS = ["particulier", "pro", "syndic"] as const;
export type CustomerKind = (typeof CUSTOMER_KINDS)[number];

export const QUOTE_STATUSES = ["brouillon", "envoye", "signe", "perdu"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const BADGE_KEYS = ["qualifiee", "photo_manquante", "a_rappeler", "telephone"] as const;
export type BadgeKey = (typeof BADGE_KEYS)[number];

export const REMINDER_KINDS = ["j3", "j7"] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export const LOST_REASONS = ["délai trop long", "prix", "concurrent", "sans nouvelle"] as const;
export type LostReason = (typeof LOST_REASONS)[number];

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export type Company = {
  id: string;
  name: string;
  city: string;
  email: string;
  phone: string;
};

export type Profile = {
  id: string;
  companyId: string;
  email: string;
  fullName: string;
  firstName: string;
  role: "artisan";
};

export type Customer = {
  id: string;
  companyId: string;
  name: string;
  email: string;
  phone: string;
  postalCode: string;
  kind: CustomerKind;
};

export type Demand = {
  id: string;
  companyId: string;
  customerId: string;
  source: DemandSource;
  workTypeHint: WorkType | null;
  description: string;
  postalCode: string;
  hasPhoto: boolean;
  photoName: string | null;
  createdAt: string;
};

export type Qualification = {
  id: string;
  demandId: string;
  workType: WorkType;
  urgency: Urgency;
  zoneCovered: boolean;
  zoneLabel: string;
  missing: string[];
  suggestedLines: string[];
  summary: string;
  provider: "rules" | "llm";
  confidence: number;
  createdAt: string;
};

export type Deal = {
  id: string;
  companyId: string;
  customerId: string;
  demandId: string;
  ownerId: string;
  title: string;
  subtitle: string;
  stage: Stage;
  badgeKey: BadgeKey | null;
  lostReason: string | null;
  preferPlan: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CatalogItem = {
  id: string;
  companyId: string;
  code: string;
  label: string;
  shortLabel: string;
  unitPriceCents: number;
};

export type Quote = {
  id: string;
  companyId: string;
  dealId: string;
  number: string;
  status: QuoteStatus;
  publicToken: string;
  vatRate: number;
  depositRate: number;
  sentAt: string | null;
  signedAt: string | null;
  openedCount: number;
  createdAt: string;
};

export type QuoteLine = {
  id: string;
  quoteId: string;
  label: string;
  quantity: number;
  unitPriceCents: number;
  position: number;
  kind: "item";
};

export type Signature = {
  id: string;
  quoteId: string;
  signerName: string;
  accepted: boolean;
  signedAt: string;
  ip: string;
  userAgent: string;
};

export type Invoice = {
  id: string;
  companyId: string;
  quoteId: string;
  dealId: string;
  number: string;
  kind: "acompte";
  amountCents: number;
  publicToken: string;
  issuedAt: string;
};

export type Intervention = {
  id: string;
  companyId: string;
  dealId: string;
  scheduledOn: string;
  slotLabel: string;
  status: "planifie" | "termine";
  note: string;
};

export type Activity = {
  id: string;
  companyId: string;
  dealId: string;
  body: string;
  createdAt: string;
};

export type Reminder = {
  id: string;
  quoteId: string;
  dealId: string;
  kind: ReminderKind;
  scheduledFor: string;
  status: "pending" | "sent" | "cancelled";
  sentAt: string | null;
};

export type MailMessage = {
  id: string;
  companyId: string;
  dealId: string | null;
  to: string;
  subject: string;
  text: string;
  html: string;
  delivery: "log" | "resend";
  createdAt: string;
};

export type Database = {
  company: Company;
  profiles: Profile[];
  customers: Customer[];
  demands: Demand[];
  qualifications: Qualification[];
  deals: Deal[];
  catalog: CatalogItem[];
  quotes: Quote[];
  lines: QuoteLine[];
  signatures: Signature[];
  invoices: Invoice[];
  interventions: Intervention[];
  activities: Activity[];
  reminders: Reminder[];
  emails: MailMessage[];
};

export type QualificationPayload = {
  type: string;
  urgence: string;
  zone: string;
  pieces_manquantes: string[];
  lignes_devis: string[];
};

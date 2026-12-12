export type DocType = 'devis' | 'facture';
export type DocStatus = 'brouillon' | 'emis' | 'accepte' | 'refuse' | 'paye';
export type Activity = 'services' | 'goods' | 'mixed';
export type VatMode = 'franchise' | 'subject';

export interface Profile {
  legalName: string; // Prénom NOM de l'entrepreneur individuel
  tradeName: string;
  siret: string;
  address: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string;
  iban: string;
  bic: string;
  activity: Activity;
  vatMode: VatMode;
  vatNumber: string;
  vatOnDebits: boolean;
  defaultPaymentDays: number;
  latePenalties: string;
  ceiling: number; // plafond annuel de CA (€), modifiable
}

export interface Client {
  id: string;
  name: string;
  isCompany: boolean;
  siren: string;
  vatNumber: string;
  address: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string;
}

export interface DocLine {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceHt: number;
  vatRate: number;
}

export interface Doc {
  id: string;
  type: DocType;
  number: string | null; // attribué à l'émission (numérotation chronologique continue)
  status: DocStatus;
  issueDate: string; // AAAA-MM-JJ
  serviceDate: string;
  dueDate: string; // échéance (facture) ou fin de validité (devis)
  paidDate: string | null;
  clientId: string;
  lines: DocLine[];
  operation: Activity; // nature de l'opération
  paymentMethod: string;
  purchaseOrder: string;
  deliveryAddress: string;
  notes: string;
  sourceQuoteId: string | null;
  // Copies figées à l'émission : le document ne change plus si le profil/client est modifié.
  sellerSnapshot: Profile | null;
  clientSnapshot: Client | null;
}

export interface VatGroup {
  rate: number;
  base: number;
  amount: number;
}

export interface Totals {
  totalHt: number;
  vat: VatGroup[];
  totalVat: number;
  totalTtc: number;
}

export interface BackupFile {
  app: 'microfacture';
  version: 1;
  exportedAt: string;
  profile: Profile;
  clients: Client[];
  docs: Doc[];
}

export const DEFAULT_CEILING: Record<Activity, number> = {
  // Plafonds micro-entreprise applicables aux revenus 2026 (service-public.gouv.fr).
  services: 83600,
  goods: 203100,
  mixed: 83600,
};

export function emptyProfile(): Profile {
  return {
    legalName: '',
    tradeName: '',
    siret: '',
    address: '',
    postalCode: '',
    city: '',
    email: '',
    phone: '',
    iban: '',
    bic: '',
    activity: 'services',
    vatMode: 'franchise',
    vatNumber: '',
    vatOnDebits: false,
    defaultPaymentDays: 30,
    latePenalties: '3 fois le taux d’intérêt légal',
    ceiling: DEFAULT_CEILING.services,
  };
}

export function emptyClient(): Client {
  return {
    id: '',
    name: '',
    isCompany: true,
    siren: '',
    vatNumber: '',
    address: '',
    postalCode: '',
    city: '',
    email: '',
    phone: '',
  };
}

export function newId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

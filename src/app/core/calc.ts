import { Doc, DocLine, DocType, Profile, Totals, VatGroup } from './models';

/** Arrondi commercial au centime, sans erreur de flottant (ex. 1.005 → 1.01). */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function lineTotalHt(line: Pick<DocLine, 'quantity' | 'unitPriceHt'>): number {
  return round2((Number(line.quantity) || 0) * (Number(line.unitPriceHt) || 0));
}

/**
 * Totaux d'un document. En franchise en base de TVA, aucune TVA n'est calculée
 * (mention « TVA non applicable, art. 293 B du CGI » sur le document).
 */
export function computeTotals(lines: DocLine[], vatMode: Profile['vatMode']): Totals {
  const groups = new Map<number, number>();
  let totalHt = 0;
  for (const l of lines) {
    const ht = lineTotalHt(l);
    totalHt = round2(totalHt + ht);
    const rate = vatMode === 'franchise' ? 0 : Number(l.vatRate) || 0;
    groups.set(rate, round2((groups.get(rate) ?? 0) + ht));
  }
  const vat: VatGroup[] = [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rate, base]) => ({ rate, base, amount: vatMode === 'franchise' ? 0 : round2((base * rate) / 100) }));
  const totalVat = round2(vat.reduce((s, g) => s + g.amount, 0));
  return { totalHt, vat, totalVat, totalTtc: round2(totalHt + totalVat) };
}

const PREFIX: Record<DocType, string> = { devis: 'DEV', facture: 'FAC' };

/**
 * Numéro suivant : numérotation chronologique et continue, sans trou, par type et par année
 * (ex. FAC-2026-0001). Seuls les documents déjà émis comptent.
 */
export function nextNumber(type: DocType, year: number, docs: Doc[]): string {
  const prefix = `${PREFIX[type]}-${year}-`;
  let max = 0;
  for (const d of docs) {
    if (d.type !== type || !d.number || !d.number.startsWith(prefix)) continue;
    const n = parseInt(d.number.slice(prefix.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return prefix + String(max + 1).padStart(4, '0');
}

export function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export function isOverdue(doc: Doc, today = todayIso()): boolean {
  return doc.type === 'facture' && doc.status === 'emis' && !!doc.dueDate && doc.dueDate < today;
}

/** SIRET = 14 chiffres, contrôle de Luhn (La Poste fait exception, non géré ici). */
export function isValidSiret(value: string): boolean {
  const s = value.replace(/\s/g, '');
  if (!/^\d{14}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    let n = Number(s[13 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

export function isValidSiren(value: string): boolean {
  const s = value.replace(/\s/g, '');
  if (!/^\d{9}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let n = Number(s[8 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** Format monétaire « 1 234,50 € » avec espaces classiques (sûr pour le PDF). */
export function eur(n: number): string {
  const [int, dec] = round2(n).toFixed(2).split('.');
  const sign = int.startsWith('-') ? '-' : '';
  const digits = int.replace('-', '');
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${grouped},${dec} €`;
}

export function frDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

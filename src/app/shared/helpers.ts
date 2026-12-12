import { computeTotals, isOverdue } from '../core/calc';
import { Doc, Profile } from '../core/models';

export function docTotals(doc: Doc, profile: Profile) {
  return computeTotals(doc.lines.filter((l) => l.description.trim() || doc.status === 'brouillon'), (doc.sellerSnapshot ?? profile).vatMode);
}

export function statusInfo(doc: Doc): { label: string; cls: string } {
  if (doc.status === 'brouillon') return { label: 'Brouillon', cls: '' };
  if (doc.type === 'devis') {
    if (doc.status === 'accepte') return { label: 'Accepté', cls: 'ok' };
    if (doc.status === 'refuse') return { label: 'Refusé', cls: 'danger' };
    return { label: 'Envoyé', cls: 'accent' };
  }
  if (doc.status === 'paye') return { label: 'Payée', cls: 'ok' };
  if (isOverdue(doc)) return { label: 'En retard', cls: 'danger' };
  return { label: 'À encaisser', cls: 'warn' };
}

export function typeLabel(doc: Doc): string {
  return doc.type === 'facture' ? 'Facture' : 'Devis';
}

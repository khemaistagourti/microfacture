import { describe, expect, it } from 'vitest';
import { addDays, computeTotals, eur, isOverdue, isValidSiren, isValidSiret, nextNumber, round2 } from './calc';
import { issueProblems, legalMentions } from './mentions';
import { Client, Doc, DocLine, emptyClient, emptyProfile } from './models';

const line = (q: number, p: number, vat = 20): DocLine => ({ id: 'x' + q + p, description: 'Prestation', quantity: q, unit: '', unitPriceHt: p, vatRate: vat });
const doc = (over: Partial<Doc> = {}): Doc => ({
  id: 'd1', type: 'facture', number: null, status: 'brouillon', issueDate: '2026-12-12', serviceDate: '2026-12-12',
  dueDate: '2027-01-11', paidDate: null, clientId: 'c1', lines: [line(1, 100)], operation: 'services',
  paymentMethod: 'Virement', purchaseOrder: '', deliveryAddress: '', notes: '', sourceQuoteId: null,
  sellerSnapshot: null, clientSnapshot: null, ...over,
});

describe('calculs', () => {
  it('arrondit au centime sans erreur de flottant', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });

  it('franchise en base : aucune TVA', () => {
    const t = computeTotals([line(2, 50), line(1, 33.33)], 'franchise');
    expect(t.totalHt).toBe(133.33);
    expect(t.totalVat).toBe(0);
    expect(t.totalTtc).toBe(133.33);
  });

  it('TVA ventilée par taux', () => {
    const t = computeTotals([line(1, 100, 20), line(3, 10, 5.5), line(1, 50, 20)], 'subject');
    expect(t.totalHt).toBe(180);
    expect(t.vat).toEqual([
      { rate: 5.5, base: 30, amount: 1.65 },
      { rate: 20, base: 150, amount: 30 },
    ]);
    expect(t.totalTtc).toBe(211.65);
  });

  it('quantités décimales', () => {
    expect(computeTotals([line(1.5, 60)], 'franchise').totalHt).toBe(90);
  });

  it('formate les euros avec espaces classiques', () => {
    expect(eur(1234.5)).toBe('1 234,50 €');
    expect(eur(0)).toBe('0,00 €');
    expect(eur(1234567.891)).toBe('1 234 567,89 €');
    expect(eur(-12.3)).toBe('-12,30 €');
  });

  it('calcule les dates', () => {
    expect(addDays('2026-12-12', 30)).toBe('2027-01-11');
    expect(addDays('2026-02-20', 10)).toBe('2026-03-02');
  });
});

describe('numérotation', () => {
  it('démarre à 0001 et reste continue par type et par année', () => {
    expect(nextNumber('facture', 2026, [])).toBe('FAC-2026-0001');
    const docs = [doc({ number: 'FAC-2026-0001' }), doc({ number: 'FAC-2026-0002' }), doc({ type: 'devis', number: 'DEV-2026-0007' })];
    expect(nextNumber('facture', 2026, docs)).toBe('FAC-2026-0003');
    expect(nextNumber('devis', 2026, docs)).toBe('DEV-2026-0008');
    expect(nextNumber('facture', 2027, docs)).toBe('FAC-2027-0001');
  });

  it('ignore les brouillons sans numéro', () => {
    expect(nextNumber('facture', 2026, [doc({ number: null })])).toBe('FAC-2026-0001');
  });
});

describe('retards et identifiants', () => {
  it('détecte une facture en retard', () => {
    expect(isOverdue(doc({ status: 'emis', dueDate: '2026-12-01' }), '2026-12-12')).toBe(true);
    expect(isOverdue(doc({ status: 'emis', dueDate: '2026-12-12' }), '2026-12-12')).toBe(false);
    expect(isOverdue(doc({ status: 'paye', dueDate: '2026-01-01' }), '2026-12-12')).toBe(false);
    expect(isOverdue(doc({ type: 'devis', status: 'emis', dueDate: '2026-01-01' }), '2026-12-12')).toBe(false);
  });

  it('valide SIREN et SIRET (Luhn)', () => {
    expect(isValidSiren('732 829 320')).toBe(true); // Orange... exemple public Insee
    expect(isValidSiren('732829321')).toBe(false);
    expect(isValidSiret('73282932000074')).toBe(true);
    expect(isValidSiret('73282932000075')).toBe(false);
    expect(isValidSiret('123')).toBe(false);
  });
});

describe('mentions légales', () => {
  const seller = { ...emptyProfile(), legalName: 'Jean Dupont', siret: '73282932000074', address: '1 rue X', city: 'Paris' };
  const pro: Client = { ...emptyClient(), id: 'c1', name: 'ACME', isCompany: true, siren: '732829320', address: '2 rue Y', city: 'Lyon' };
  const part: Client = { ...pro, isCompany: false, siren: '' };

  it('facture B2B en franchise de TVA', () => {
    const m = legalMentions(doc(), seller, pro).join('\n');
    expect(m).toContain('TVA non applicable, art. 293 B du CGI');
    expect(m).toContain('Indemnité forfaitaire pour frais de recouvrement');
    expect(m).toContain('Escompte pour paiement anticipé : néant');
    expect(m).toContain('Pénalités de retard');
    expect(m).toContain('Nature de l’opération : Prestation de services');
  });

  it('pas d’indemnité de 40 € pour un particulier', () => {
    expect(legalMentions(doc(), seller, part).join('\n')).not.toContain('40 €');
  });

  it('option TVA sur les débits si assujetti', () => {
    const s = { ...seller, vatMode: 'subject' as const, vatNumber: 'FR1', vatOnDebits: true };
    const m = legalMentions(doc(), s, pro).join('\n');
    expect(m).toContain('d’après les débits');
    expect(m).not.toContain('293 B');
  });

  it('bloque l’émission si des éléments obligatoires manquent', () => {
    expect(issueProblems(doc(), emptyProfile(), undefined).length).toBeGreaterThan(3);
    expect(issueProblems(doc(), seller, pro)).toEqual([]);
    expect(issueProblems(doc({ lines: [line(0, 10)] }), seller, pro)).toContain('Quantité supérieure à 0 sur chaque ligne');
    expect(issueProblems(doc(), seller, { ...pro, siren: '' }).join()).toContain('SIREN du client');
  });
});
